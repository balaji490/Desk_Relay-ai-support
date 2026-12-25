import base64,re,asyncio
from fastapi import APIRouter,Request,WebSocket,WebSocketDisconnect,Response,Depends,HTTPException
from sqlalchemy import func
from visibility import users, documents
from db import Usage
from db import Ticket,User,Message,Rating,Notification,Attachment,Audit,Session,now,connection,ORIGIN,Article,Settings
from auth import session,public,audit,require,field

router=APIRouter()

def get_ticket(db,u,i):
    t=db.get(Ticket,i) if type(i)==int else None
    require(t and (u.role!="customer" or t.customer==u.id),"Ticket unavailable.",404)
    require(users(db).filter_by(id=t.customer).first(),"Ticket unavailable.",404)
    return t

def unpack(d,chat=False):
    name=field(d,"filename",90)
    allowed="pdf|txt|md|csv|docx|png|jpg|jpeg" if chat else "pdf|txt|md|jpg|jpeg|png"
    require(re.fullmatch(r"[\w .()\[\],+&@-]+\.(?:"+allowed+")",name,re.I),"Choose a supported file with a simple filename.",422)
    try:
        data=base64.b64decode(d["data"],validate=True)
        require(0<len(data)<=3145728)
        ext=name.rsplit(".",1)[1].lower()
        if ext in ("txt","md","csv"):
            require("\x00" not in data.decode())
        else:
            require(data.startswith(dict(docx=b"PK\x03\x04",pdf=b"%PDF-",png=b"\x89PNG\r\n\x1a\n",jpg=b"\xff\xd8\xff",jpeg=b"\xff\xd8\xff")[ext]))
    except Exception:
        raise HTTPException(422,"Invalid file or size above 3 MB.")
    return name,data

@router.get("/api/files/{i}")
def attachment(i:int,request:Request,db=Depends(connection)):
    _,u=session(db,request)
    f=db.get(Attachment,i)
    require(u and f)
    m=db.get(Message,f.message)
    if m.ticket is None:
        require(m.author==u.id,"File unavailable.",404)
    else:
        get_ticket(db,u,m.ticket)
    require(not m.internal or u.role!="customer")
    from urllib.parse import quote
    return Response(f.data,media_type="application/octet-stream",headers={"Content-Disposition":"attachment; filename*=UTF-8''"+quote(f.name)})

def alert(db,u,t,label,internal=False):
    targets=[x.id for x in users(db).filter(User.role!="customer")]
    if not internal:
        targets.append(t.customer)
    for uid in set(targets)-{u.id}:
        db.add(Notification(user=uid,ticket=t.id,text=f"#{t.id} · {label}"))

def message(db,t,u,d,internal=False):
    body=field(d,"body",6000)
    m=Message(ticket=t.id,author=u.id,body=body,internal=internal)
    db.add(m)
    db.flush()
    if d.get("filename"):
        name,data=unpack(d)
        db.add(Attachment(name=name,data=data,message=m.id))
    t.updated=now()
    if not internal:
        if u.role=="customer":
            t.status="Open"
            if re.search(r"refund|chargeback|cancel|delete|change.*(account|email|plan)|close.*account",body,re.I):
                t.approval="Pending"
        elif not t.first_reply:
            t.first_reply=now()
    alert(db,u,t,"Internal note" if internal else t.subject,internal)
    return m

def new_ticket(db,u,d):
    require(u.role=="customer")
    t=Ticket(customer=u.id,subject=field(d,"subject",120))
    db.add(t)
    db.flush()
    message(db,t,u,d)
    audit(db,u,f"Created ticket #{t.id}")
    return {"id":t.id}

def change(db,u,action,d):
    if action=="read":
        db.query(Notification).filter_by(user=u.id).update({"seen":True})
        return {}
    if action=="ticket":
        return new_ticket(db,u,d)
    if action=="rate":
        m=db.get(Message,d.get("id"))
        require(u.role=="customer" and m and not m.internal and m.author!=u.id and d.get("score") in (-1,1))
        if m.ticket:
            get_ticket(db,u,m.ticket)
        else:
            require(any(x.get("owner")==u.id for x in m.sources))
        r=db.query(Rating).filter_by(message=m.id,user=u.id).first() or Rating(message=m.id,user=u.id)
        r.score=d["score"]
        db.add(r)
        return {}
    t=get_ticket(db,u,d.get("id"))
    if action=="reply":
        internal=d.get("internal") is True
        require(not internal or u.role!="customer")
        message(db,t,u,d,internal)
    elif action=="update":
        require(u.role!="customer")
        for key,allowed in dict(priority=["Low","Normal","High","Urgent"],status=["Open","Pending","Resolved"],approval=["Approved","Declined"]).items():
            if key in d:
                require(d[key] in allowed,"Invalid "+key,422)
                if key=="approval":
                    require(t.approval=="Pending")
                if key=="status" and d[key]=="Resolved":
                    require(t.approval!="Pending","Review the request before resolving.",409)
                setattr(t,key,d[key])
                audit(db,u,f"#{t.id} {key} → {d[key]}")
        if "agent" in d:
            a=d["agent"]
            require(a is None or (type(a)==int and users(db).filter(User.id==a,User.role!="customer").first()))
            t.agent=a
            audit(db,u,f"#{t.id} assigned to {a or 'nobody'}")
        t.updated=now()
        alert(db,u,t,"Ticket updated")
    return {"id":t.id}

