"""Download pinned Windows CPU engine and model into Relay only."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import time
import hashlib,urllib.request,zipfile,sys
from paths import ROOT as PROJECT_ROOT
ROOT=PROJECT_ROOT/'.runtime'
MODEL='Qwen3-1.7B-Q8_0.gguf'
def download_range(url,part):
    size=1834426016
    block=8*1024*1024
    with part.open('wb') as f:
        f.truncate(size)
    def copy(start):
        end=min(start+block,size)-1
        for attempt in range(5):
            try:
                req=urllib.request.Request(url,headers={'Range':f'bytes={start}-{end}'})
                with urllib.request.urlopen(req,timeout=60) as src:
                    if src.headers.get('Content-Range')!=f'bytes {start}-{end}/{size}':
                        raise ValueError('Partial download unavailable')
                    data=src.read()
                if len(data)!=end-start+1:
                    raise ValueError('Incomplete block')
                with part.open('r+b') as out:
                    out.seek(start)
                    out.write(data)
                return
            except (OSError,ValueError):
                if attempt==4:
                    raise
                time.sleep(1+attempt)
    with ThreadPoolExecutor(max_workers=5) as pool:
        for i,_ in enumerate(pool.map(copy,range(0,size,block))):
            if i%20==0:
                print(i*block//1048576,'MiB downloaded',flush=True)

def fetch(name,url,digest):
    dest=ROOT/name
    if dest.exists() and checksum(dest)==digest:
        return dest
    part=dest.with_suffix('.part')
    print('Downloading',name,flush=True)
    if name==MODEL:
        part=dest.with_suffix('.ranges')
        download_range(url,part)
    else:
        with urllib.request.urlopen(url,timeout=90) as src,part.open('wb') as out:
            while block:=src.read(1024*1024):
                out.write(block)
    if checksum(part)!=digest:
        raise ValueError(f'Incomplete or unexpected download ({part.stat().st_size} bytes)')
    part.replace(dest)
    return dest
def checksum(path):
    with path.open('rb') as src:
        return hashlib.file_digest(src,'sha256').hexdigest()
if __name__=='__main__':
    ROOT.mkdir(exist_ok=True)
    if 'engine' in sys.argv:
        archive=fetch('llama.zip','https://github.com/ggml-org/llama.cpp/releases/download/b13710/llama-b13710-bin-win-cpu-x64.zip','bcb60afc6f5d6ef4bb534fc150429d91862a2d1596aa6a7994a03464664593b8')
        with zipfile.ZipFile(archive) as z:
            for item in z.namelist():
                if item.endswith(('.dll','llama-server.exe')):
                    (ROOT/Path(item).name).write_bytes(z.read(item))
    if 'model' in sys.argv:
        fetch(MODEL,'https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/90862c4b9d2787eaed51d12237eafdfe7c5f6077/'+MODEL,'061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a')
    print('Verified download complete.')
