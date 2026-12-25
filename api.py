from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

@app.get("/api/health")
def health():
    return {"ok": True}

# routes

app.mount("/assets", StaticFiles(directory="dist/assets",check_dir=False))
@app.get("/{path:path}")
def spa(path:str):
    if path.startswith("api/"):
        raise HTTPException(404)
    return FileResponse("dist/index.html")

