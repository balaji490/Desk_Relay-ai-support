from fastapi.exceptions import RequestValidationError
from contextlib import asynccontextmanager
from fastapi import FastAPI,HTTPException,Request,Response,Depends
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse,JSONResponse
from sqlalchemy.exc import IntegrityError
from auth import initialize,session,authenticate,account,public,require,limit
from db import FIXTURES,connection,ORIGIN,DEMO,env

@asynccontextmanager
async def lifespan(app):
    initialize()
    if FIXTURES:
        from seed import seed
        seed()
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
    result.headers["Content-Security-Policy"]="frame-ancestors "+(env("WIDGET_ORIGINS","'self'") if request.url.path=="/widget" else "'self'")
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
    return dict(user=public(u) if u else None,csrf=s.csrf if s else None,demo=FIXTURES,local=DEMO,version=2,google=env("GOOGLE_CLIENT_ID"))

@app.post("/api/{action}")
def command(action:str,d:dict,request:Request,response:Response,db=Depends(connection)):
    guest=action in ("login","signup","forgot","verify","reset","invite","google")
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
    if action in ("ticket","update","reply","read","rate"):
        return change(db,u,action,d)
    if action in ("chat","suggest","models"):
        from assistant import answer
        return answer(db,u,action,d)
    if action in ("article","index","delete","settings"):
        from knowledge import manage
        return manage(db,u,action,d)
    return account(db,u,s,action,d,response)

from tickets import router,change
app.include_router(router)

app.mount("/assets", StaticFiles(directory="dist/assets",check_dir=False))
@app.get("/{path:path}")
def spa(path:str):
    if path.startswith("api/"):
        raise HTTPException(404)
    return FileResponse("dist/index.html")
