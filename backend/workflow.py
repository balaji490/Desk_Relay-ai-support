"""Persist the outcome of each customer question and route support requests."""
import re
from sqlalchemy import update
from db import Message,Usage
from auth import require

HUMAN=re.compile(r"\b(?:human(?: agent| support)?[.!? ]*$|(?:talk|speak|connect|transfer|chat|want|need|ask).{0,22}\b(?:human|agent|representative|person)|live agent|support agent|real person|contact support|talk to support|customer care|open (?:a )?(?:new )?ticket|create (?:a )?ticket)\b",re.I)
CHANGE=re.compile(r"\b(?:refund\w*|chargeback|(?:change|edit|update|remove|delete|close|cancel|modify|switch|upgrade|downgrade|deactivate)\b.{0,45}\b(?:account|plan|subscription|billing|payment|email|address|card|name|phone))\b",re.I)
UNCLEAR=re.compile(r"^(?:(?:hi|hey)[ ,]+)?(?:help(?: me)?|(?:i )?(?:need|want) (?:some )?help|(?:it|this|that)(?:'s| is)? (?:broken|not working|wrong|failed)|(?:there is |i have )?(?:a |an )?(?:problem|issue|error)|what|why|how|huh|not working|something went wrong|it doesn.t work|[?.!]+)[ ?.!]*$",re.I)
KNOWLEDGE=re.compile(r"\b(?:polic(?:y|ies)|handbook|shipping|delivery|warranty|returns|return (?:a|an|my|the|policy)|pricing|fees?|account|subscriptions?|invoice|orders?|business hours|benefits|leave|expense|reimbursement|working hours|office hours|work from home|time off|pto|company holidays?|knowledge base|company|our (?:policy|team|office|leave|holidays?|projects?)|your (?:rules|products?|services?|plans?))\b",re.I)

def refund_info(q):
    # Polite requests for the rules still need a sourced answer.
    q=re.sub(r"\b(?:i (?:want|need) to (?:know|understand|read|see)|give me|i (?:want|need)) (?:about )?(?:(?:the|your) )?(?=refund policies\b|refund policy\b|refund rules\b)","",q,flags=re.I)
    return bool(re.search(r"\brefunds?\b",q,re.I) and
        re.search(r"\b(policy|policies|rules?|how long|how many days|time frame|eligibility|eligible|conditions|window|process for)\b",q,re.I) and
        not re.search(r"\b(please refund|give me|issue (?:me )?a refund|i (?:need|want)|request (?:a )?refund|my refund)\b",q,re.I))

def route(q):
    if CHANGE.search(q) and not refund_info(q):
        return "approval"
    if (HUMAN.search(q) or q.strip(" .?!").lower() in ("agent","human","representative")) and not re.search(r"^how (?:can|do) i (?:open|create)",q,re.I):
        return "human"
    if UNCLEAR.fullmatch(q.strip()) or not re.search(r'\w',q):
        return "clarify"
    return "answer"

def record(db,u,stored,reply,source,kind,tokens,ok,cfg,reason=None):
    """An invitation to contact support is only a draft. Submission is explicit."""
    private=bool(source.get("file"))
    if reason in ("human","approval","missing"):
        source.update(action="review" if reason=="approval" else "ticket",
                      question="" if private else stored.body[:6000])
        reply={
            "human":"You can send a ticket to the team. Review the details before submitting.",
            "approval":"A team member needs to approve this request. Review and submit a ticket to ask them. Nothing has changed yet.",
            "missing":"I couldn’t find a verified answer in the published guides. You can ask support or share a document here."
        }[reason]
        if private:
            reply+=" Your file and question stay out of the draft."
        ok=False
    outcome="clarifying" if reason=="clarify" else "pending" if ok else "unanswered"
    source.update(owner=u.id,engine=kind,outcome=outcome)
    bot=Message(body=reply,sources=[source])
    db.add(bot)
    db.flush()
    cost=cfg.price*tokens/1000000 if tokens and cfg.price and kind.startswith(cfg.provider+" ·") else None
    gap="Unanswered" if reason=="missing" and not private else None
    db.add(Usage(user=u.id,question=stored.id,answer=bot.id,outcome=outcome,gap=gap,
                 model=kind,tokens=tokens,answered=ok,cost=cost))
    return dict(body=reply,source=source,id=bot.id,ticket=None,file=source.get("file"))

def feedback(db,u,bot,score):
    # Claim a pending answer once, even across two browser tabs.
    claim=db.execute(update(Usage).where(Usage.answer==bot.id,Usage.user==u.id,Usage.outcome=="pending")
                     .values(outcome="resolved" if score==1 else "unhelpful"))
    row=db.query(Usage).filter_by(answer=bot.id,user=u.id).first()
    if not row:
        return {}  # Older chat messages retain their original rating behavior.
    require(claim.rowcount==1,"This answer has already been handled. Refresh your chat.",409)
    source=dict(bot.sources[0],outcome=row.outcome)
    if score==-1:
        private=bool(source.get("file"))
        source.update(action="ticket",question="" if private else db.get(Message,row.question).body)
        row.gap=None if private else "Unhelpful"
    bot.sources=[source]
    return dict(ticket=None,outcome=row.outcome)
