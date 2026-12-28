"""Web Push for opted-in sessions. Only opaque event identifiers leave Relay."""
import base64,json,logging,re,threading
from contextlib import contextmanager
from sqlalchemy import or_
from auth import require
from db import Session,Login,Notification,User,env,now

def public_key():
    key=env("VAPID_PRIVATE_KEY")
    if not key:
        return None
    from py_vapid import Vapid
    from cryptography.hazmat.primitives.serialization import Encoding,PublicFormat
    raw=Vapid.from_string(key).public_key.public_bytes(Encoding.X962,PublicFormat.UncompressedPoint)
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")

def subscribe(db,session,d):
    sub=d.get("subscription")
    if sub is None:
        session.push=None
        return {"enabled":False}
    require(public_key(),"Background delivery is disabled.",503)
    require(isinstance(sub,dict),"Invalid subscription.",422)
    endpoint=sub.get("endpoint")
    keys=sub.get("keys")
    require(isinstance(endpoint,str) and len(endpoint)<2048 and
            re.fullmatch(r"https://(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|(?:[\w-]+\.)*notify\.windows\.com)/[a-zA-Z0-9_/:.?%=&~-]+",endpoint),
            "Unsupported push service.",422)
    require(isinstance(keys,dict) and re.fullmatch(r"[\w-]{87}=?",str(keys.get("p256dh","")),re.ASCII)
            and re.fullmatch(r"[\w-]{22}(?:==)?",str(keys.get("auth","")),re.ASCII),"Invalid subscription keys.",422)
    from cryptography.hazmat.primitives.asymmetric import ec
    try:
        ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(),base64.urlsafe_b64decode(keys["p256dh"]+"="))
    except (ValueError,TypeError):
        require(False,"Invalid subscription keys.",422)
    info=dict(endpoint=endpoint,keys={k:keys[k] for k in ("p256dh","auth")})
    # A browser profile can switch accounts. Revoke any previous association.
    db.query(Login).filter(Login.id!=session.id,Login.push["info"]["endpoint"].as_string()==endpoint).update(
        {Login.push:None},synchronize_session=False)
    if not session.push or session.push["info"]!=info:
        session.push=dict(info=info,since=now(),sent=[])
    return {"enabled":True}

def send(info,payload):
    import requests
    from pywebpush import webpush,WebPushException
    with requests.Session() as client:
        client.max_redirects=0
        try:
            result=webpush(subscription_info=info,data=json.dumps(payload),ttl=300,timeout=6,
                requests_session=client,vapid_private_key=env("VAPID_PRIVATE_KEY"),
                vapid_claims={"sub":env("VAPID_SUBJECT","mailto:relay@example.test")})
            return result.status_code
        except WebPushException as e:
            return getattr(e.response,'status_code',503)

def deliver(clock):
    with Session() as db:
        sessions=db.query(Login).join(User,Login.user==User.id).filter(
            Login.push.isnot(None),Login.expires>clock,User.active.is_(True),User.verified.is_(True)).all()
        for login in sessions:
            saved=login.push
            since=saved["since"]
            events=db.query(Notification).filter(Notification.user==login.user,Notification.created<=clock,
                or_(Notification.created>=since,Notification.schedule["start"].as_integer()>=since)).all()
            pending={}
            for event in events:
                schedule=event.schedule or {}
                started=schedule.get("start",clock+1)<=clock
                at=schedule["start"] if started else event.created
                if at<since or (event.seen and not (started and schedule.get("earlyRead"))):
                    continue
                tag=f"relay-{login.user}-{event.id}-{at}"
                path=f"/tickets/{event.ticket}" if event.ticket else f"/calendar#event{event.id}" if schedule else "/calendar"
                pending[tag]={"tag":tag,"path":path,"type":"ticket" if event.ticket else "calendar" if schedule else "announcement"}
            sent=set(saved["sent"]).intersection(pending)
            for tag in pending.keys()-sent:
                try:
                    status=send(saved["info"],pending[tag])
                except Exception:
                    logging.warning("Web Push temporarily unavailable")
                    break
                if status in (404,410):
                    login.push=None
                    break
                if not 200<=status<300:
                    break
                sent.add(tag)
            if login.push and sent!=set(saved["sent"]):
                login.push={**saved,"sent":sorted(sent)}
        db.commit()

@contextmanager
def notifications():
    if not public_key():
        yield
        return
    stop=threading.Event()
    def loop():
        while not stop.wait(12):
            try:
                deliver(now())
            except Exception:
                logging.warning("Push cycle could not complete")
    thread=threading.Thread(target=loop,daemon=True)
    thread.start()
    try:
        yield
    finally:
        stop.set()
        thread.join(8)
