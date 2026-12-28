"""Run the local regression matrix without pointing at an existing server or database."""
import json, os, subprocess, sys, time, xml.etree.ElementTree as ET
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from paths import ROOT, FRONTEND, BACKEND

tools=ROOT/'.local'/'qa-tools'/'node_modules'
evidence=ROOT/'docs'/'qa'
evidence.mkdir(exist_ok=True,parents=True)
os.environ.update(DEMO='1',REDIS_URL='',ADMIN_EMAIL='',SMTP_HOST='',GOOGLE_CLIENT_ID='',
                  PYTHON_DOTENV_DISABLED='1',DATABASE_URL='sqlite:///:memory:',PYTHONUTF8='1')
os.environ['NODE_PATH']=os.pathsep.join([str(tools),os.getenv('NODE_PATH','')])
os.environ['PYTHONPATH']=os.pathsep.join([str(ROOT/'.local'/'relay-python'),str(ROOT/'.local'/'qa-python'),os.getenv('PYTHONPATH','')])
for k in ('VAPID_PRIVATE_KEY','RELAY_MAILPIT','OPENAI_API_KEY','ANTHROPIC_API_KEY','GEMINI_API_KEY','SMTP_PASSWORD'):
    os.environ.pop(k,None)
vitest=next((root/'vitest/vitest.mjs' for root in (FRONTEND/'node_modules',tools) if (root/'vitest/vitest.mjs').exists()),None)
cases={
 'inventory':(FRONTEND,['node','tests/inventory.cjs']),
 'build':(FRONTEND,['node','node_modules/vite/bin/vite.js','build','--outDir','../.local/qa-dist']),
 'typescript':(FRONTEND,['node','node_modules/typescript/bin/tsc','--noEmit']),
 'eslint':(FRONTEND,['node','node_modules/eslint/bin/eslint.js','src']),
 'node':(FRONTEND,['node','--experimental-strip-types','tests/unit.mjs']),
 'vitest':(FRONTEND,['node',str(vitest),'run','tests']),
 'pytest':(ROOT,[sys.executable,'-m','pytest','backend/tests','-q','--tb=short','--junitxml=.local/qa-tests.xml']),
 'model':(BACKEND,[sys.executable,'-m','tests.check_model']),
 'benchmark':(BACKEND,[sys.executable,'-c',"from pathlib import Path; import benchmark; benchmark.BENCHMARKS=Path('../docs/qa'); benchmark.run('current')"]),
 'scan':(BACKEND,[sys.executable,'qa_scan.py']),
 **{s:(BACKEND,[sys.executable,'qa_browser.py',s]) for s in ('qa','controls','screenshots','e2e','live-chat','benchmark-ui','portal','metrics','accessibility','push')}
}
def run(name):
    start=time.monotonic()
    cwd,cmd=cases[name]
    print('Starting',name,flush=True)
    try:
        proc=subprocess.run(cmd,cwd=cwd,timeout=480,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,encoding='utf8',errors='replace')
        ok=proc.returncode==0
        if not ok:print(proc.stdout[-1500:],flush=True)
        if name=='pytest':
            rows=[dict(name=t.get('name'),suite=t.get('classname'),seconds=t.get('time'),
                       status='FAIL' if len(t) else 'PASS') for t in ET.parse(ROOT/'.local/qa-tests.xml').iter('testcase')]
            (evidence/'pytest.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
            ok=ok and bool(rows) and all(x['status']=='PASS' for x in rows)
        if name=='benchmark':
            ok=ok and all(r["passed"] for r in json.loads((evidence/'benchmark-current.json').read_text('utf8')))
            ok=ok and all(json.loads((evidence/'benchmark-current-extra.json').read_text('utf8')).values())
    except Exception as exc:
        print(type(exc).__name__,name,flush=True)
        ok=False
    summary={'suite':name,'status':'PASS' if ok else 'FAIL','seconds':round(time.monotonic()-start,2)}
    print(summary,flush=True)
    return summary

if __name__=='__main__':
    if len(sys.argv)>1:
        names=sys.argv[1:]
        if any(n not in cases for n in names):raise SystemExit("Unknown suite")
        result=[run(n) for n in names]
    else:
        result=[run('inventory'),run('build')]
        if result[-1]['status']!='PASS':raise SystemExit('Build failed')
        with ThreadPoolExecutor(2) as pool:
            for item in pool.map(run,['qa','benchmark-ui','screenshots','controls','live-chat','portal','e2e',
                                       'pytest','model','benchmark','vitest','node','typescript','eslint','scan','metrics','accessibility','push']):
                result.append(item)
                (evidence/'suite.json').write_text(json.dumps(result,indent=2),encoding='utf8')
        routes={}
        for row in result:
            record=ROOT/'.local'/('qa-routes-'+row['suite']+'.json')
            if row['status']=='PASS' and record.exists():
                for route in json.loads(record.read_text()):
                    routes.setdefault(route,[]).append(row['suite'])
        (evidence/'browser-routes.json').write_text(json.dumps(routes,sort_keys=True,indent=2),encoding='utf8')
    sys.exit(int(any(r['status']!='PASS' for r in result)))
