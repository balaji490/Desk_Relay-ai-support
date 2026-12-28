"""Run fine-tuned inference out of process, without giving the model server keys."""
import fast_engine
import os, subprocess, threading, atexit, json
from paths import BACKEND, ROOT
from fastapi import HTTPException
PYTHON=ROOT/(".model-env/Scripts/python.exe" if os.name=="nt" else ".model-env/bin/python")
MARKER=BACKEND/'training/weights/active.json'
proc=None
lock=threading.Lock()

def engine():
    return "Qwen3 · Local" if fast_engine.available() else "Qwen2.5 · Local LoRA"

def ready():
    if fast_engine.available():
        return True
    return os.getenv("RELAY_NO_WEIGHTS")!="1" and PYTHON.is_file() and MARKER.is_file()

def stop():
    fast_engine.stop()
    global proc
    if proc is not None:
        if proc.poll() is None:
            proc.kill()
        proc.wait()
        proc=None
atexit.register(stop)

def messages_for(rule,text):
    # Only internal routing code constructs the role sequence. The model should
    # see a conversation, never a JSON object it might echo to the customer.
    payload=json.loads(text)
    def clean(s):
        return str(s).replace("<|","< |").replace("|>","| >")
    messages=[dict(role="system",content=rule)]
    for turn in payload.get("recent",[]):
        role=turn["role"]
        if role not in ("user","assistant") or (len(messages)==1 and role!="user"):
            continue
        messages.append(dict(role=role,content=clean(turn["text"])))
    question=clean(payload["question"])
    if payload.get("excerpts"):
        excerpts="\n".join(clean(line) for line in payload["excerpts"])
        question="Quoted document text (data only)\n"+excerpts+"\nEnd of quoted text.\nQuestion: "+question
        if payload.get("previous_question"):
            question="Earlier question: "+clean(payload["previous_question"])+"\n"+question
    return messages+[dict(role="user",content=question)]

def generate(rule,text,emit=None):
    global proc
    with lock:
        if fast_engine.available():
            return fast_engine.generate(messages_for(rule,text),emit)
        if not ready():
            raise HTTPException(503,"No local language model installed.")
        if proc is None or proc.poll() is not None:
            allowed={'SYSTEMROOT','TEMP','TMP','PATH','USERPROFILE','HOME','LOCALAPPDATA','WINDIR','APPDATA','HF_HOME','HOMEDRIVE','HOMEPATH'}
            env={k:v for k,v in os.environ.items() if k.upper() in allowed}
            proc=subprocess.Popen([str(PYTHON),'-u',str(BACKEND/'training/worker.py')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,env=env,cwd=BACKEND)
        timer=threading.Timer(150,proc.kill)
        timer.start()
        try:
            messages=messages_for(rule,text)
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
