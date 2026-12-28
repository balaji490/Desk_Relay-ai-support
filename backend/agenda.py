"""Customer announcements, private reminders and handbook content."""
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import re
from auth import require, field, audit
from db import Notification, now, DEMO, Article, User, Settings
from visibility import users
from training.brief import follows,handbook_answer

IST=timezone(timedelta(hours=5,minutes=30))
BOOK=json.loads((Path(__file__).parent/'training'/'handbook.json').read_text('utf8'))
LABEL='Cedar Lane Labs (fictional)'
KINDS=('Deadline','Project','Holiday','Reminder')
LEADS=(0,15,60,1440,10080)

def stamp(iso):
    return int(datetime.strptime(iso,'%Y-%m-%dT%H:%M').replace(tzinfo=IST).timestamp())

def human(n):
    return datetime.fromtimestamp(n,IST).strftime('%d %b %Y, %I:%M %p IST')

def handbook(db,cfg):
    removed=(cfg.options or {}).get("removedSections",[])
    sections=[dict(id=f"policy-{a.id}",article=a.id,title=a.title,body=a.body)
              for a in db.query(Article).filter_by(is_policy=True).order_by(Article.id.desc())]
    sections.extend({k:r[k] for k in ('id','title','body')} for r in BOOK['sections'] if r["id"] not in removed)
    events=[dict(title=ev['title'],kind=ev['kind'],start=stamp(ev['when']),section=ev['section'])
            for ev in BOOK['events'] if ev["section"] not in removed]
    return dict(name=LABEL,edition=BOOK['edition'],sections=sections,events=events)

# Keep unsupported types of leave distinct from the annual allowance.
SPECIAL_LEAVE=re.compile(r'\b(?:maternity|paternity|parental|bereavement|casual|unpaid|compassionate|marriage|menstrual|study|emergency|adoption|sabbatical)\b',re.I)
LEAVE_BALANCE=re.compile(r'\b(?:my|remaining|left|current)\s+(?:annual |sick |paid )?leave balance\b|\b(?:remaining|left)\b.*\b(?:leave|pto|vacation)\b|\b(?:leaves?|pto|vacation)\b.*\b(?:remaining|left)\b',re.I)
POLICY_LIST=re.compile(
    r"(?:please )?(?:(?:show|list|explain|tell|what are|what is|what|which|give)(?: me)?(?: about)? )?"
    r"(?:(?:the|your|our|all|available|company|employee|staff|sample|cedar lane(?: labs)?) )*"
    r"(?:policies|policy|handbook|rules)(?: available| do (?:you|we) have| (?:in|at|of) (?:our |the |your )?company)?[ ?.]*",re.I)

PLANT_CONTEXT=re.compile(r'\b(?:plants?|trees?|leaf|green|photosynthesis|chlorophyll|autumn|foliage|branches|garden|mint|basil|spinach|tea leaves)\b',re.I)
POLICY_QUALIFIER=re.compile(r'(?:as per|according to|based on|under|per)\s+(?:(?:the|your|our|company|employee|office)\s+)*(?:policies|policy|handbook)[\s,.?!]*',re.I)

def policy_question(q,prior):
    """Resolve policy qualifiers for retrieval only. Keep the original chat text."""
    query=re.sub(r'\bpolices\b','policies',q,flags=re.I)
    if POLICY_QUALIFIER.fullmatch(query):
        if prior and (match_section(prior) or re.search(r'\b(?:leaves?|pto|refund|polic(?:y|ies))\b',prior,re.I)) and not PLANT_CONTEXT.search(prior):
            return prior+" according to company policy"
        return "company policies"
    return query

def is_policy_question(q):
    return bool(re.search(r'\b(?:polic(?:y|ies)|handbook)\b',q,re.I) or match_section(q)
                or (SPECIAL_LEAVE.search(q) and re.search(r'\b(?:leaves?|days? off|time off)\b',q,re.I)))

