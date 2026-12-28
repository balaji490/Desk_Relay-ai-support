from io import BytesIO
import re,math
from fastapi import HTTPException
from sqlalchemy import func
from db import Article,Chunk,Settings,Usage,now
from auth import require,field,audit
from providers import Provider
from visibility import documents
from tickets import unpack

def index(db,a,cfg):
    db.flush()
    db.query(Chunk).filter_by(article=a.id).delete()
    if not a.published:
        return
    provider=Provider(cfg.embed)
    text=re.sub(r'\n{2,}', '\n\n',a.body)
    for offset in range(0,len(text),900):
        part=text[offset:offset+900].strip()
        if part:
            db.add(Chunk(article=a.id,text=part,embedding=provider.vector(cfg.embedding,a.title+"\n"+part)))

def configure(db,u,d,cfg):
    require(u.role=="admin")
    reindex=False
    for provider,model in [('provider','model'),('embed','embedding')]:
        name=field(d,provider)
        value=field(d,model)
        if (name,value)!=(getattr(cfg,provider),getattr(cfg,model)):
            require(value in Provider(name).models(provider=="embed"),"Select an available model.",422)
            setattr(cfg,provider,name)
            setattr(cfg,model,value)
            reindex|=provider=="embed"
    price=d.get("price",cfg.price or 0)
    threshold=d.get("threshold",(cfg.options or {}).get("threshold",.45))
    require(type(threshold) in (int,float) and 0<=threshold<=1,"Choose a threshold from 0 to 1.",422)
    require(type(price) in (int,float) and math.isfinite(price) and 0<=price<=100000,"Invalid price.",422)
    instructions=field(d,"instructions",2500,0) if "instructions" in d else (cfg.options or {}).get("instructions","")
    cfg.options={**(cfg.options or {}),"threshold":threshold,"instructions":instructions}
    cfg.price=price
    audit(db,u,"Changed AI settings")
    return reindex

def manage_policy(db,u,action,d):
    from agenda import BOOK
    require(u.role=="admin")
    cfg=db.query(Settings).with_for_update().one()
    title=field(d,"title",120)
    if action=="addPolicy":
        require(not any(ord(c)<32 for c in title),"Use a single line for the title.",422)
        require(not db.query(Article.id).filter(Article.is_policy.is_(True),
                func.lower(Article.title)==title.lower()).first(),"A company policy already has this title.",409)
        item=Article(title=title,body=field(d,"body",60000),is_policy=True,published=True)
        db.add(item)
        index(db,item,cfg)
        audit(db,u,f"Added policy · {title}")
        return {"id":item.id}
    require(d.get("confirmed") is True,"Confirm policy deletion first.",422)
    if "id" in d:
        item=db.query(Article).filter_by(is_policy=True,id=d["id"],title=title).first()
        require(item,"Policy unavailable. Refresh Policies.",404)
        db.query(Chunk).filter_by(article=item.id).delete()
        db.delete(item)
    else:
        section=field(d,"section",60)
        options=cfg.options or {}
        removed=options.get("removedSections",[])
        require(section not in removed and any(s["id"]==section and s["title"]==title for s in BOOK["sections"]),
                "Policy unavailable. Refresh Policies.",404)
        cfg.options={**options,"removedSections":[*removed,section]}
    audit(db,u,f"Deleted policy · {title}")
    return {}

def manage(db,u,action,d):
    require(u.role!="customer")
    cfg=db.query(Settings).with_for_update().one()
    if action=="settings" and not configure(db,u,d,cfg):
        return {}
    if action in ("settings","index"):
        for a in documents(db):
            index(db,a,cfg)
        audit(db,u,"Re-indexed knowledge base")
        return {}
    a=documents(db).filter_by(id=d["id"],is_policy=False).first() if d.get("id") else Article()
    require(a,"Article unavailable.",404)
    if action=="delete":
        require(a.id)
        db.query(Usage).filter_by(addressed=a.id).update({"addressed":None})
        db.query(Chunk).filter_by(article=a.id).delete()
        db.delete(a)
        audit(db,u,"Deleted article #"+str(a.id))
        return {}
    if action=="publish":
        require(a.id and type(d.get("published")) is bool)
        a.published=d["published"]
        a.updated=now()
        index(db,a,cfg)
        audit(db,u,("Published" if a.published else "Unpublished")+f" article #{a.id}")
        return {"id":a.id}
    if d.get("filename"):
        name,data=unpack(d)
        require(name.lower().endswith((".md",".pdf")),"Upload Markdown or PDF.",422)
        if name.lower().endswith(".pdf"):
            try:
                from pypdf import PdfReader
                pdf=PdfReader(BytesIO(data))
                if len(pdf.pages)>60 or pdf.is_encrypted:
                    raise ValueError()
                d["body"]="\n\n".join(page.extract_text() or "" for page in pdf.pages)
            except Exception:
                raise HTTPException(422,"Use an unencrypted, text-based PDF of up to 60 pages.")
        else:
            d["body"]=data.decode("utf-8-sig")
        d["title"]=d.get("title") or name.rsplit(".",1)[0]
    a.title=field(d,"title",120)
    a.body=field(d,"body",60000)
    published=d.get("published",a.published if a.id else True)
    require(type(published) is bool,"Check article visibility.",422)
    a.published=published
    a.updated=now()
    db.add(a)
    index(db,a,cfg)
    if "gap" in d:
        require(u.role=="admin" and type(d["gap"]) is int)
        gap=db.get(Usage,d["gap"])
        require(gap and gap.gap,"Gap no longer available.",404)
        gap.addressed=a.id
    audit(db,u,("Published" if a.published else "Saved draft")+f" article #{a.id}")
    return {"id":a.id}
