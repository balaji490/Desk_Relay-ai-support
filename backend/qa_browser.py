"""Launch one isolated Playwright suite. Never accepts a target URL."""
import asyncio,json,os,socket,subprocess,sys,tempfile,threading,time
from pathlib import Path
from urllib.request import urlopen
import paths
from alembic import command
from alembic.config import Config
import uvicorn

suite=sys.argv[1]
assert suite in ("screenshots","live-chat","benchmark-ui","portal","e2e","qa","controls","metrics","accessibility","push")
paths.DIST=paths.ROOT/".local"/"qa-dist"
assert (paths.DIST/"index.html").is_file()
with tempfile.TemporaryDirectory() as folder, socket.socket() as listener:
    listener.bind(("127.0.0.1",0))
    origin="http://127.0.0.1:"+str(listener.getsockname()[1])
    fixtures=suite not in ("live-chat","benchmark-ui")
    os.environ.update(ORIGIN=origin,BASE_URL=origin,DEMO="1",RELAY_FIXTURES=str(int(fixtures)),
        GOOGLE_CLIENT_ID="",REDIS_URL="",ADMIN_EMAIL="",PYTHON_DOTENV_DISABLED="1",
        DATABASE_URL="sqlite:///"+folder+"/test.db",RELAY_NO_WEIGHTS="0" if suite=="benchmark-ui" else "1",
        CHECK_SCENE="1",PREVIEW_ONLY="0",QA_LOCAL="1",WIDGET_ORIGINS="")
    for key in ("GEMINI_API_KEY","OPENAI_API_KEY","ANTHROPIC_API_KEY","SMTP_HOST","SMTP_PASSWORD"):
        os.environ.pop(key,None)
    command.upgrade(Config(str(paths.MIGRATIONS)),"head")
    from api import app
    from db import engine,Session,User,Ticket,Message,now,Rating,Usage
    import local_model
    assert Path(engine.url.database).parent.samefile(folder)
    routes=set()
    async def record(scope,receive,send):
        async def response(event):
            if event['type'] in ('http.response.start','websocket.accept'):
                path=scope['path']
                if path.startswith('/api/files/'):path='/api/files/{i}'
                elif path.startswith('/assets/'):path='/assets/*'
                elif not path.startswith('/api/') and path!='/widget':path='/{path:path}'
                routes.add(f"{scope.get('method','WEBSOCKET')} {path} {event.get('status','accepted')}")
            await send(event)
        await app(scope,receive,response)
    server=uvicorn.Server(uvicorn.Config(record,access_log=False,log_level="warning"))
    def serve():
        options={'loop_factory':asyncio.SelectorEventLoop} if sys.platform=="win32" and sys.version_info>=(3,12) else {}
        asyncio.run(server.serve(sockets=[listener]),**options)
    worker=threading.Thread(target=serve,daemon=True)
    worker.start()
    try:
        for _ in range(200):
            if server.started:break
            time.sleep(.1)
        assert server.started
        with urlopen(origin+'/api/health',timeout=3) as r:assert r.status==200
        if suite=="qa":
            with Session() as db:
                customer=db.query(User).filter_by(role="customer").one()
                db.add(User(name="Sage QA",email="sage@example.test",verified=True,password=customer.password))
                for i in range(94):
                    t=Ticket(subject=f"Request {i:03}",customer=customer.id)
                    db.add(t)
                    db.flush()
                    db.add(Message(ticket=t.id,author=customer.id,body="Status request"))
                db.commit()
                tickets=db.query(Ticket).all()
                scores=db.query(Rating).all()
                assert len(tickets)==100 and not db.query(Usage).count()
                replies=[t.first_reply-t.created for t in tickets if t.first_reply]
                os.environ["QA_STATS"]=json.dumps([str(sum(t.status=="Open" for t in tickets)),"—",
                    str(round(sum(replies)/len(replies)/60))+"m",str(round(100*sum(s.score>0 for s in scores)/len(scores)))+"%"])
        if suite=="metrics":
            with Session() as db:
                customer=db.query(User).filter_by(role="customer").one()
                for outcome,cost in [('resolved',0.01025),('answered',0.00125),('clarifying',None)]:
                    db.add(Usage(user=customer.id,outcome=outcome,cost=cost,tokens=20,model='fixture'))
                db.commit()
                assert db.query(Usage).count()==3
                assert db.query(Ticket).filter_by(status='Open').count()==3
        print("Isolated",suite,"ready",flush=True)
        subprocess.run(["node","tests/"+suite+".cjs"],cwd=paths.FRONTEND,check=True,timeout=400)
    finally:
        server.should_exit=True
        worker.join(15)
        (paths.ROOT/'.local'/f'qa-routes-{suite}.json').write_text(json.dumps(sorted(routes)))
        local_model.stop()
        engine.dispose()
