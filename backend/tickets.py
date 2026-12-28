import base64,re,asyncio
from fastapi import APIRouter,Request,WebSocket,WebSocketDisconnect,Response,Depends,HTTPException
from sqlalchemy import func, or_
from agenda import handbook,events,acknowledge,human
from visibility import users, documents, submitted_tickets
from workspace import public_config,admin_state,article_rows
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
    targets=[x.id for x in users(db).filter(User.role!="customer",User.active.is_(True))]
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
            from workflow import route
            if route(body)=="approval" or re.search(r"\b(cancel|delete)\b",body,re.I):
                t.approval="Pending"
        elif not t.first_reply:
            t.first_reply=now()
    alert(db,u,t,"Internal note" if internal else t.subject,internal)
    audit(db,u,("Added private note to " if internal else "Posted message to ")+f"ticket #{t.id}")
    return m

def new_ticket(db,u,d):
    require(u.role=="customer")
    categories=public_config(db.get(Settings,1))["categories"]
    category=d.get("category",categories[0])
    require(category in categories,"Select a current category.",422)
    t=Ticket(customer=u.id,subject=field(d,"subject",120),category=category)
    from workflow import route
    if route(t.subject)=="approval":
        t.approval="Pending"
    db.add(t)
    db.flush()
    message(db,t,u,d)
    audit(db,u,f"Created ticket #{t.id}")
    return {"id":t.id}

def change(db,u,action,d):
    if action=="read":
        clock=now()
        acknowledge(db,u,d,clock)
        announcements=db.query(Notification).filter(Notification.user==u.id,Notification.ticket.is_(None),
            Notification.schedule.is_(None),Notification.created<=clock)
        if "id" in d:
            announcements=announcements.filter_by(id=d["id"])
        announcements.update({"seen":True})
        if "id" not in d:
            db.query(Notification).filter_by(user=u.id).filter(Notification.ticket.isnot(None),Notification.created<=clock).update({"seen":True})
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
            from workflow import feedback
            result=feedback(db,u,m,d["score"])
        r=db.query(Rating).filter_by(message=m.id,user=u.id).first() or Rating(message=m.id,user=u.id)
        r.score=d["score"]
        db.add(r)
        return {} if m.ticket else result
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
        if "approval" in d:
            message(db,t,u,{"body":"Review decision · "+t.approval+". This records the decision only."})
        if "category" in d:
            require(d["category"] in public_config(db.get(Settings,1))["categories"],"Invalid category",422)
            t.category=d["category"]
            audit(db,u,f"#{t.id} category → {t.category}")
        if "agent" in d:
            a=d["agent"]
            require(a is None or (type(a)==int and users(db).filter(User.id==a,User.role!="customer",User.active.is_(True)).first()))
            t.agent=a
            audit(db,u,f"#{t.id} assigned to {a or 'nobody'}")
        t.updated=now()
        if "approval" not in d:
            alert(db,u,t,"Ticket updated")
    return {"id":t.id}

def state(db,u):
    staff=u.role!="customer"
    tickets=db.query(Ticket).filter(Ticket.customer.in_(users(db).with_entities(User.id)))
    if not staff:
        tickets=submitted_tickets(db,u)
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
    clock=now()
    calendar=events(db,u,clock)
    notices=db.query(Notification).filter_by(user=u.id).filter(
        Notification.created<=clock,Notification.ticket.in_([t.id for t in rows])
    ).order_by(Notification.created.desc(),Notification.id.desc()).limit(40).all()
    notifications=[dict(id=n.id,text=n.text,ticket=n.ticket,created=n.created,seen=n.seen) for n in notices]
    announcements=db.query(Notification).filter(Notification.user==u.id,Notification.ticket.is_(None),
        Notification.schedule.is_(None),Notification.created<=clock).order_by(Notification.seen,Notification.id.desc()).limit(100)
    notifications.extend(dict(id=n.id,text=n.text.partition("\n")[0],details=n.text.partition("\n")[2],
        announcement=True,created=n.created,seen=n.seen) for n in announcements)
    notifications.extend(dict(id=e["id"],schedule=e,created=e["due"],seen=e["seen"],
        text=f'{e["kind"]} · {e["title"]} · {human(e["start"])}') for e in calendar if e["due"]<=clock)
    notifications.sort(key=lambda n:(n["seen"],-n["created"],-n["id"]))
    cfg=db.get(Settings,1)
    data=dict(tickets=rows,people=[public(x) for x in people],company=public_config(cfg),
        messages=[dict(id=m.id,ticket=m.ticket,author=m.author,name=visible.get(m.author,"Support") if m.author else "Relay",body=m.body,internal=m.internal,created=m.created,file=files.get(m.id),score=ratings.get(m.id)) for m in messages],
        notifications=notifications,calendar=calendar,clock=clock,
        articles=article_rows(db,documents(db).filter_by(is_policy=False).order_by(Article.updated.desc()),staff),
        mock=db.get(Settings,1).provider=="Mock")
    if staff:
        data["handbook"]=handbook(db,cfg)
    else:
        from conversation import chat_state
        data.update(chat_state(db,u,db.get(Settings,1)))
    if u.role=="admin":
        data.update(audit=db.query(Audit).filter(Audit.actor.in_(visible)).order_by(Audit.id.desc()).all(),
                    **admin_state(db,cfg,list(visible)))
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
                clock=now()
                started=Notification.schedule["start"].as_integer()<=clock
                unread=or_(Notification.seen.is_(False),
                           started & Notification.schedule["earlyRead"].as_boolean().is_(True))
                cursor=tuple(db.query(func.max(Notification.id),func.count(Notification.id),
                    func.count(Notification.id).filter(started)).filter(
                    Notification.user==u.id,Notification.created<=clock,unread).one())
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
