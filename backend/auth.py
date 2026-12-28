import hashlib,secrets,re,smtplib,ssl,threading
from email.message import EmailMessage
from urllib.parse import urlparse
from fastapi import HTTPException,Request,Response
from redis import Redis
from passwords import password
from visibility import excluded
from db import FIXTURES,User,Session,Login,Token,SigninCode,Settings,Audit,env,DEMO,ORIGIN,now,engine,Base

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
    return dict(id=u.id,name=u.name,email=u.email,role=u.role,active=u.active)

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
                secret=env("DEMO_PASSWORD","Relay-local-42")
                if role=="admin":
                    secret=env("DEMO_ADMIN_PASSWORD") or secret
                db.add(User(email=role+'@relay.test',password=password(secret),name=name,role=role,verified=True))
        if not FIXTURES and env("ADMIN_EMAIL") and not db.query(User).filter_by(email=env("ADMIN_EMAIL").lower()).first():
            require(not excluded(env("ADMIN_EMAIL").lower()),"Use a real administrator address.")
            require(len(env("ADMIN_PASSWORD",""))>=14,"Set a strong bootstrap password")
            db.add(User(email=env("ADMIN_EMAIL").lower(),name=env("ADMIN_NAME") or env("ADMIN_EMAIL").split("@")[0],role="admin",password=password(env("ADMIN_PASSWORD")),verified=True))
        db.commit()

def session(db,request):
    s=db.get(Login,digest(request.cookies.get("relay","")))
    if s and s.expires>now():
        u=db.get(User,s.user)
        if u and u.active and not excluded(u.email):
            return s,u
    return None,None

def signin(db,response,u):
    require(u.active,"This account is inactive.",403)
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
    from workspace import preferences
    prefs=preferences(db.get(Settings,1))
    text=prefs[kind+"Mail"].replace("{company}",prefs["company"])
    mailpit=DEMO and env("RELAY_MAILPIT")=="1"
    if DEMO and not mailpit:
        return {"link":link,"preview":text.replace("{link}","").strip()}
    deliver(email,kind.title(),text.replace("{link}",link))
    return {}

def deliver(email,subject,body):
    local=DEMO and env("RELAY_MAILPIT")=="1"
    gmail=local and email==env("RELAY_GMAIL_RECIPIENT","").strip().lower() and not email.endswith(".test")
    mailpit=local and not gmail
    if gmail:
        require(all(env(k) for k in ("RELAY_GMAIL_FROM","SMTP_USER","SMTP_PASSWORD")),
                "Gmail sender settings are incomplete.",503)
    msg=EmailMessage()
    msg["From"]=env("RELAY_GMAIL_FROM" if gmail else "SMTP_FROM")
    msg["To"]=email
    msg["Subject"]="Relay • "+subject
    msg.set_content(body)
    try:
        host="smtp.gmail.com" if gmail else env("SMTP_HOST")
        if mailpit and host not in ("mailpit","127.0.0.1","localhost"):
            raise ValueError("Mailpit must be local")
        with smtplib.SMTP(host,587 if gmail else int(env("SMTP_PORT","587")),timeout=10) as m:
            if not mailpit:
                m.starttls(context=ssl.create_default_context())
                m.login(env("SMTP_USER"),env("SMTP_PASSWORD"))
            m.send_message(msg)
    except Exception:
        raise HTTPException(503,"Email delivery unavailable. Contact the administrator.")
    return {"mailpit":True} if mailpit else {}

CODE_TTL=600
RESEND_WAIT=30

def issue_code(db,u):
    require(u.active,"This account is inactive.")
    limit("code:"+str(u.id),5)
    challenge=secrets.token_urlsafe(32)
    code=f"{secrets.randbelow(1000000):06d}"
    db.query(SigninCode).filter_by(user=u.id).delete()
    db.add(SigninCode(user=u.id,challenge=digest(challenge),proof=digest(challenge+":"+code),
                      expires=now()+CODE_TTL,attempts=5))
    db.flush()
    route=deliver(u.email,"Sign-in code",f"Your Relay sign-in code is {code}.\n\nIt expires in 10 minutes. Only enter it in Relay. If you did not request this code, ignore this email.")
    return dict(challenge=challenge,email=u.email,resendAfter=RESEND_WAIT,**route)