def state(db,u):
    staff=u.role!="customer"
    tickets=db.query(Ticket).filter(Ticket.customer.in_(users(db).with_entities(User.id)))
    if not staff:
        tickets=tickets.filter_by(customer=u.id)
    rows=tickets.order_by(Ticket.updated.desc(),Ticket.id.desc()).all()
    query=db.query(Message).filter(Message.ticket.in_([t.id for t in rows]))
    if not staff:
        query=query.filter(Message.internal==False)
    messages=query.order_by(Message.id).all()
    ratings={r.message:r.score for r in db.query(Rating).filter_by(user=u.id)}
    files={m:dict(id=i,name=n) for i,m,n in db.query(Attachment.id,Attachment.message,Attachment.name).filter(Attachment.message.in_([x.id for x in messages]))}
    people=users(db).all() if staff else [u]
    visible={p.id:p.name for p in people}
    if not staff:
        visible.update(dict(users(db).filter(User.id.in_([m.author for m in messages])).with_entities(User.id, User.name).all()))
    data=dict(tickets=rows,people=[public(x) for x in people],
        messages=[dict(id=m.id,ticket=m.ticket,author=m.author,name=visible.get(m.author,"Support") if m.author else "Relay",body=m.body,internal=m.internal,created=m.created,file=files.get(m.id),score=ratings.get(m.id)) for m in messages],
        notifications=db.query(Notification).filter_by(user=u.id).filter(Notification.ticket.in_([t.id for t in rows])).order_by(Notification.id.desc()).limit(40).all(),
        articles=documents(db).order_by(Article.updated.desc()).all(),
        mock=db.get(Settings,1).provider=="Mock")
    if not staff:
        from conversation import chat_state
        data.update(chat_state(db,u,db.get(Settings,1)))
    if u.role=="admin":
        data.update(audit=db.query(Audit).filter(Audit.actor.in_(visible)).order_by(Audit.id.desc()).limit(200).all(),settings=db.get(Settings,1))
    customer_ids=[p.id for p in people if p.role=="customer"]
    results=db.query(Usage).filter(Usage.user.in_(customer_ids)).all()
    ratings=db.query(Rating.score).filter(Rating.user.in_(customer_ids))
    data["stats"]=dict(total=len(results),answered=sum(bool(x.answered) for x in results),
        tickets=len(rows),tokens=sum(x.tokens or 0 for x in results),
        ratings=[x[0] for x in ratings],updated=now())
    return data

@router.get("/api/state")
def workspace(request:Request,db=Depends(connection)):
    _,u=session(db,request)
    require(u,"Session expired.",401)
    return state(db,u)

@router.websocket("/api/events")
async def updates(ws:WebSocket):
    if ws.headers.get("origin")!=ORIGIN:
        return await ws.close()
    await ws.accept()
    last=None
    try:
        while True:
            with Session() as db:
                _,u=session(db,ws)
                if not u:
                    return await ws.close(code=4401)
                cursor=db.query(func.max(Notification.id)).filter_by(user=u.id).scalar() or 0
                if u.role!="customer":
                    cursor=(cursor,db.query(func.max(Usage.id)).scalar(),
                            tuple(db.query(func.count(Rating.id),func.sum(Rating.score)).one()))
                else:
                    cursor=(cursor,db.query(func.max(Usage.id)).filter_by(user=u.id).scalar())
            if last!=cursor:
                await ws.send_json({"revision":cursor})
                last=cursor
            try:
                event=await asyncio.wait_for(ws.receive(),timeout=2)
                if event["type"]=="websocket.disconnect":
                    return
                # Clients only subscribe. Reject arbitrary inbound messages.
                await ws.close(code=1008)
                return
            except TimeoutError:
                continue
    except (WebSocketDisconnect,RuntimeError,OSError):
        pass
