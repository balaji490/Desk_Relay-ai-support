"""Bounded, read-only test against Relay's localhost demo. No external URL support."""
import asyncio,httpx,time,json,statistics
from paths import ROOT,ENV_FILE
from dotenv import dotenv_values
from compose_smoke import token

URL="http://localhost:18417"
async def run():
    clients=100
    rounds=30
    async with httpx.AsyncClient(base_url=URL,trust_env=False,timeout=45,
            headers={"origin":URL,"x-relay":"1"},limits=httpx.Limits(max_connections=clients)) as c:
        me=(await c.get("/api/me")).raise_for_status().json()
        assert me['demo'] and me['local'] and me['version']==5
        password=dotenv_values(ENV_FILE)['RELAY_DEMO_PASSWORD']
        login=(await c.post("/api/login",json={"email":"customer@relay.test","password":password})).raise_for_status().json()
        assert login['mailpit'] and 'user' not in login
        login=(await c.post("/api/loginCode",json={"challenge":login["challenge"],
            "code":token("customer@relay.test","sign-in code")})).raise_for_status().json()
        assert login["user"]["email"]=="customer@relay.test"
        latencies={path:[] for path in ('/api/health','/api/me','/api/state')}
        errors=[]
        async def reader(i):
            for n in range(rounds):
                path=list(latencies)[(i+n)%3]
                then=time.monotonic()
                try:
                    r=await c.get(path)
                    r.raise_for_status()
                    data=r.json()
                    assert data.get("ok") or data.get("user") or "tickets" in data
                    latencies[path].append((time.monotonic()-then)*1000)
                except Exception as e:
                    errors.append(type(e).__name__)
        begin=time.monotonic()
        await asyncio.gather(*(reader(i) for i in range(clients)))
        elapsed=time.monotonic()-begin
        (await c.post('/api/logout',headers={'x-csrf':login['csrf']},json={})).raise_for_status()
        stats=dict(concurrentClients=clients,requests=clients*rounds,seconds=round(elapsed,2),
            errors=len(errors),errorKinds=sorted(set(errors)),requestsPerSecond=round(clients*rounds/elapsed,1),
            milliseconds={path:dict(success=len(times),p50=round(statistics.median(times),1),
            p95=round(sorted(times)[int(.95*len(times))],1),maximum=round(max(times),1)) for path,times in latencies.items() if times})
        print(stats)
        (ROOT/'docs/qa/load.json').write_text(json.dumps(stats,indent=2))
        assert not errors
if __name__=='__main__':asyncio.run(run())
