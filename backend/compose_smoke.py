"""Run only against the localhost demo and its private Mailpit capture inbox."""
import json,time,secrets,re
import httpx
from paths import ROOT,ENV_FILE
from dotenv import dotenv_values

base="http://localhost:18417"
mail="http://localhost:8025/api/v1"
def client():
    return httpx.Client(base_url=base,headers={"origin":base,"x-relay":"1"},trust_env=False,timeout=20)
def post(c,path,**data):
    result=c.post('/api/'+path,json=data)
    assert result.status_code==200,(path,result.status_code)
    data=result.json()
    assert 'link' not in data
    if data.get('csrf'):c.headers['x-csrf']=data['csrf']
    return data
def token(email,kind):
    with httpx.Client(trust_env=False) as c:
        for _ in range(20):
            for m in c.get(mail+'/messages').raise_for_status().json()['messages']:
                if m['To'][0]['Address']==email and kind in m['Subject'].lower():
                    text=c.get(mail+'/message/'+m['ID']).raise_for_status().json()['Text']
                    pattern=r'code is (\d{6})' if kind=='sign-in code' else re.escape(base+'/'+kind+'#')+r'([\w-]+)'
                    match=re.search(pattern,text)
                    if match:return match.group(1)
            time.sleep(.3)
    raise RuntimeError('Mailpit did not receive '+kind)
def confirm(c,result,email):
    assert result['mailpit'] and 'user' not in result and 'csrf' not in result
    assert c.get('/api/state').status_code==401
    return post(c,'loginCode',challenge=result['challenge'],code=token(email,'sign-in code'))

def run(verify_email=False,direct=False):
    codes=not (verify_email or direct)
    with client() as c:
        def login(address,secret):
            result=post(c,'login',email=address,password=secret)
            return confirm(c,result,address) if codes else result
        me=c.get('/api/me').raise_for_status().json()
        assert me['demo'] and me['local'] and not me.get('google')
        assert 'push' in c.get('/relay-worker.js').raise_for_status().text
        config=dotenv_values(ENV_FILE)
        password=config['RELAY_DEMO_PASSWORD']
        admin_password=config.get('RELAY_DEMO_ADMIN_PASSWORD') or password
        for role in ('customer','agent','admin'):
            assert login(role+'@relay.test',admin_password if role=='admin' else password)['user']['role']==role
            assert not next(iter(c.cookies.jar)).secure
            assert c.get('/api/state').raise_for_status().json()['tickets']
            post(c,'logout')
        email='qa-'+secrets.token_hex(5)+'@example.test'
        secret=secrets.token_urlsafe(20)
        result=post(c,'signup',email=email,name='Mailpit QA',password=secret)
        if verify_email:
            post(c,'verify',token=token(email,'verify'))
        elif codes:
            assert confirm(c,result,email)['user']['email']==email
        else:
            assert result['user']['email']==email
        post(c,'logout')
        assert login(email,secret)['user']['email']==email
        post(c,'logout')
        if direct:
            with httpx.Client(trust_env=False) as inbox:
                messages=inbox.get(mail+'/messages').raise_for_status().json()['messages']
                assert not any(t['Address']==email for m in messages for t in m['To'])
        post(c,'forgot',email=email)
        post(c,'reset',token=token(email,'reset'),password=secrets.token_urlsafe(20))
        post(c,'logout')
        login('admin@relay.test',admin_password)
        agent='invite-'+secrets.token_hex(5)+'@example.test'
        post(c,'inviteStaff',email=agent,role='agent')
        post(c,'logout')
        assert post(c,'invite',token=token(agent,'invite'),name='Mailpit staff',password=secrets.token_urlsafe(20))['user']['role']=='agent'
        post(c,'logout')
    kinds=(['verify'] if verify_email else ['sign-in code'] if codes else [])+['reset','invite']
    print("PASS: 3 role logins, signup, password login, HTTP cookies, worker, Mailpit",kinds)
    (ROOT/'docs/qa/compose.json').write_text(json.dumps(dict(roles=3,directSignup=direct,localCookie=True,worker=True,mailpit=kinds)))
if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser()
    modes=parser.add_mutually_exclusive_group()
    modes.add_argument('--verify-email',action='store_true')
    modes.add_argument('--direct',action='store_true')
    run(**vars(parser.parse_args()))