def confirm_code(db,action,d,response):
    challenge=field(d,"challenge",100)
    query=db.query(SigninCode).filter_by(challenge=digest(challenge))
    item=query.with_for_update().first()
    expired="Code expired or already used. Start again."
    require(item and item.expires>now() and item.attempts>0,expired,400)
    u=db.get(User,item.user)
    require(u and u.active and not excluded(u.email))
    if action=="resendCode":
        require(now()>=item.expires-CODE_TTL+RESEND_WAIT,"Wait 30 seconds before resending.",429)
        return issue_code(db,u)
    code=field(d,"code",6,6)
    if not secrets.compare_digest(item.proof,digest(challenge+":"+code)):
        remaining=item.attempts-1
        query.update({SigninCode.attempts:SigninCode.attempts-1})
        db.commit()
        raise HTTPException(400,f"Incorrect code. Attempts left: {remaining}." if remaining else "Too many attempts. Start again.")
    require(query.delete()==1,expired,400)
    db.query(Token).filter_by(email=u.email,purpose="verify").delete()
    u.verified=True
    return signin(db,response,u)

def new_password(data):
    value=field(data,"password",128,10)
    require(len(set(value))>1 and not re.fullmatch(r"(?:password|qwerty|letmein|1234567890)\d*[!.]?",value,re.I),
            "Choose a less predictable password.",422)
    return password(value)

def authenticate(db,action,d,response):
    codes=env("RELAY_EMAIL_CODE")=="1"
    if action in ("loginCode","resendCode"):
        require(codes)
        return confirm_code(db,action,d,response)
    direct=DEMO and not codes and env("RELAY_DIRECT_SIGNIN")=="1"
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
        result=send_link(db,email,"reset") if u and u.active and u.verified else {}
        if DEMO and env("RELAY_MAILPIT")=="1" and email!=env("RELAY_GMAIL_RECIPIENT","").strip().lower():
            result["mailpit"]=True
        return result
    if action in ("signup","invite"):
        require(not u,"Email already registered.",409)
        u=User(name=field(d,"name",70),email=email,password=new_password(d),verified=action=="invite" or direct,role=role if action=="invite" else "customer")
        db.add(u)
        db.flush()
        if action=="signup" and codes:
            return issue_code(db,u)
        if action=="signup" and not direct:
            return send_link(db,email,"verify")
    elif action=="verify":
        require(u,"Invalid verification.",400)
        require(not codes,"Sign in with your password to request a code.",400)
        u.verified=True
    elif action=="google":
        if not u:
            u=User(name=claims.get("name",email)[:70],email=email,verified=True,role="customer")
            db.add(u)
            db.flush()
        require(u.verified,"Verify your email first.")
    elif action=="reset":
        require(u and u.verified)
        u.password=new_password(d)
        db.query(SigninCode).filter_by(user=u.id).delete()
        db.query(Login).filter_by(user=u.id).delete()
    elif action=="login":
        require(u and u.password and password(field(d,"password",128),u.password),"Incorrect email or password.",401)
        if codes:
            return issue_code(db,u)
        if not u.verified:
            if not direct or u.role!="customer":
                return {"verify":True,**send_link(db,email,"verify")}
            require(u.active,"This account is inactive.",403)
            u.verified=True
            db.query(Token).filter_by(email=email,purpose="verify").delete()
    else:
        raise HTTPException(404)
    return signin(db,response,u)

def account(db,u,s,action,d,response):
    if action in ("logout","logoutAll"):
        if action=="logoutAll":
            db.query(SigninCode).filter_by(user=u.id).delete()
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
    elif action=="active":
        require(u.role=="admin" and type(d.get("active")) is bool)
        target=db.get(User,d.get("id"))
        require(target and not excluded(target.email) and target.id!=u.id,"Choose another user.")
        target.active=d["active"]
        if not target.active:
            from db import Ticket
            db.query(Login).filter_by(user=target.id).delete()
            db.query(SigninCode).filter_by(user=target.id).delete()
            db.query(Token).filter_by(email=target.email).delete()
            db.query(Ticket).filter_by(agent=target.id).update({"agent":None})
        audit(db,u,("Activated " if target.active else "Deactivated ")+target.email)
    elif action=="role":
        require(u.role=="admin" and d.get("role") in ("admin","agent","customer"))
        target=db.get(User,d.get("id"))
        require(target and not excluded(target.email) and target.id!=u.id,"You cannot change your own role.")
        target.role=d["role"]
        if target.role=="customer":
            from db import Ticket
            db.query(Ticket).filter_by(agent=target.id).update({"agent":None})
        db.query(Login).filter_by(user=target.id).delete()
        db.query(SigninCode).filter_by(user=target.id).delete()
        audit(db,u,"Changed "+target.email+" to "+target.role)
    else:
        raise HTTPException(404)
    return {}
