"""Local pattern checks. Emit counts only, never matched credentials or lines."""
from pathlib import Path
import json,subprocess,re
from paths import ROOT

def git(*args):
    return subprocess.check_output(['git',*args],cwd=ROOT)
pattern=re.compile(rb"""(?:\b(?:sk-(?:proj-|ant-)?[a-zA-Z0-9_-]{24,}|AIza[\w-]{30,}|AQ\.[\w-]{36,}|gh[pousr]_[a-zA-Z0-9]{30,}|AKIA[A-Z0-9]{16})|-----BEGIN (?:RSA |OPENSSH )?PRIVATE KEY-----|(?:API_KEY|SMTP_PASSWORD|ADMIN_PASSWORD|CLIENT_SECRET)\s*=\s*['"]?[\w./+-]{18,})""")
data={}
def scan(scope,raw):
    result=data.setdefault(scope,dict(files=0,matches=0))
    result['files']+=1
    result['matches']+=len(pattern.findall(raw))
for folder in ['frontend/src','frontend/integrations','frontend/offline','frontend/public','.local/qa-dist']:
    for file in (ROOT/folder).rglob('*'):
        if file.is_file() and file.suffix in {'.js','.jsx','.tsx','.ts','.html','.css','.json','.map','.svg'}:
            scan('frontend and QA build',file.read_bytes())
scan('frontend and QA build',(ROOT/'frontend/index.html').read_bytes())
for folder in [ROOT,ROOT/'.local',ROOT/'backend',ROOT/'frontend']:
    for path in folder.glob('*.log'):
        if path.is_file():scan('local logs',path.read_bytes())
for path in (ROOT/'.local').glob('**/*.log'):
    if path.parent!=ROOT/'.local' and 'node_modules' not in path.parts:scan('local logs',path.read_bytes())
git_blobs={}
for line in git('rev-list','--objects','--all').splitlines():
    oid,_,path=line.partition(b' ')
    if path:git_blobs[oid]=path
proc=subprocess.Popen(['git','cat-file','--batch'],cwd=ROOT,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
for oid in git_blobs:
    proc.stdin.write(oid+b'\n')
    proc.stdin.flush()
    _,kind,size=proc.stdout.readline().split()
    raw=proc.stdout.read(int(size))
    proc.stdout.read(1)
    if kind==b'blob':scan("Git blobs",raw)
proc.stdin.close()
assert proc.wait()==0
scan('Git commit messages',git('log','--all','--format=%B'))
scan('Git index changes',git('diff','--cached'))
data['tracked private env files']=len(git('ls-files','--','.env','*.env').splitlines())
data["commits"]=int(git("rev-list","--count","--all"))
data['env ignored']=subprocess.run(['git','check-ignore','-q','.env'],cwd=ROOT).returncode==0
report=json.dumps(data,indent=2)
print(report)
(ROOT/'docs'/'qa'/'scan.json').write_text(report,encoding='utf8')
