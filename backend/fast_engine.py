"""One loopback-only, offline llama.cpp worker. Tokens are emitted as generated."""
import atexit,json,os,secrets,socket,subprocess,time,urllib.request
from fastapi import HTTPException
from install_engine import ROOT,MODEL

server=None
url=None
headers=None
client=urllib.request.build_opener(urllib.request.ProxyHandler({}))

def available():
    return (os.getenv("RELAY_NO_WEIGHTS")!="1" and os.getenv("RELAY_LEGACY_MODEL")!="1"
            and (ROOT/MODEL).is_file() and (ROOT/"llama-server.exe").is_file())

def stop():
    global server
    if server is not None:
        if server.poll() is None:
            server.terminate()
        server.wait()
        server=None

atexit.register(stop)

def ensure_started():
    global server,url,headers
    if server and server.poll() is None:
        return
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port=str(sock.getsockname()[1])
    url='http://127.0.0.1:'+port
    token=secrets.token_urlsafe(32)
    headers={'Authorization':'Bearer '+token,'Content-Type':'application/json'}
    cmd=[str(ROOT/'llama-server.exe'),'-m',str(ROOT/MODEL),'--host','127.0.0.1','--port',port,
         '--offline','--no-webui','--no-warmup','--reasoning','off','--parallel','1','-c','4096',
         '-t',str(min(6,os.cpu_count() or 2)),'--api-key',token]
    env={k:v for k,v in os.environ.items() if k.upper() in {'SYSTEMROOT','PATH','WINDIR','TEMP','TMP','USERPROFILE','LOCALAPPDATA'}}
    server=subprocess.Popen(cmd,cwd=ROOT,env=env,stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,
                            stderr=subprocess.DEVNULL,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    for _ in range(300):
        if server.poll() is not None:
            break
        try:
            with client.open(urllib.request.Request(url+'/health',headers=headers),timeout=1) as r:
                if r.status==200:
                    return
        except OSError:
            time.sleep(.15)
    stop()
    raise OSError("Local engine could not start")

def generate(messages,emit=None):
    try:
        ensure_started()
        payload=dict(messages=messages,stream=True,stream_options={'include_usage':True},max_tokens=320,
                     temperature=.25,top_p=.85,repeat_penalty=1.12,seed=42,chat_template_kwargs={'enable_thinking':False})
        req=urllib.request.Request(url+'/v1/chat/completions',data=json.dumps(payload).encode(),headers=headers)
        parts=[]
        tokens=0
        with client.open(req,timeout=60) as stream:
            for line in stream:
                if not line.startswith(b'data:'):
                    continue
                raw=line[5:].strip()
                if raw==b'[DONE]':
                    break
                obj=json.loads(raw)
                tokens=(obj.get('usage') or {}).get('total_tokens',tokens)
                for choice in obj.get('choices',[]):
                    chunk=choice.get('delta',{}).get('content')
                    if chunk:
                        parts.append(chunk)
                        if emit:
                            emit(chunk)
        if not parts:
            raise ValueError()
        return ''.join(parts).strip(),tokens
    except (OSError,ValueError,TypeError,KeyError):
        stop()
        raise HTTPException(503,'Local model unavailable.') from None
