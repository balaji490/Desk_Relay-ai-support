from fastapi.testclient import TestClient
from api import app
from auth import initialize
from db import ORIGIN

initialize()
headers={"origin":ORIGIN,"x-relay":"1"}
client = TestClient(app,headers=headers)

def signed(role):
    c=TestClient(app,headers=headers)
    r=c.post('/api/login',json=dict(email=role+"@relay.test",password="Relay-local-42"))
    assert r.status_code==200,r.text
    c.headers['x-csrf']=r.json()['csrf']
    return c

def test_health():
    assert client.get("/api/health").json() == {"ok": True}

def test_security():
    assert TestClient(app).post('/api/login',json={}).status_code==403
    c=signed("customer")
    assert c.post('/api/role',json={"role":"admin","id":1}).status_code==403
    assert c.post('/api/logout',json={},headers={"x-csrf":"wrong"}).status_code==403
    c2=signed("customer")
    assert c.post('/api/logoutAll',json={}).is_success
    assert c2.get("/api/me").json()["user"] is None

def test_links():
    data=dict(name="T",email="test@demo.test",password="test-safe-local")
    link=client.post("/api/signup",json=data).json()["link"]
    token=dict(token=link.split("#")[1])
    assert client.post("/api/verify",json=token).json()["user"]["role"]=="customer"
    assert client.post("/api/verify",json=token).status_code==400
    link=client.post("/api/forgot",json=data).json()["link"]
    assert client.post("/api/reset",json=dict(token=link.split("#")[1],password="a-new-password")).is_success
    assert client.post("/api/login",json=data).status_code==401

