"""Offline smoke test for the actual trained adapter. Never touches a live database."""
import os
import tempfile

def check():
    with tempfile.TemporaryDirectory() as folder:
        os.environ.update(DEMO="1",RELAY_FIXTURES="0",DATABASE_URL="sqlite:///"+folder+"/model-check.db",
                          REDIS_URL="",ADMIN_EMAIL="",ORIGIN="http://127.0.0.1:8197",RELAY_NO_WEIGHTS="0")
        from fastapi.testclient import TestClient
        from api import app
        from db import engine, ORIGIN
        from local_model import ready,stop
        from .test_conversation import sample_pdf
        import base64,time
        if not ready():
            raise SystemExit("No validated adapter yet. Run setup-local-ai.cmd first.")
        try:
            with TestClient(app,headers={"origin":ORIGIN,"x-relay":"1"}) as c:
                d=dict(name="Check",email="test@example.org",password="isolated-smoke-test")
                link=c.post('/api/signup',json=d).json()['link']
                c.headers['x-csrf']=c.post('/api/verify',json=dict(token=link.split('#')[1])).json()['csrf']
                def ask(question,**kwargs):
                    started=time.monotonic()
                    result=c.post('/api/chat',json=dict(body=question,**kwargs))
                    result.raise_for_status()
                    item=result.json()
                    print(item["source"]["engine"],round(time.monotonic()-started,2),"seconds",flush=True)
                    print(ascii(item['body']),flush=True)
                    assert item["ticket"] is None and not c.get('/api/state').json()['tickets']
                    if "filename" in kwargs:
                        assert item["source"]["engine"]=="File search" and item["source"]["kind"]=="file"
                        assert "project" in item["body"].lower()
                    else:
                        assert "Qwen" in item['source']['engine'], "The model did not answer"
                    return item
                ask("Explain the difference between a list and a tuple in Python in two sentences.")
                ask("Which of those can I change after creation? Give a one-line example.")
                doc=ask("What is the guide about?",filename="guide.pdf",data=base64.b64encode(sample_pdf()).decode())
                assert 1 in doc['source']['pages']
                state=c.get('/api/state').json()
                assert state['stats']['tokens']>0 and state['stats']['total']==3
                print(state['stats'])
        finally:
            stop()
            engine.dispose()

if __name__=="__main__":
    check()
