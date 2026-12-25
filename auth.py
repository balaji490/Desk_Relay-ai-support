import hashlib,secrets,re,smtplib,ssl,threading
from email.message import EmailMessage
from urllib.parse import urlparse
from fastapi import HTTPException,Request,Response
from redis import Redis
from passwords import password
from visibility import excluded
from db import FIXTURES,User,Session,Login,Token,Settings,Audit,env,DEMO,ORIGIN,now,engine,Base

def require(ok,msg="Access denied",code=403):
    if not ok:
        raise HTTPException(code,msg)

def field(data,key,n=200,minimum=1):
    value=data.get(key,"")
    require(isinstance(value,str) and minimum<=len(value.strip())<=n,f"Check {key} ({minimum}–{n} characters).",422)
    return value.strip()

def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()

def public(u):
    return dict(id=u.id,name=u.name,email=u.email,role=u.role)

def audit(db,u,action):
    db.add(Audit(actor=u.id,action=action))

redis=Redis.from_url(env("REDIS_URL")) if env("REDIS_URL") else None
counts={}
lock=threading.Lock()
def limit(key,max_requests):
    bucket=now()//60
    if redis:
        k=f'relay:{bucket}:{key}'
        count,_=redis.pipeline().incr(k).expire(k,120).execute()
    else:
        with lock:
            if counts.get("minute")!=bucket:
                counts.clear()
                counts["minute"]=bucket
            count=counts[key]=counts.get(key,0)+1
    require(count<=max_requests,"Too many requests. Try again in a minute.",429)

def initialize():
    if DEMO:
        if urlparse(ORIGIN).hostname not in ("localhost","127.0.0.1"):
            raise RuntimeError("Demo requires a loopback origin")
        if engine.dialect.name=="sqlite":
            Base.metadata.create_all(engine)
    elif not ORIGIN.startswith("https://"):
        raise RuntimeError("Set HTTPS ORIGIN or enable local DEMO")
    with Session() as db:
        if not db.get(Settings,1):
            db.add(Settings(id=1))
        if FIXTURES and not db.query(User).first():
            for role,name in [('customer','Alex Chen'),('agent','Maya Rao'),('admin','Sam Ellis')]:
                db.add(User(email=role+'@relay.test',password=password('Relay-local-42'),name=name,role=role,verified=True))
        if not FIXTURES and env("ADMIN_EMAIL") and not db.query(User).filter_by(email=env("ADMIN_EMAIL").lower()).first():
            require(not excluded(env("ADMIN_EMAIL").lower()),"Use a real administrator address.")
            require(len(env("ADMIN_PASSWORD",""))>=14,"Set a strong bootstrap password")
            db.add(User(email=env("ADMIN_EMAIL").lower(),name=env("ADMIN_NAME") or env("ADMIN_EMAIL").split("@")[0],role="admin",password=password(env("ADMIN_PASSWORD")),verified=True))
        db.commit()

def session(db,request):
    s=db.get(Login,digest(request.cookies.get("relay","")))
    if s and s.expires>now():
        u=db.get(User,s.user)
        if u and not excluded(u.email):
            return s,u
    return None,None

def signin(db,response,u):
    raw=secrets.token_urlsafe(36)
    ttl=int(env("SESSION_SECONDS","28800"))
    s=Login(id=digest(raw),user=u.id,csrf=secrets.token_urlsafe(),expires=now()+ttl)
    db.add(s)
    response.set_cookie("relay",raw,httponly=True,secure=not DEMO or ORIGIN.startswith("https:"),samesite="none" if not DEMO and env("CROSS_SITE_WIDGET")=="1" else "lax",max_age=ttl)
    audit(db,u,"Signed in")
    return {"user":public(u),"csrf":s.csrf}