def match_section(q):
    query=q.casefold().replace('-',' ')
    if SPECIAL_LEAVE.search(query) or PLANT_CONTEXT.search(query):
        return None
    if re.search(r'\b(?:remote|hybrid)\b',query) and not re.search(r'\b(?:work\w*|polic\w*|office|employ\w*|staff|days?|job|schedule)\b',query):
        return None
    if re.search(r'\b(?:sick|medical)\s+(?:leaves?|days?|time off)\b',query):
        return next(s for s in BOOK['sections'] if s['id']=='sick')
    if re.search(r'\bleaves?\b',query) and re.search(r'\b(?:how (?:many|much)|allowance|entitlement|eligible|entitled)\b',query):
        return next(s for s in BOOK['sections'] if s['id']=='leave')
    if re.search(r'\b(?:leave|leaves)\b',query) and not re.search(r'\b(?:paid|annual|sick|medical|unused|policy|policies|balance|days?|entitled|allowed|entitlement|how (?:many|much)|apply|request|carry|vacation|rules?|take|company|employee|types?)\b',query) and query.strip(' ?.') not in ('leave','leaves'):
        return None
    candidates=[(len(term),row) for row in BOOK["sections"] for term in row["terms"]
                if re.search(r'\b'+re.escape(term)+r'(?:s|ly|ity)?\b',query)]
    if not candidates:
        if re.search(r'\b(leave|pto)\b',query) and not re.search(r'leave (me|this|the|a|it)\b',query):
            return BOOK["sections"][0]
        return None
    return max(candidates,key=lambda c:c[0])[1]

def announce(db,u,d):
    require(u.role=="admin")
    title=field(d,"title",120)
    body=field(d,"body",1500,0)
    start=d.get("start")
    kind=d.get("kind")
    clock=now()
    require(kind in ("Deadline","Party","Announcement"),"Choose a notification type.",422)
    require(not any(ord(c)<32 for c in title),"Use a single line for the title.",422)
    require((kind=="Announcement" and start is None) or
            (type(start) is int and clock<start<clock+315576000),"Choose a future time within 10 years.",422)
    targets=[i for i, in users(db).filter_by(role="customer",active=True).with_entities(User.id)]
    require(targets,"There are no active customers.",422)
    require(d.get("confirmed") is True and d.get("count")==len(targets),
            "Check the current customer count before sending.",409)
    schedule=dict(title=title,start=start,lead=0,kind=kind,broadcast=True,details=body) if start else None
    text=title+("\n"+body if body else "")
    db.add_all(Notification(user=i,text=text,created=clock,schedule=schedule) for i in targets)
    audit(db,u,f"Sent {kind} to {len(targets)} customers · {title}")
    return {"sent":len(targets)}

def personal(db,u):
    return db.query(Notification).filter(Notification.user==u.id,Notification.ticket.is_(None),Notification.schedule.isnot(None))

def events(db,u,clock):
    rows=[]
    for n in personal(db,u):
        start=n.schedule["start"]
        # An advance notice and the event itself have separate acknowledgements.
        due=start if start<=clock else n.created
        seen=n.seen and not (start<=clock and n.schedule.get("earlyRead",False))
        rows.append(dict(id=n.id,**n.schedule,alert=n.created,due=due,seen=seen))
    return sorted(rows,key=lambda e:e["start"])

def acknowledge(db,u,d,clock):
    query=personal(db,u).filter(Notification.created<=clock)
    if "id" in d:
        query=query.filter_by(id=d["id"])
    for item in query.with_for_update():
        early=clock<item.schedule["start"]
        if "id" in d and d.get("due")!=(item.created if early else item.schedule["start"]):
            continue
        item.seen=True
        item.schedule={**item.schedule,"earlyRead":early}

def save(db,u,action,d):
    existing=personal(db,u).filter_by(id=d["id"]).first() if d.get("id") is not None else None
    if action=="removeReminder" or "id" in d:
        require(existing and not existing.schedule.get("broadcast"),"Reminder unavailable.",404)
    if action=="removeReminder":
        db.delete(existing)
        return {}
    title=field(d,"title",120)
    start=d.get("start")
    lead=d.get("lead")
    kind=d.get("kind")
    require(kind in KINDS and type(lead) is int and lead in LEADS,"Check type or reminder time.",422)
    require(type(start) is int and now()<start<now()+315576000,"Choose a future time within 10 years.",422)
    require(not any(ord(c)<32 for c in title),"Use a single line for the title.",422)
    require(existing or personal(db,u).filter(Notification.schedule["broadcast"].as_boolean().is_(None)).count()<250,"Remove old reminders first.",422)
    section=d.get('section')
    if section:
        require(u.role!="customer" and section not in (db.get(Settings,1).options or {}).get("removedSections",[])
                and any(s['id']==section for s in BOOK['sections']),"Unknown handbook section.",422)
    item=existing or Notification(user=u.id)
    item.text=f'{kind} · {title} · {human(start)}'
    item.created=max(now(),start-lead*60)
    item.schedule=dict(title=title,start=start,lead=lead,kind=kind,section=section)
    item.seen=False
    db.add(item)
    db.flush()
    return {"id":item.id}

