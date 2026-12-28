import base64,secrets
import push
from db import Session,Notification,now
from .test_api import signed

def test_push_delivery(monkeypatch):
    monkeypatch.setenv("VAPID_PRIVATE_KEY",secrets.token_urlsafe(32))
    c=signed("customer")
    data=c.get("/api/me").json()
    assert data["pushKey"] and not data['pushEnabled']
    sub=dict(endpoint="https://example.test/invalid",keys=dict(p256dh=data["pushKey"],auth=secrets.token_urlsafe(16)))
    assert c.post("/api/push",json=dict(subscription=sub)).status_code==422
    sub["endpoint"]="https://fcm.googleapis.com/fcm/send/local-fixture"
    assert c.post("/api/push",json=dict(subscription=sub)).json()["enabled"]
    clock=now()+60
    with Session() as db:
        db.add(Notification(user=data["user"]["id"],created=clock,text="Private",schedule=dict(start=clock+60)))
        db.commit()
    out=[]
    monkeypatch.setattr(push,"send",lambda info,payload:out.append(payload) or 201)
    push.deliver(clock-1)
    before=len(out)
    push.deliver(clock)
    push.deliver(clock)
    assert len(out)==before+1 and "Private" not in str(out)
    push.deliver(clock+60)
    assert len(out)==before+2
    assert c.post("/api/push",json=dict(subscription=None)).json()=={"enabled":False}
    assert not c.get("/api/me").json()["pushEnabled"]

def test_cookies_and_google(monkeypatch):
    import auth
    c=signed('agent')
    assert not next(iter(c.cookies.jar)).secure
    assert not c.get('/api/me').json().get('google')
    monkeypatch.setattr(auth,'DEMO',False)
    assert next(iter(signed("agent").cookies.jar)).secure
