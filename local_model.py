"""Run fine-tuned inference out of process, without giving the model server keys."""
import os, subprocess, threading, atexit, json
from pathlib import Path
from fastapi import HTTPException
ROOT=Path(__file__).resolve().parent
PYTHON=ROOT/(".model-env/Scripts/python.exe" if os.name=="nt" else ".model-env/bin/python")
MARKER=ROOT/'training/weights/active.json'
proc=None
lock=threading.Lock()

def ready():
    return os.getenv("RELAY_NO_WEIGHTS")!="1" and PYTHON.is_file() and MARKER.is_file()

def stop():
    global proc
    if proc is not None:
        if proc.poll() is None:
            proc.kill()
        proc.wait()
        proc=None
atexit.register(stop)

def generate(rule,text):
    global proc
    with lock:
        if not ready():
            raise HTTPException(503,"No local language model installed.")
        if proc is None or proc.poll() is not None:
            allowed={'SYSTEMROOT','TEMP','TMP','PATH','USERPROFILE','HOME','LOCALAPPDATA','WINDIR','APPDATA','HF_HOME','HOMEDRIVE','HOMEPATH'}
            env={k:v for k,v in os.environ.items() if k.upper() in allowed}
            proc=subprocess.Popen([str(PYTHON),'-u',str(ROOT/'training/worker.py')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,env=env,cwd=ROOT)
        timer=threading.Timer(150,proc.kill)
        timer.start()
        try:
            messages=[dict(role="system",content=rule),dict(role="user",content=text)]
            proc.stdin.write((json.dumps(messages)+'\n').encode())
            proc.stdin.flush()
            answer,count=json.loads(proc.stdout.readline())
            if not answer.strip():
                raise ValueError()
            return answer.strip(),count
        except (OSError,ValueError,TypeError,IndexError):
            stop()
            raise HTTPException(503,"Local model unavailable.") from None
        finally:
            timer.cancel()
