from .test_conversation import ask,person
from db import Session,Ticket,Usage,Article,Settings
from knowledge import index

def test_only_explicit_tickets_and_no_handbook_dashboard():
    c=person('chatonly')
    state=lambda: c.get('/api/state').json()
    assert 'handbook' not in state()
    answer=ask(c,'What is the sick leave policy?',online=True).json()
    assert '8 paid sick days' in answer['body']
    assert answer['source']['section']=='sick'
    assert not c.post('/api/rate',json={'id':answer['id'],'score':-1}).json()['ticket']
    for question in ['What is your maternity leave policy?','I want a human','Refund my order']:
        item=ask(c,question).json()
        assert item['ticket'] is None and item['source']['action'] in ('ticket','review')
    assert state()['tickets']==[]
    uid=c.get('/api/me').json()['user']['id']
    with Session() as db:
        assert db.query(Ticket).filter_by(customer=uid).count()==0
        old=Ticket(customer=uid,subject='Old automatic request')
        db.add(old)
        db.flush()
        db.query(Usage).filter_by(answer=answer['id']).one().ticket=old.id
        db.commit()
    manual=c.post('/api/ticket',json={'subject':'Order help','body':'Refund my order'}).json()['id']
    rows=state()['tickets']
    assert [row['id'] for row in rows]==[manual] and rows[0]['approval']=='Pending'
    assert 'Old automatic request' not in ask(c,'Show my recent tickets').json()['body']

def test_leave_wording_and_policy_context(monkeypatch):
    c=person('leavequestions')
    assert 'leave' in ask(c,'as per the company polices',fresh=True).json()['body']
    for q in ['how many leaves i can take','as per the company polices','how many leaves can I take per year?']:
        answer=ask(c,q).json()
        assert '18 paid days' in answer['body'] and answer['source']['section']=='leave'
        assert answer['ticket'] is None
    assert '8 paid sick days' in ask(c,'how many sick leaves can i take').json()['body']
    assert '8 paid sick days' in ask(c,'according to company policy').json()['body']
    assert 'verified' in ask(c,'how many maternity leaves can I take?').json()['body']
    monkeypatch.setattr('agenda.DEMO',False)
    assert 'verified' in ask(c,'how many leaves i can take',fresh=True).json()['body']

def test_published_policy_beats_demo_and_unknown_leave_stays_unknown():
    c=person('publishedpolicy')
    with Session() as db:
        guide=Article(title='Annual leave policy',body='Staff receive 22 paid days each year.')
        db.add(guide)
        index(db,guide,db.get(Settings,1))
        db.commit()
    result=ask(c,'Please explain the annual leave policy').json()
    assert '22 paid days' in result['body'] and result['source']['kind']=='article'
    for q in ['how many leaves i can take','as per the company polices']:
        answer=ask(c,q).json()
        assert answer['source']['kind']=='article' and '22 paid days' in answer['body']
    assert c.get('/api/state').json()['history'][-2]['body']=='as per the company polices'
    unknown=ask(c,'What about the maternity leave policy?').json()
    assert 'verified' in unknown['body'] and not unknown['ticket']
    assert 'personal balance' in ask(c,'How many annual leave days do I have left?').json()['body']
    assert 'Annual leave policy' in ask(c,'What policies do you have?').json()['body']
    assert ask(c,'Why do leaves look green?').json()['source'].get('kind')!='policy'

def test_refund_policy_question_is_not_a_request_for_money():
    from workflow import route
    assert route('I want to know the refund policy')=='answer'
    assert route('I want a refund under your refund policy')=='approval'
