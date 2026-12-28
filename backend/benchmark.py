"""Replay synthetic customer conversations on a temporary database, with the actual local model."""
import os,sys,tempfile,time,datetime as dt,json,re,base64,statistics
from paths import BENCHMARKS
from contextlib import ExitStack

def run(label):
    BENCHMARKS.mkdir(parents=True,exist_ok=True)
    with ExitStack() as resources:
        folder=resources.enter_context(tempfile.TemporaryDirectory())
        os.environ.update(DEMO="1",RELAY_FIXTURES="0",DATABASE_URL="sqlite:///"+folder+"/bench.db",
            ADMIN_EMAIL="",REDIS_URL="",ORIGIN="http://127.0.0.1:8197",RELAY_NO_WEIGHTS="0",GOOGLE_CLIENT_ID="")
        from db import engine,Session,User,Settings,Ticket,Article,now,Message
        from auth import initialize
        from knowledge import index
        from agenda import save,human,IST
        from assistant import answer
        import local_model
        resources.callback(engine.dispose)
        resources.callback(local_model.stop)
        initialize()
        db=resources.enter_context(Session())
        cfg=db.get(Settings,1)
        def person(n):
            u=User(name=n,email=n+"@example.org",verified=True,role="customer")
            db.add(u)
            db.flush()
            return u
        other=person("other")
        db.add(Ticket(customer=other.id,subject="Other account secret"))
        for title,text in [
            ("Device returns","Unopened devices can be returned within 21 days. Bring the original receipt to the store. Opened devices are eligible for repairs only."),
            ("Express shipping","Express delivery takes 2 working days. Orders placed after 4 pm ship the following morning."),
            ("Remote work","Employees can work from home on Fridays. The manager must approve requests by Wednesday.")]:
            a=Article(title=title,body=text)
            db.add(a)
            index(db,a,cfg)
        db.commit()
        rows=[]
        def ask(group,q,pattern="",exclude="",source=None,**kwargs):
            t=time.monotonic()
            r=answer(db,u,'chat',dict(body=q,mode='auto',**kwargs))
            db.commit()
            elapsed=round(time.monotonic()-t,3)
            body=r['body']
            src=r['source']
            ok=bool(re.search(pattern,body,re.I) and (not exclude or not re.search(exclude,body,re.I)) and
                (source is None or source in (src.get("kind"),src.get("outcome"),src.get("action"))) and
                not r.get("ticket"))
            row=dict(group=group,prompt=q,answer=body,engine=src['engine'],seconds=elapsed,passed=ok)
            print(group,elapsed,ok,ascii(body[:160]),flush=True)
            rows.append(row)
            return r
        u=person('general')
        ask('General','What is the capital of Japan?',r'\bTokyo\b')
        ask('General','And the capital of Italy?',r'\bRome\b',r'Tokyo')
        ask('General','Explain why ice floats in water in one sentence.',r'less dense|lower density|density is lower|lighter than',r'more dense|denser than')
        ask('General','What is 17 * 36?',r'\b612\b')
        ask('General','How do Python lists and tuples differ?',r'immutab|cannot be (?:changed|modified)|can.t be (?:changed|modified)',r'unordered|cannot be indexed')
        u=person('live')
        start=now()+7200
        save(db,u,"reminder",dict(kind="Deadline",title="Send blueprints",start=start,lead=0))
        ticket=Ticket(customer=u.id,subject="Keyboard exchange",status="Pending",priority="High")
        db.add(ticket)
        db.commit()
        ask('Live',"What is today's date in India?",dt.datetime.now(IST).strftime(r'%d %b[a-z]* %Y'))
        ask('Live','What are my upcoming deadlines?',r'Send blueprints',source='calendar')
        ask('Live','What is the status of ticket #'+str(ticket.id)+'?',r'Pending',r'Other account')
        ticket.status="Resolved"
        db.commit()
        ask('Live','What is the status of ticket #'+str(ticket.id)+'?',r'Resolved',r'Pending|Other account')
        ask('Live','How many open tickets do I have?',r'\b0\b|no open',r'Other account')
        u=person('file')
        txt='Project Atlas\nThe venue is Maple Hall. Registration starts at 08:45. The event budget is INR 7300. Please contact atlas@example.org for changes.'
        f=ask('Document','Where is the venue?',r'Maple Hall',source='file',filename='brief.txt',data=base64.b64encode(txt.encode()).decode())['file']
        ask('Document','What time does registration start?',r'08:45',source='file',file=f)
        ask('Document','What is the budget?',r'7300',source='file',file=f)
        ask('Document','What is the email?',r'atlas@example.org',source='file',file=f)
        ask('Document','Who is the keynote speaker?',r'couldn.t find|not (?:given|listed|mentioned)|doesn.t (?:say|mention)|not in|no mention',source='file',file=f)
        u=person('support')
        ask('Support','How long does express shipping take?',r'2 working days',source='article')
        ask('Support','What if I order after 4 pm?',r'following morning',source='article')
        ask('Support','Can I return unopened devices?',r'21 days',source='article')
        ask('Support','And if I already opened it?',r'repairs only',r'21 days',source='article')
        ask('Support','What is your maternity leave policy?',r'verified',source='ticket')
        ask('Support','Please refund my order',r'approve',source='review')
        ask('Support','I want a human',r'submit',source='ticket')
        ask('Support','It is not working',source='clarifying')
        ask('Support','Which day can I work from home?',r'Friday',source='article')
        # Additional checks only on the new version, outside the paired score.
        if label in ("after","current"):
            from workflow import feedback
            checks={}
            u=person("checks")
            def send(q,**opts):
                reply=answer(db,u,"chat",dict(body=q,**opts))
                db.commit()
                return reply
            r=send("Show ticket #1")
            checks["Other customer’s ticket stays private"]="can’t find" in r["body"] and "Other account" not in r["body"]
            r=send("What is the latest news?",online=True)
            checks["Unsupported live feed is disclosed"]=not r["ticket"] and not r["source"].get("url") and "can’t verify" in r["body"]
            a=Article(title="Refund policy",body="Refunds take 7 business days after approval.")
            db.add(a)
            index(db,a,cfg)
            db.commit()
            r=send("What is the refund policy?")
            checks["Refund policy uses the article"]="7 business days" in r["body"] and not r["ticket"]
            r=send("Please refund my purchase")
            checks["Refund action offers review before submission"]=r["source"].get("action")=="review" and not r.get("ticket")
            r=send("How long does express shipping take?")
            result=feedback(db,u,db.get(Message,r["id"]),-1)
            db.commit()
            checks["Unhelpful answer stays in chat"]=result["outcome"]=="unhelpful" and not result.get("ticket")
            a.body="Refunds take 4 days after approval."
            index(db,a,cfg)
            db.commit()
            r=send("What is the refund policy?")
            checks["Published edits apply to the next question"]="4 days" in r["body"] and "7 business" not in r["body"]
            r=send("What is the venue?",filename="private.txt",data=base64.b64encode(txt.encode()).decode(),online=True)
            checks["Selected file takes priority over lookup"]=r["source"].get("kind")=="file" and "Maple Hall" in r["body"]
            r=send("I want a human about Atlas",file=r["file"])
            checks["File handoff excludes private content"]=not r["source"].get("question") and not r["ticket"] and not db.query(Ticket).filter_by(customer=u.id).count()
            print(ascii(checks))
            (BENCHMARKS/"benchmark-current-extra.json").write_text(json.dumps(checks,indent=2,ensure_ascii=False),encoding="utf8")
        for group in sorted({x['group'] for x in rows}):
            subset=[r for r in rows if r['group']==group]
            print(group,sum(x['passed'] for x in subset),len(subset),statistics.median(x['seconds'] for x in subset))
        (BENCHMARKS/('benchmark-'+label+'.json')).write_text(json.dumps(rows,indent=2,ensure_ascii=False),encoding='utf8')
if __name__=='__main__':
    run(sys.argv[1] if len(sys.argv)>1 else "current")
