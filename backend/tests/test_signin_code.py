"""Only local test accounts. SMTP transport is always intercepted."""
import re
from unittest.mock import patch
import pytest
from db import Session,SigninCode,now
from .test_qa import register,client

@pytest.fixture
def codes(monkeypatch):
    monkeypatch.setenv("RELAY_EMAIL_CODE","1")
    monkeypatch.setenv("RELAY_MAILPIT","1")
    monkeypatch.setenv("SMTP_HOST","mailpit")
    monkeypatch.setenv("SMTP_FROM","relay@example.test")
    monkeypatch.setattr("auth.counts",{})
    with patch("auth.smtplib.SMTP") as smtp:
        yield smtp

def message(smtp):
    return smtp.return_value.__enter__.return_value.send_message.call_args.args[0]

def code(smtp):
    return re.search(r"code is ([0-9]{6})",message(smtp).get_content())[1]

def test_code_before_session_and_reset(codes):
    c=client()
    d=register("otp@example.test")
    signup=c.post("/api/signup",json=d).raise_for_status().json()
    assert set(signup)=={"challenge","resendAfter","email","mailpit"}
    assert c.get("/api/state").status_code==401
    first=dict(challenge=signup["challenge"],code=code(codes))
    login=c.post("/api/loginCode",json=first).raise_for_status().json()
    assert login["user"]["email"]==d["email"]
    assert client().post("/api/loginCode",json=first).status_code==400
    c.post("/api/logout",json={},headers={"x-csrf":login["csrf"]}).raise_for_status()
    assert c.post("/api/login",json={**d,"password":"bad password"}).status_code==401
    assert codes.call_count==1
    challenge=c.post("/api/login",json=d).json()["challenge"]
    assert c.get("/api/state").status_code==401
    pending=dict(challenge=challenge,code=code(codes))
    c.post("/api/forgot",json=d).raise_for_status()
    token=message(codes).get_content().split("/reset#")[1].split()[0]
    c.post("/api/reset",json={"token":token,"password":"new-password-for-local"}).raise_for_status()
    assert client().post("/api/loginCode",json=pending).status_code==400
    assert client().post("/api/login",json=d).status_code==401

def test_failed_attempts_expiry_and_resend(codes,monkeypatch):
    c=client()
    d=register("otp-retry@example.test")
    clock=now()
    monkeypatch.setattr("auth.now",lambda:clock)
    challenge=c.post("/api/signup",json=d).json()["challenge"]
    original=code(codes)
    retry=lambda:c.post("/api/resendCode",json={"challenge":challenge})
    check=lambda key,value:c.post("/api/loginCode",json={"challenge":key,"code":value})
    assert retry().status_code==429
    clock+=31
    new=retry().raise_for_status().json()["challenge"]
    assert new!=challenge and check(challenge,original).status_code==400
    correct=code(codes)
    with Session() as db:
        from auth import digest
        row=db.query(SigninCode).filter_by(challenge=digest(new)).one()
        assert row.proof!=correct and row.challenge!=new
    for _ in range(5):
        assert check(new,"000001" if correct=="000000" else "000000").status_code==400
    assert check(new,correct).status_code==400
    pending=c.post("/api/login",json=d).json()["challenge"]
    clock+=601
    assert check(pending,code(codes)).status_code==400
    assert c.get("/api/state").status_code==401

def test_smtp_failure_does_not_sign_in(codes):
    codes.side_effect=OSError
    c=client()
    d=register("otp-failure@example.test")
    assert c.post("/api/signup",json=d).status_code==503
    assert c.post("/api/login",json=d).status_code==401
    assert c.get("/api/state").status_code==401

def test_only_approved_address_uses_gmail(codes,monkeypatch):
    from auth import deliver
    approved="approved@example.org"
    for k,v in dict(RELAY_GMAIL_RECIPIENT=approved,RELAY_GMAIL_FROM="sender@example.org",
                    SMTP_USER="sender@example.org",SMTP_PASSWORD="stub",SMTP_PORT="1025").items():
        monkeypatch.setenv(k,v)
    assert deliver(approved,"Test","Test")=={}
    codes.assert_called_with("smtp.gmail.com",587,timeout=10)
    transport=codes.return_value.__enter__.return_value
    transport.starttls.assert_called_once()
    transport.login.assert_called_once()
    assert message(codes)["To"]==approved
    assert deliver("unapproved@example.org","Test","Test")=={"mailpit":True}
    codes.assert_called_with("mailpit",1025,timeout=10)
    transport.login.assert_called_once()
