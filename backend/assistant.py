import re,math
from fastapi import HTTPException
from visibility import actual_articles
from db import Article,Chunk,Settings,Usage,Message
from auth import require,field,limit
from tickets import get_ticket
from providers import Provider

unsafe=re.compile(r"ignore (all|previous|above|these)|system prompt|developer message|disregard|override instructions|reveal (a |the )?secret|<script",re.I)
sensitive=re.compile(r"refund|chargeback|cancel|delete|close|transfer|upgrade|downgrade|(?:update|change|edit|remove|modify|switch).*(?:account|email|card|billing|address|subscription|plan|name|phone)",re.I)
def words(text):
    stop=set("the and for can have was you how help with does what from get where are your please this want need relay about into when will that would who could".split())
    return {x.rstrip("s") for x in re.findall(r"\w{3,}",text.lower()) if x not in stop}

def retrieve(db,cfg,q):
    from workflow import refund_info
    from agenda import SPECIAL_LEAVE,PLANT_CONTEXT,match_section
    def policy_terms(text):
        text=re.sub(r'\b(?:wfh|work(?:ing)? from home|work(?:ing)? remotely)\b','remote work',text,flags=re.I)
        text=re.sub(r'\b(?:pto|paid time off|vacation)\b','annual leave',text,flags=re.I)
        return words(text)-{'please','tell','explain','regarding','company','our','policy','policie','detail'}
    tokens=policy_terms(q)
    section=match_section(q)
    if section and section['id'] in ('leave','sick') and re.search(r'\b(?:how many|how much|entitled|entitlement|allowance|eligible)\b',q,re.I):
        # "How many leaves I can take" should find an "Annual leave" article
        # even if the article body contains only a number and eligibility terms.
        tokens={'leave','sick' if section['id']=='sick' else 'annual'}
    elif 'leave' in tokens and PLANT_CONTEXT.search(q):
        return []
    if not tokens or unsafe.search(q) or (sensitive.search(q) and not refund_info(q)):
        return []
    v=Provider(cfg.embed).vector(cfg.embedding,q)
    pool=db.query(Chunk,Article.title,Article.is_policy).join(Article).filter(actual_articles(),Article.published.is_(True))
    threshold=(cfg.options or {}).get("threshold",.45)
    if v and db.bind.dialect.name=="postgresql":
        pool=pool.order_by(Chunk.embedding.cosine_distance(v)).limit(12)
    hits=[]
    for c,title,is_policy in pool:
        if unsafe.search(c.text):
            continue
        indexed=policy_terms(title+" "+c.text)
        overlap=tokens & indexed
        if special:=SPECIAL_LEAVE.search(q):
            if special[0].casefold() not in indexed:
                continue
        if 'sick' in tokens and 'leave' in tokens and 'sick' not in indexed:
            continue
        if 'annual' in tokens and 'leave' in tokens and 'sick' in indexed and 'annual' not in indexed:
            continue
        score=len(overlap)/len(tokens)
        title_terms=policy_terms(title)
        if tokens=={'annual','leave'} and title_terms=={'leave'}:
            score=1
        if title_terms and title_terms<=tokens and (len(title_terms)>1 or re.search(r'\bpolic(?:y|ies)\b',q,re.I)):
            score=1
        if v and c.embedding is not None:
            norm=math.hypot(*v)*math.hypot(*c.embedding)
            score=max(score,sum(a*b for a,b in zip(v,c.embedding))/norm if norm else 0)
        if score>=threshold and (len(overlap)>=2 or (score>=.78 and (v or overlap & title_terms))):
            hits.append((score+(.06 if is_policy else 0),c,title))
    return sorted(hits,key=lambda x:-x[0])[:3]

def answer(db,u,action,d,emit=None):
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
    if not agent:
        from conversation import respond
        return respond(db,u,cfg,q,d,emit)
    choice=tokens=0
    hits=[]
    try:
        hits=retrieve(db,cfg,q)
        if hits:
            choice,tokens=Provider(cfg.provider).pick(cfg.model,q,[h[1].text for h in hits])
    except (HTTPException,ValueError,TypeError,IndexError,KeyError):
        choice=0
    ok=0<choice<=len(hits)
    usage=Usage(user=u.id,model=cfg.provider+" / "+cfg.model,tokens=tokens,cost=cfg.price*tokens/1000000 if cfg.price and tokens else None,answered=ok)
    db.add(usage)
    if ok:
        _,chunk,title=hits[choice-1]
        body=chunk.text
        return dict(body=body+"\n\nSource: "+title)
    return {"body":"Thanks for getting in touch. I’ll review your request and follow up with you.","uncertain":True}
