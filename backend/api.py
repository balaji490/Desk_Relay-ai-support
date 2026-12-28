from fastapi.exceptions import RequestValidationError
from contextlib import asynccontextmanager
from fastapi import FastAPI,HTTPException,Request,Response,Depends
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse,JSONResponse
from sqlalchemy.exc import IntegrityError
from auth import initialize,session,authenticate,account,public,require,limit
from db import FIXTURES,connection,ORIGIN,DEMO,env
from paths import DIST

@asynccontextmanager
async def lifespan(app):
    initialize()
    if FIXTURES:
        from seed import seed
        seed()
    from push import notifications
    with notifications():
        yield

app=FastAPI(lifespan=lifespan,docs_url=None, redoc_url=None,openapi_url=None)

@app.middleware("http")
async def security(request:Request,next_call):
    if request.method=="POST":
        if request.headers.get("origin")!=ORIGIN or request.headers.get("x-relay")!="1":
            return JSONResponse({"detail":"Untrusted request."},403)
        if not request.headers.get("content-length","").isdigit() or int(request.headers["content-length"])>4500000:
            return JSONResponse({"detail":"Request too large."},413)
    result=await next_call(request)
    result.headers["X-Content-Type-Options"]="nosniff"
    result.headers["Referrer-Policy"]="no-referrer"
    if "Content-Security-Policy" not in result.headers:
        result.headers["Content-Security-Policy"]="frame-ancestors 'self'"
    if request.url.path.startswith("/api/"):
        result.headers["Cache-Control"]="no-store"
    return result

@app.exception_handler(RequestValidationError)
async def invalid(request,exc):
    return JSONResponse({"detail":"Check request fields."},422)

@app.exception_handler(IntegrityError)
async def conflict(request,exc):
    return JSONResponse({"detail":"This record already exists."},409)

@app.get("/api/health")
def health():
    return {"ok": True}

@app.get("/api/me")
def me(request:Request,db=Depends(connection)):
    s,u=session(db,request)
    from workspace import public_config,Settings
    from push import public_key
    return dict(user=public(u) if u else None,csrf=s.csrf if s else None,demo=FIXTURES,local=DEMO,version=5,
                pushKey=public_key() if s else None,pushEnabled=bool(s and s.push),
                widget=public_config(db.get(Settings,1)),google=env("GOOGLE_CLIENT_ID"))

@app.post("/api/chat-stream")
def chat_stream(d:dict,request:Request,db=Depends(connection)):
    """Stream local model output, then publish the committed answer and sources."""
    import json,queue,threading
    from fastapi.responses import StreamingResponse
    from db import Session
    from assistant import answer
    limit(request.client.host+"app",100)
    s,u=session(db,request)
    require(u,"Session expired. Log in again.",401)
    require(u.role=="customer" and s.csrf==request.headers.get("x-csrf"))
    uid=u.id
    db.rollback()
    updates=queue.Queue()
    def work():
        try:
            with Session() as worker:
                _,owner=session(worker,request)
                require(owner and owner.id==uid,"Session expired.",401)
                result=answer(worker,owner,"chat",d,lambda chunk:updates.put({"delta":chunk}))
                worker.commit()
                updates.put({"result":result})
        except HTTPException as e:
            updates.put({"error":e.detail})
        except Exception:
            updates.put({"error":"I couldn’t finish this answer. Please try again."})
        finally:
            updates.put(None)
    def stream():
        threading.Thread(target=work,daemon=True).start()
        while True:
            try:
                item=updates.get(timeout=8)
            except queue.Empty:
                item={}
            if item is None:
                return
            yield json.dumps(item)+"\n"
    return StreamingResponse(stream(),media_type="application/x-ndjson",headers={"X-Accel-Buffering":"no"})

@app.post("/api/{action}")
def command(action:str,d:dict,request:Request,response:Response,db=Depends(connection)):
    guest=action in ("login","signup","loginCode","resendCode","forgot","verify","reset","invite","google")
    limit(request.client.host+("auth" if guest else "app"),(100 if DEMO else 12) if guest else 100)
    if "id" in d:
        require(type(d["id"])==int,"Invalid identifier.",422)
    if guest:
        result=authenticate(db,action,d,response)
    else:
        s,u=session(db,request)
        require(u,"Session expired. Log in again.",401)
        require(s.csrf==request.headers.get("x-csrf"),"Session changed. Reload this page.")
        result=dispatch(db,u,s,action,d,response)
    db.commit()
    return result

def dispatch(db,u,s,action,d,response):
    if action=="push":
        from push import subscribe
        return subscribe(db,s,d)
    if action in ("addPolicy","deletePolicy"):
        from knowledge import manage_policy
        return manage_policy(db,u,action,d)
    if action=="announce":
        from agenda import announce
        return announce(db,u,d)
    if action in ("company","widget"):
        from workspace import save_preferences
        return save_preferences(db,u,action,d)
    if action in ("reminder","removeReminder"):
        from agenda import save
        return save(db,u,action,d)
    if action in ("ticket","update","reply","read","rate"):
        return change(db,u,action,d)
    if action in ("chat","suggest","models"):
        from assistant import answer
        return answer(db,u,action,d)
    if action in ("article","index","delete","settings","publish"):
        from knowledge import manage
        return manage(db,u,action,d)
    return account(db,u,s,action,d,response)

from tickets import router,change
app.include_router(router)

app.mount("/assets", StaticFiles(directory=DIST/"assets",check_dir=False))
@app.get("/relay-worker.js")
def service_worker():
    return FileResponse(DIST/"relay-worker.js",media_type="text/javascript",headers={"Cache-Control":"no-cache"})

@app.get("/widget")
def widget(db=Depends(connection)):
    from workspace import preferences,Settings
    origins=preferences(db.get(Settings,1))["origins"]
    policy=" ".join(["frame-ancestors","'self'",*origins])
    return FileResponse(DIST/"index.html",headers={"Content-Security-Policy":policy,"Cache-Control":"no-store"})

@app.get("/{path:path}")
def spa(path:str):
    if path.startswith("api/"):
        raise HTTPException(404)
    return FileResponse(DIST/"index.html")
