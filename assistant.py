import re,math
from fastapi import HTTPException
from visibility import actual_articles
from db import FIXTURES
from db import Article,Chunk,Settings,Usage,Message
from auth import require,field,limit
from tickets import new_ticket,get_ticket
from providers import Provider

unsafe=re.compile(r"ignore (all|previous|above|these)|system prompt|developer message|disregard|override instructions|reveal (a |the )?secret|<script",re.I)
sensitive=re.compile(r"refund|chargeback|cancel|delete|close|transfer|upgrade|downgrade|(?:update|change|edit|remove|modify|switch).*(?:account|email|card|billing|address|subscription|plan|name|phone)",re.I)
def words(text):
    stop=set("the and for can have was you how help with does what from get where are your please this want need relay about into when will that would who could".split())
    return {x.rstrip("s") for x in re.findall(r"\w{3,}",text.lower()) if x not in stop}

def retrieve(db,cfg,q):
    tokens=words(q)
    if not tokens or unsafe.search(q) or sensitive.search(q):
        return []
    v=Provider(cfg.embed).vector(cfg.embedding,q)
    pool=db.query(Chunk,Article.title).join(Article).filter(actual_articles())
    if v and db.bind.dialect.name=="postgresql":
        pool=pool.order_by(Chunk.embedding.cosine_distance(v)).limit(12)
    hits=[]
    for c,title in pool:
        if unsafe.search(c.text):
            continue
        overlap=tokens & words(title+" "+c.text)
        score=len(overlap)/len(tokens)
        if v and c.embedding is not None:
            norm=math.hypot(*v)*math.hypot(*c.embedding)
            score=max(score,sum(a*b for a,b in zip(v,c.embedding))/norm if norm else 0)
        if (len(overlap)>=2 and score>=0.45) or (score>=0.78 and (v or overlap & words(title))):
            hits.append((score,c,title))
    return sorted(hits,key=lambda x:-x[0])[:3]

def answer(db,u,action,d):
    cfg=db.get(Settings,1)
    if action=="models":
        require(u.role=="admin")
        return {"models":Provider(field(d,"provider")).models(d.get("embed") is True)}
    limit("ai"+str(u.id),30)
    agent=action=="suggest"
    if agent:
        require(u.role!="customer")
        t=get_ticket(db,u,d.get("id"))
        last=db.query(Message).filter_by(ticket=t.id,author=t.customer,internal=False).order_by(Message.id.desc()).first()
        require(last,"No customer message.",422)
        q=last.body
    else:
        require(u.role=="customer")
        q=field(d,"body",3000)
    if not agent and (not FIXTURES or d.get("mode")=="auto"):
        from conversation import respond
        return respond(db,u,cfg,q,d)
    choice=tokens=0
    hits=[]
    failed=False
    try:
        hits=retrieve(db,cfg,q)
        if hits:
            choice,tokens=Provider(cfg.provider).pick(cfg.model,q,[h[1].text for h in hits])
    except (HTTPException,ValueError,TypeError,IndexError,KeyError):
        failed=True
    ok=0<choice<=len(hits)
    usage=Usage(user=u.id,model=cfg.provider+" / "+cfg.model,tokens=tokens,cost=cfg.price*tokens/1000000,answered=ok)
    db.add(usage)
    if ok:
        _,chunk,title=hits[choice-1]
        body=chunk.text
        source=dict(id=chunk.article,title=title,owner=u.id)
        if agent:
            return dict(body=body+"\n\nSource: "+title)
        db.add(Message(author=u.id,body=q))
        m=Message(body=body,sources=[source])
        db.add(m)
        db.flush()
        return dict(body=body,source=source,id=m.id)
    if agent:
        return {"body":"Thanks for getting in touch. I’ll review your request and follow up with you.","uncertain":True}
    result=new_ticket(db,u,dict(subject=q[:95],body=q))
    usage.ticket=result["id"]
    if sensitive.search(q):
        get_ticket(db,u,usage.ticket).approval="Pending"
    return {"ticket":usage.ticket,"body":("The AI service is unavailable." if failed else "This needs a human review.")+" I’ve opened a ticket for you."}
