"""Start on loopback. Use a free local demo port if the default is in use."""
import os
import socket
import threading
import webbrowser
import time
import uvicorn
from dotenv import load_dotenv

load_dotenv()
demo = os.getenv("DEMO") == "1"
host = "127.0.0.1"
port = 8417
if demo:
    with socket.socket() as probe:
        try:
            probe.bind((host,port))
        except OSError:
            probe.bind((host,0))
            port = probe.getsockname()[1]
    os.environ["ORIGIN"] = f"http://{host}:{port}"

def open_when_ready(server):
    for _ in range(150):
        if server.started:
            webbrowser.open(os.environ["ORIGIN"])
            return
        time.sleep(.2)

if __name__ == "__main__":
    server = uvicorn.Server(uvicorn.Config("api:app",host=host,port=port,access_log=False))
    if demo:
        print("Local Relay demo at",os.environ["ORIGIN"],flush=True)
        if os.getenv("OPEN_RELAY") == "1":
            threading.Thread(target=open_when_ready,args=(server,),daemon=True).start()
    server.run()
