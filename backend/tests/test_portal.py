from .test_api import signed
from .test_conversation import ask,person
from db import Session,User,Notification,Settings,now
import pytest

@pytest.fixture(autouse=True)
def separate_requests(monkeypatch):
    monkeypatch.setattr("auth.counts",{})

def test_policy_lifecycle():
    admin,agent,c=signed("admin"),signed("agent"),person("policyreader")
    item={"title":"Parking policy","body":"Staff parking costs 55 credits per month."}
    for account in (agent,c):
        assert account.post("/api/addPolicy",json=item).status_code==403
    result=admin.post("/api/addPolicy",json=item)
    assert result.is_success,result.text
    key=result.json()["id"]
    assert admin.get("/api/state").json()["handbook"]["sections"][0]["article"]==key
    state=c.get("/api/state").json()
    assert "handbook" not in state and all(x["id"]!=key for x in state["articles"])
    response=ask(c,"What is the parking policy?").json()
    assert "55 credits" in response["body"] and response["source"]["companyPolicy"]
    for path in ("article","delete","publish"):
        assert agent.post("/api/"+path,json={**item,"id":key,"published":False}).status_code==404
    delete={"id":key,"title":item["title"]}
    assert admin.post("/api/deletePolicy",json=delete).status_code==422
    delete["confirmed"]=True
    assert agent.post("/api/deletePolicy",json=delete).status_code==403
    assert admin.post("/api/deletePolicy",json=delete).is_success
    assert "55 credits" not in ask(c,"What is the parking policy?").json()["body"]

def test_removed_sample_stops_answering():
    c,admin=person("staffpolicy"),signed("admin")
    with Session() as db:
        before=db.get(Settings,1).options
    try:
        assert admin.post("/api/deletePolicy",json=dict(section="sick",title="Sick leave",confirmed=True)).is_success
        assert all(x["id"]!="sick" for x in admin.get("/api/state").json()["handbook"]["sections"])
        assert "8 paid" not in ask(c,"What is the sick leave policy?").json()["body"]
    finally:
        with Session() as db:
            db.get(Settings,1).options=before
            db.commit()

def test_announcement_and_event_delivery(monkeypatch):
    admin,agent,c,other=signed("admin"),signed("agent"),person("eventreader"),person("eventother")
    count=sum(p["active"] and p["role"]=="customer" for p in admin.get("/api/state").json()["people"])
    with Session() as db:
        for status in ("inactive","unverified"):
            db.add(User(name=status,email=status+"@example.org",active=status!="inactive",verified=status!="unverified"))
        db.commit()
    data=dict(title="Team news",body="Join us upstairs.",kind="Announcement",confirmed=True,count=count)
    for account in (agent,c):
        assert account.post("/api/announce",json=data).status_code==403
    assert admin.post("/api/announce",json={**data,"count":count+1}).status_code==409
    assert admin.post("/api/announce",json=data).json()["sent"]==count
    with Session() as db:
        recipients=db.query(User).join(Notification,Notification.user==User.id).filter(Notification.text.startswith("Team news")).all()
        assert len(recipients)==count and all(p.active and p.verified and p.role=="customer" for p in recipients)
    state=lambda: c.get("/api/state").json()
    n=state()["notifications"][0]
    assert n["announcement"] and n["details"]==data["body"] and not state()["calendar"]
    c.post("/api/read",json={"id":n["id"]}).raise_for_status()
    assert state()["notifications"][0]["seen"] and not other.get("/api/state").json()["notifications"][0]["seen"]
    start=now()+3600
    assert admin.post("/api/announce",json={**data,"kind":"Deadline"}).status_code==422
    admin.post("/api/announce",json={**data,"title":"Team party","kind":"Party","start":start}).raise_for_status()
    entry=state()["calendar"][0]
    assert entry["broadcast"] and entry["details"]==data["body"]
    assert c.post("/api/removeReminder",json={"id":entry["id"]}).status_code==404
    c.post("/api/read",json={}).raise_for_status()
    assert all(x["seen"] for x in state()["notifications"])
    monkeypatch.setattr("tickets.now",lambda:start+2)
    late=state()["notifications"][0]
    assert late["created"]==start and not late["seen"] and "Team party" in late["text"]
