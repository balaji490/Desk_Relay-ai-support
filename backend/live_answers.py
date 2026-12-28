"""Read current workspace records directly, scoped to the customer."""
import re,json,urllib.request,urllib.parse
from datetime import datetime
from db import Ticket,Message,now
from agenda import IST
from visibility import submitted_tickets

def clock():
    return datetime.fromtimestamp(now(),IST)

def lookup(db,u,q,last):
    lower=q.lower()
    if re.search(r"\b(?:what(?:'s| is)? (?:the |today.s |current )?(?:date|time|day)|time now|today.s date|date today|current (?:date|time)|what day is it)\b",lower) and not re.search(r"\b(?:meeting|ticket|start|deadline|event|last|delivery|appointment|open|close|work|project|of|until|tomorrow|yesterday|was|since|before|after)\b",lower):
        place=re.search(r"\b(?:in|for|at)\s+(.+)",lower)
        if place and place[1].strip(" .?!") not in ("india","ist","india now","delhi","mumbai","hyderabad","bangalore","bengaluru","chennai","kolkata"):
            return "The workspace clock uses India time. I can’t verify that location’s time.",{"kind":"unavailable"},"Clock"
        stamp=clock()
        return f"{stamp:%A, %d %B %Y · %I:%M %p} IST (India).",{"kind":"clock"},"Clock"
    match=re.search(r"(?:ticket|case|request)\s*(?:no\.?|number|id)?\s*#?\s*(\d+)|#(\d+)",lower)
    if not match and not re.search(r"\b(?:my|open|closed|pending|resolved|latest|recent|many|all|status of)\b.*\btickets?\b|\bticket (?:status|count)\b",lower):
        if not last.get("caseId") or not re.fullmatch(r"(?:and |what(?:'s| is| about) |is it |any |check |show |its |the |it |now |still |latest )*(?:status|assigned|latest|reply|updates?|priority|pending|open|resolved|now|again)(?: now)?[ ?.！!]*",lower):
            return None
    query=submitted_tickets(db,u)
    ident=int((match[1] or match[2])[:15]) if match else last.get("caseId") if 'ticket' not in lower else None
    src={"kind":"tickets","action":"reply","checked":now()}
    if ident is not None:
        ticket=query.filter_by(id=ident).first()
        if not ticket:
            return f"I can’t find ticket #{ident} in your account.",src,"My tickets"
        src.update(caseId=ident)
        latest=db.query(Message).filter(Message.ticket==ident,Message.internal.is_(False),Message.author!=u.id).order_by(Message.id.desc()).first()
        body=f"#{ident} · {ticket.subject} is {ticket.status.lower()} · {ticket.priority.lower()} priority."
        if latest and re.search(r"reply|said|response|latest|update",lower):
            body+="\nLatest reply · "+latest.body[:450]
        return body,src,"My tickets"
    status=next((v for v in ("Open","Resolved","Pending","Closed") if v.casefold() in lower),None)
    if status:
        query=query.filter_by(status="Resolved" if status=="Closed" else status)
    count=query.count()
    title=f"You have {count} "+(status.lower()+" " if status else "")+("ticket" if count==1 else "tickets")+"."
    rows=query.order_by(Ticket.updated.desc(),Ticket.id.desc()).limit(5).all()
    return title+''.join(f"\n#{t.id} · {t.subject} · {t.status}" for t in rows),src,"My tickets"

def get_json(base,**params):
    url=base+'?'+urllib.parse.urlencode(params)
    req=urllib.request.Request(url,headers={'User-Agent':'RelayLocal/1.0 (desktop support assistant)'})
    with urllib.request.urlopen(req,timeout=7) as r:
        return json.loads(r.read(1000000))

def external(q):
    source={"kind":"web","checked":now()}
    city=re.search(r"(?:weather|temperature)(?: right now| today)? (?:in|for|at) ([\w .,'-]{1,75})",q,re.I)
    if re.search(r"\b(?:news|live score|stock price|current price|forecast|tomorrow|yesterday|current president|current prime minister)\b",q,re.I):
        return "Public lookup covers current weather and Wikipedia topics. I can’t verify that live update.",source,"No live feed"
    if not city and re.search(r"\b(weather|temperature)\b",q,re.I):
        return "Which city? Ask for weather in a city with Public lookup on.",source,"Weather"
    try:
        if city:
            name=re.sub(r"\s+(today|now|right now|currently)$","",city[1].strip(" ."),flags=re.I)
            place=get_json('https://geocoding-api.open-meteo.com/v1/search',name=name,count=1)['results'][0]
            current=get_json('https://api.open-meteo.com/v1/forecast',latitude=place['latitude'],longitude=place['longitude'],
                             current='temperature_2m,relative_humidity_2m',timezone='auto')['current']
            source.update(checked=now(),url='https://open-meteo.com/',title="Open-Meteo")
            return (f"{place['name']}, {place['country']} · {current['temperature_2m']} °C and {current['relative_humidity_2m']}% humidity. "
                    f"Weather estimate for {current['time'].replace('T',' ')} local time."),source,"Weather"
        topic=re.sub(r"^(?:who is|what is|what are|tell me about|look up|explain)\s+","",q.strip(" ?"),flags=re.I)
        doc=get_json('https://en.wikipedia.org/w/api.php',action='query',generator='search',gsrsearch=topic,
                     gsrlimit=1,prop='extracts|info',exintro=1,explaintext=1,exsentences=2,format='json',formatversion=2)['query']['pages'][0]
        if not doc.get('extract'):
            raise ValueError()
        source.update(checked=now(),url='https://en.wikipedia.org/?curid='+str(int(doc['pageid'])),title=doc['title'])
        return doc['extract'][:660],source,"Wikipedia · CC BY-SA"
    except (OSError,ValueError,KeyError,IndexError,TypeError):
        return "I couldn’t retrieve a current source. Check the connection or try a more specific location or topic.",source,"Lookup unavailable"