def calendar_reply(db,u,q):
    lower=q.casefold()
    if re.match(r'^(please )?(remind me|set (a )?reminder|add (an? )?(event|reminder))\b',lower):
        match=re.search(r"\b(\d{4}-\d{2}-\d{2}|tomorrow|today)(?:\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?\b",lower)
        suggested={}
        if match:
            try:
                when,h,m,half=match.groups()
                if when in ('today','tomorrow'):
                    when=(datetime.fromtimestamp(now(),IST)+timedelta(days=int(when=='tomorrow'))).date().isoformat()
                hour=int(h or 9)
                if half:
                    if not 1<=hour<=12:
                        raise ValueError()
                    hour=hour%12+12*int(half=='pm')
                start=stamp(f"{when}T{hour:02}:{m or '00'}")
                title=re.sub(r'^(please )?(remind me( to)?|set (a )?reminder( to)?|add (an? )?(event|reminder))\s*','',q[:match.start()],flags=re.I)
                title=re.sub(r'\s+(on|by|for)$','',title.strip(),flags=re.I)
                if start>now():
                    suggested={'title':title[:120],'start':start}
            except (ValueError,OverflowError):
                pass
        msg="Choose a date and time, then save the reminder."
        if suggested:
            msg=f"Does {human(start)} work? Review and save the reminder to turn on alerts."
        return msg,dict(action='schedule',suggestion=suggested)
    if not re.search(r'\b(calendar|upcoming|deadlines?|due dates?|project dates?|reminders?|holidays?|my schedule|what.* due|my projects?)\b',lower):
        return None
    if re.search(r'\b(orchard|cedar|company|policy|sample|office|fictional|expense)\b',lower):
        return None
    clock=now()
    items=[e for e in events(db,u,clock) if e['start']>=clock]
    if 'holiday' in lower:
        items=[e for e in items if e['kind']=='Holiday']
    elif 'deadline' in lower:
        items=[e for e in items if e['kind']=='Deadline']
    elif 'project' in lower:
        items=[e for e in items if e['kind']=='Project']
    for word,delta in [('today',0),('tomorrow',1)]:
        if word in lower:
            day=datetime.fromtimestamp(now(),IST).date()+timedelta(days=delta)
            items=[e for e in items if datetime.fromtimestamp(e['start'],IST).date()==day]
    if 'my ' not in lower and match_section(q) and 'upcoming' not in lower:
        return None
    if items:
        msg="Your next saved dates\n"+'\n'.join('• '+e['title']+' — '+human(e['start']) for e in items[:6])
    else:
        msg="You have no matching upcoming dates in your Relay calendar."
    return msg,dict(action='calendar')

def policy_reply(q,previous_section=None,removed=()):
    explicit=re.search(r'\b(?:cedar lane|orchard|fictional|sample handbook)\b',q,re.I)
    if not (DEMO or explicit or previous_section):
        return None
    if SPECIAL_LEAVE.search(q) or LEAVE_BALANCE.search(q):
        return None
    section=match_section(q)
    if not section and previous_section:
        section=next((s for s in BOOK['sections'] if s['id']==previous_section and follows(q,s['body'])),None)
    if section and section['id'] not in removed:
        answer=handbook_answer(section,q)
        return (answer,dict(kind='policy',section=section["id"],title=section["title"],quote=section["body"],label=LABEL))
    if POLICY_LIST.fullmatch(q):
        titles=[s["title"] for s in BOOK["sections"] if s["id"] not in removed]
        if titles:
            return LABEL+" covers "+", ".join(titles)+".",dict(kind='policy',section='',title="Employee handbook")
    return None