def send_link(db,email,kind,role=None):
    raw=secrets.token_urlsafe()
    db.query(Token).filter_by(email=email,purpose=kind).delete()
    db.add(Token(id=digest(raw),email=email,role=role,purpose=kind,expires=now()+1800))
    link=ORIGIN+"/"+kind+"#"+raw
    if DEMO:
        return {"link":link}
    msg=EmailMessage()
    msg["From"]=env("SMTP_FROM")
    msg["To"]=email
    msg["Subject"]="Relay • "+kind.title()
    msg.set_content("Open your one-time link within 30 minutes:\n"+link)
    try:
        with smtplib.SMTP(env("SMTP_HOST"),int(env("SMTP_PORT","587")),timeout=10) as m:
            m.starttls(context=ssl.create_default_context())
            m.login(env("SMTP_USER"),env("SMTP_PASSWORD"))
            m.send_message(msg)
    except Exception:
        raise HTTPException(503,"Email delivery unavailable. Contact the administrator.")
    return {}

def authenticate(db,action,d,response):
    if FIXTURES and action=="login" and d.get("demoRole") in ("customer","agent","admin"):
        return signin(db,response,db.query(User).filter_by(email=d["demoRole"]+"@relay.test").one())
    if action in ('reset','verify','invite'):
        t=db.get(Token,digest(field(d,"token")))
        require(t and t.expires>now() and t.purpose==action,"Link expired or already used.",400)
        email=t.email
        role=t.role
        require(db.query(Token).filter_by(id=t.id).delete()==1,"Link already used.",400)
    elif action=="google":
        require(env("GOOGLE_CLIENT_ID"),"Google login is disabled.")
        try:
            from google.oauth2.id_token import verify_oauth2_token
            from google.auth.transport.requests import Request as GoogleRequest
            claims=verify_oauth2_token(field(d,"credential",6000),GoogleRequest(),env("GOOGLE_CLIENT_ID"))
            require(claims.get("email_verified"))
            email=claims["email"].lower()
        except Exception:
            raise HTTPException(401,"Google verification failed.")
    else:
        email=field(d,"email",254).lower()
        require(re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+",email),"Enter a valid email.",422)
    require(not excluded(email),"Sample accounts are disabled. Use your own account.",403)
    u=db.query(User).filter_by(email=email).first()
    if action=="forgot":
        return send_link(db,email,"reset") if u and u.verified else {}
    if action in ("signup","invite"):
        require(not u,"Email already registered.",409)
        u=User(name=field(d,"name",70),email=email,password=password(field(d,"password",128,10)),verified=action=="invite",role=role if action=="invite" else "customer")
        db.add(u)
        db.flush()
        if action=="signup":
            return send_link(db,email,"verify")
    elif action=="verify":
        require(u,"Invalid verification.",400)
        u.verified=True
    elif action=="google":
        if not u:
            u=User(name=claims.get("name",email)[:70],email=email,verified=True,role="customer")
            db.add(u)
            db.flush()
        require(u.verified,"Verify your email first.")
    elif action=="reset":
        require(u and u.verified)
        u.password=password(field(d,"password",128,10))
        db.query(Login).filter_by(user=u.id).delete()
    elif action=="login":
        require(u and u.password and password(field(d,"password",128),u.password),"Incorrect email or password.",401)
        if not u.verified:
            return {"verify":True,**send_link(db,email,"verify")}
    else:
        raise HTTPException(404)
    return signin(db,response,u)

def account(db,u,s,action,d,response):
    if action in ("logout","logoutAll"):
        if action=="logoutAll":
            db.query(Login).filter_by(user=u.id).delete()
        else:
            db.delete(s)
        response.delete_cookie("relay")
        audit(db,u,"Signed out" if action=="logout" else "Signed out everywhere")
    elif action=="profile":
        u.name=field(d,"name",70)
        audit(db,u,"Edited profile")
    elif action=="inviteStaff":
        require(u.role=="admin")
        email=field(d,"email").lower()
        require(re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+",email) and d.get('role') in ('agent','admin'),"Check email and role.",422)
        require(not db.query(User).filter_by(email=email).first(),"Already registered.",409)
        audit(db,u,"Invited "+email)
        return send_link(db,email,"invite",d["role"])
    elif action=="role":
        require(u.role=="admin" and d.get("role") in ("admin","agent","customer"))
        target=db.get(User,d.get("id"))
        require(target and not excluded(target.email) and target.id!=u.id,"You cannot change your own role.")
        target.role=d["role"]
        db.query(Login).filter_by(user=target.id).delete()
        audit(db,u,"Changed "+target.email+" to "+target.role)
    else:
        raise HTTPException(404)
    return {}
