from .test_conversation import person, ask
from agenda import stamp, human, BOOK
from db import now

def test_handbook_answers_and_no_fictional_events():
    c=person('policies')
    for s in BOOK["sections"]:
        r=ask(c,s["check"]).json()
        assert r['source']['kind']=='policy',r
        assert r['source']['section']==s['id'],r
        assert r['source']['quote']==s['body'] and 'fictional' in r['source']['label']
        assert r['body'].strip() and len(r['body'])<len(s['body'])
    assert not c.get('/api/state').json()['calendar']
    assert 'no matching' in ask(c,'What are my project dates?').json()['body']
    assert '28 January' in ask(c,'When is Project Orchard due?').json()['body']
    assert '18 paid' in ask(c,'What is the leave policy?').json()['body']

def test_reminders_permissions_and_clock(monkeypatch):
    c=person('planner')
    b=person('otherplanner')
    clock=now()
    data=dict(kind='Deadline',title="Finish report",start=clock+3600,lead=15)
    assert c.post('/api/reminder',json={**data,'start':clock-20}).status_code==422
    i=c.post('/api/reminder',json=data).json()['id']
    assert not c.get('/api/state').json()['notifications']
    assert 'Finish report' in ask(c,'What are my deadlines?').json()['body']
    assert 'Finish report' not in b.get('/api/state').text
    assert b.post('/api/removeReminder',json=dict(id=i)).status_code==404
    assert b.post('/api/reminder',json={**data,'id':i}).status_code==404
    assert c.post('/api/read',json={}).is_success
    monkeypatch.setattr('tickets.now',lambda:clock+2701)
    notification=c.get('/api/state').json()['notifications'][0]
    assert 'Finish report' in notification['text'] and not notification['seen']
    c.post('/api/read',json={}).raise_for_status()
    assert c.get('/api/state').json()['notifications'][0]['seen']
    assert c.post('/api/reminder',json={**data,'id':i,'title':'Edited report'}).is_success
    assert c.get('/api/state').json()['calendar'][0]['title']=='Edited report'
    c.post('/api/removeReminder',json=dict(id=i)).raise_for_status()
    assert not c.get('/api/state').json()['calendar']

def test_dates_are_drafts_until_saved():
    c=person('draftdates')
    reply=ask(c,'Remind me to submit project notes on 2030-03-08 at 4:15 pm').json()
    assert reply['source']['action']=='schedule'
    assert reply['source']['suggestion']==dict(title='submit project notes',start=stamp('2030-03-08T16:15'))
    assert '04:15 PM IST' in human(reply['source']['suggestion']['start'])
    assert not c.get('/api/state').json()['calendar']
