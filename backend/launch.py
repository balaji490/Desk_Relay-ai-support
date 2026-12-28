"""Relay's loopback launcher. The Windows demo opens a dedicated browser app."""
import asyncio
import errno
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import webbrowser

from paths import ROOT, DIST, ENV_FILE, MIGRATIONS
HOST = "127.0.0.1"
PORT = 8417


def bind_listener(demo, port=PORT):
    """Reserve the actual server socket before choosing the browser URL."""
    listener = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        try:
            listener.bind((HOST, port))
        except OSError as error:
            if not demo or error.errno not in (errno.EADDRINUSE, 10048):
                raise
            listener.bind((HOST, 0))
        return listener
    except BaseException:
        listener.close()
        raise


def prepare():
    os.chdir(ROOT)
    if not (DIST / "index.html").is_file():
        raise SystemExit("Relay's frontend is missing. Run npm --prefix frontend run build first.")
    os.environ.pop("SSLKEYLOGFILE", None)
    if not ENV_FILE.exists():
        shutil.copyfile(ROOT / ".env.example", ENV_FILE)
    from dotenv import load_dotenv
    load_dotenv(ENV_FILE)
    demo = os.getenv("DEMO") == "1"
    if demo:
        os.environ.setdefault("RELAY_DIRECT_SIGNIN","1")
    if not os.getenv("ARGON_PYTHON"):
        try:
            from cryptography.hazmat.primitives.kdf.argon2 import Argon2id  # noqa: F401
        except ImportError:
            selection = Path.home() / ".cache/codex-runtimes/codex-primary-runtime/selected-framework"
            if demo and selection.is_file():
                runtime = Path(selection.read_text(encoding="utf-8-sig").strip()) / "dependencies/python/python.exe"
                if runtime.is_file():
                    os.environ["ARGON_PYTHON"] = str(runtime)
            if not os.getenv("ARGON_PYTHON"):
                raise SystemExit("Install cryptography from backend/requirements.txt in .venv.")
    return demo


def open_window(url):
    """Open a visible browser window from the interactive Windows launcher."""
    if sys.platform == "win32":
        for name in ("Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe"):
            for key in ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"):
                root = os.getenv(key)
                if not root:
                    continue
                browser = Path(root) / name
                if browser.is_file():
                    try:
                        subprocess.Popen([str(browser), "--new-window", url])
                        return
                    except OSError:
                        continue
    if not webbrowser.open_new(url):
        print("Open this address in your desktop browser:", url, flush=True)


async def serve(listener, demo):
    import uvicorn
    from alembic import command
    from alembic.config import Config
    port = listener.getsockname()[1]
    url = f"http://{HOST}:{port}"
    if demo:
        os.environ["ORIGIN"] = url
    command.upgrade(Config(str(MIGRATIONS)), "head")
    from api import app

    opening = demo and ("--open" in sys.argv or os.getenv("OPEN_RELAY") == "1")
    if opening:
        @app.middleware("http")
        async def confirm_ready(request, call_next):
            response = await call_next(request)
            if request.url.path == "/api/me" and response.status_code == 200:
                print("Relay interface connected.", flush=True)
            return response

    config = uvicorn.Config(app, host=HOST, port=port, access_log=False)
    server = uvicorn.Server(config)
    task = asyncio.create_task(server.serve(sockets=[listener]))
    while not server.started and not task.done():
        await asyncio.sleep(.1)
    if server.started:
        print("Relay is listening at", url, flush=True)
        if opening:
            open_window(url)
    await task


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--open", action="store_true")
    parser.add_argument("--port", type=int, help="Use this exact loopback port for the local demo")
    args = parser.parse_args()
    demo = prepare()
    if args.port is not None and (not demo or not 1 <= args.port <= 65535):
        parser.error("--port requires DEMO=1 and a port between 1 and 65535")
    with bind_listener(demo and args.port is None, args.port or PORT) as listener:
        try:
            if sys.platform == "win32":
                asyncio.run(serve(listener, demo), loop_factory=asyncio.SelectorEventLoop)
            else:
                asyncio.run(serve(listener, demo))
        except KeyboardInterrupt:
            pass
