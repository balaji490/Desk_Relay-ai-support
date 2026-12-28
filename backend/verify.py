"""Run in a dedicated demo database. Set CHANNEL=chrome to use installed Chrome."""
import os
import subprocess
import sys
import tempfile
import time
from paths import BACKEND, FRONTEND
from urllib.request import urlopen

node = ["node"]
py = [sys.executable, "-m"]
def run(*args):
    print("Running", *args, flush=True)
    subprocess.run(args, cwd=FRONTEND if args[0]=="node" else BACKEND, check=True)

run(*node,"node_modules/typescript/bin/tsc")
run(*node,"node_modules/eslint/bin/eslint.js","src")
run(*py,"pytest","-q")
run(*node,"--experimental-strip-types","tests/unit.mjs")
if (FRONTEND/"node_modules/vitest/vitest.mjs").exists():
    run(*node,"node_modules/vitest/vitest.mjs","run","tests")
elif os.getenv("RELAY_OFFLINE")=="1":
    print("SKIPPED Vitest unavailable in offline profile",flush=True)
else:
    sys.exit("Install Vitest first")
run(*node,"node_modules/vite/bin/vite.js","build")
with tempfile.TemporaryDirectory() as folder:
    for test,port in [("live-chat.cjs",8196),("e2e.cjs",8193),("screenshots.cjs",8195)]:
        origin = "http://127.0.0.1:"+str(port)
        os.environ.update(ORIGIN=origin,BASE_URL=origin,DEMO="1",RELAY_FIXTURES="0" if test=="live-chat.cjs" else "1",RELAY_NO_WEIGHTS="1",ADMIN_EMAIL="",DATABASE_URL="sqlite:///"+folder+"/"+str(port)+".db",REDIS_URL="",GOOGLE_CLIENT_ID="")
        run(*py,"alembic","upgrade","head")
        # Exit through Uvicorn so Windows venv launchers also release SQLite handles.
        service = """
import sys, threading, json, asyncio
sys.path[:] = json.loads(sys.argv[2])
import uvicorn
server = uvicorn.Server(uvicorn.Config('api:app',port=int(sys.argv[1]),access_log=False))
def shutdown():
    sys.stdin.buffer.read()
    server.should_exit = True
threading.Thread(target=shutdown,daemon=True).start()
if sys.platform == "win32":
    asyncio.run(server.serve(), loop_factory=asyncio.SelectorEventLoop)
else:
    server.run()
"""
        # A Windows venv python.exe may be a redirector that outlives its parent.
        # Own the worker itself while preserving the venv's module paths.
        import json
        executable = sys._base_executable if os.name=="nt" else sys.executable
        proc=subprocess.Popen([executable,"-c",service,str(port),json.dumps(sys.path)],cwd=BACKEND,stdin=subprocess.PIPE)
        try:
            for _ in range(100):
                if proc.poll() is not None:
                    raise RuntimeError("Server exited")
                try:
                    with urlopen(origin+"/api/health",timeout=1) as r:
                        if r.status==200:
                            break
                except OSError:
                    time.sleep(.2)
            else:
                raise RuntimeError("API unavailable")
            run("node","tests/"+test)
        finally:
            proc.stdin.close()
            try:
                status=proc.wait(timeout=15)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()
                raise RuntimeError("Test server shutdown timed out")
            if status:
                raise RuntimeError("Test server did not shut down cleanly")
print("All available checks and cleanup completed")
