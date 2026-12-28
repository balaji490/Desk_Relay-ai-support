"""Workspace preferences, public widget configuration and staff reporting."""
import re
from db import Settings,Usage,Message,Rating,Article,Chunk,env
from auth import field,require,audit
from sqlalchemy import func

DEFAULTS=dict(company="Relay",supportEmail="",categories=["General","Account","Billing","Technical"],
    color="#1f4d3a",welcome="How can we help?",threshold=.45,instructions="",
    verifyMail="Verify your {company} account within 30 minutes.\n{link}",
    inviteMail="Join {company} within 30 minutes.\n{link}",
    resetMail="Reset your {company} password within 30 minutes.\n{link}")

def preferences(cfg):
    origins=env("WIDGET_ORIGINS","").replace("'self'","").split()
    return {**DEFAULTS,"origins":origins,**(cfg.options or {})}

def public_config(cfg):
    prefs=preferences(cfg)
    return {k:prefs[k] for k in ("company","supportEmail","color","welcome","categories")}

def save_preferences(db,u,action,d):
    require(u.role=="admin")
    cfg=db.query(Settings).with_for_update().one()
    options=preferences(cfg)
    if action=="widget":
        color=field(d,"color",7)
        require(re.fullmatch(r"#[a-fA-F0-9]{6}",color),"Choose a valid colour.",422)
        origins=field(d,"origins",3000,0).split()
        for origin in origins:
            require(re.fullmatch(r"https://[A-Za-z0-9.-]+(?::\d{1,5})?|http://(?:localhost|127\.0\.0\.1)(?::\d{1,5})?",origin),
                    "Enter HTTPS origins without paths or trailing slashes.",422)
        options.update(color=color,welcome=field(d,"welcome",160),origins=list(dict.fromkeys(origins)))
        audit(db,u,"Updated chat widget and allowed websites")
    else:
        email=field(d,"supportEmail",254,0)
        require(not email or re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+",email),"Check support email.",422)
        categories=list(dict.fromkeys(s.strip() for s in field(d,"categories",1500).splitlines() if s.strip()))
        require(categories and all(len(s)<=50 for s in categories),"Use category names up to 50 characters.",422)
        options.update(company=field(d,"company",80),supportEmail=email,categories=categories)
        for k in ("verifyMail","inviteMail","resetMail"):
            options[k]=field(d,k,3000)
            require("{link}" in options[k],"Include {link} in each email template.",422)
        audit(db,u,"Updated company profile, ticket categories and email templates")
    cfg.options=options
    return {}

def admin_state(db,cfg,ids):
    usage=db.query(Usage).filter(Usage.user.in_(ids)).all()
    questions={i:body for i,body in db.query(Message.id,Message.body).join(Usage,Usage.question==Message.id)
               .filter(Usage.gap.isnot(None),Usage.user.in_(ids))}
    gaps=[dict(id=x.id,question=questions.get(x.question,"Unavailable"),reason=x.gap,created=x.created,
               ticket=x.ticket,article=x.addressed) for x in usage if x.gap]
    scores=[dict(score=r.score,author=m.author,created=m.created,ticket=m.ticket)
            for r,m in db.query(Rating,Message).join(Message,Rating.message==Message.id).filter(Rating.user.in_(ids))]
    return dict(gaps=gaps,options=preferences(cfg),settings=cfg,scores=scores,
        activity=[dict(id=x.id,created=x.created,outcome=x.outcome,cost=x.cost,tokens=x.tokens,model=x.model)
                  for x in usage if x.created])

def article_rows(db,query,staff):
    if not staff:
        return query.filter(Article.published.is_(True)).all()
    counts=dict(db.query(Chunk.article,func.count(Chunk.id)).group_by(Chunk.article).all())
    return [dict(id=a.id,title=a.title,body=a.body,updated=a.updated,published=a.published,
                 chunks=counts.get(a.id,0)) for a in query.all()]
