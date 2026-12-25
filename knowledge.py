from io import BytesIO
import re,math
from fastapi import HTTPException
from db import Article,Chunk,Settings,now
from auth import require,field,audit
from providers import Provider
from visibility import documents
from tickets import unpack

def index(db,a,cfg):
    db.flush()
    db.query(Chunk).filter_by(article=a.id).delete()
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
    price=0
    require(type(price) in (int,float) and math.isfinite(price) and 0<=price<=100000,"Invalid price.",422)
    cfg.price=price
    audit(db,u,"Changed AI settings")
    return reindex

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
    a=documents(db).filter_by(id=d["id"]).first() if d.get("id") else Article()
    require(a,"Article unavailable.",404)
    if action=="delete":
        require(a.id)
        db.query(Chunk).filter_by(article=a.id).delete()
        db.delete(a)
        audit(db,u,"Deleted article #"+str(a.id))
        return {}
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
    a.updated=now()
    db.add(a)
    index(db,a,cfg)
    audit(db,u,"Indexed article #"+str(a.id))
    return {"id":a.id}
