"""Check the built UI in Chromium on a temporary database."""
import os,sys,tempfile,threading,subprocess,time,socket,asyncio
from urllib.request import urlopen
import uvicorn
from paths import FRONTEND, MIGRATIONS

with tempfile.TemporaryDirectory() as folder, socket.socket() as listener:
    listener.bind(('127.0.0.1',0))
    origin="http://127.0.0.1:"+str(listener.getsockname()[1])
    portal="--portal" in sys.argv
    os.environ.update(DEMO="1",RELAY_FIXTURES="1" if portal else "0",DATABASE_URL="sqlite:///"+folder+"/ui.db",
        ADMIN_EMAIL="",REDIS_URL="",ORIGIN=origin,BASE_URL=origin,GOOGLE_CLIENT_ID="")
    from alembic import command
    from alembic.config import Config
    command.upgrade(Config(str(MIGRATIONS)),'head')
    from api import app
    from db import engine
    import local_model
    server=uvicorn.Server(uvicorn.Config(app,access_log=False))
    def serve():
        options={'loop_factory':asyncio.SelectorEventLoop} if sys.platform=="win32" and sys.version_info>=(3,12) else {}
        asyncio.run(server.serve(sockets=[listener]),**options)
    worker=threading.Thread(target=serve,daemon=True)
    worker.start()
    try:
        for _ in range(140):
            if server.started:
                break
            time.sleep(.1)
        with urlopen(origin+'/api/health',timeout=3) as res:
            assert res.status==200
        subprocess.run(["node","tests/portal.cjs" if portal else "tests/benchmark-ui.cjs"],cwd=FRONTEND,check=True)
    finally:
        server.should_exit=True
        worker.join(12)
        local_model.stop()
        engine.dispose()
