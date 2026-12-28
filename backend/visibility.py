"""Keep locally seeded identities and their activity out of a live workspace."""
from db import User, Article, DEMO, FIXTURES
from sqlalchemy import and_, not_, or_

SAMPLES = tuple(role + '@relay.test' for role in ('customer','agent','admin'))

def excluded(email):
    return DEMO and not FIXTURES and email in SAMPLES

def users(db):
    rows = db.query(User).filter_by(verified=True)
    return rows.filter(~User.email.in_(SAMPLES)) if excluded(SAMPLES[0]) else rows

def actual_articles():
    if DEMO and not FIXTURES:
        from seed import articles
        return not_(or_(*(and_(Article.title == title, Article.body == body) for title, body in articles)))
    return True

def documents(db):
    return db.query(Article).filter(actual_articles())
def submitted_tickets(db,u):
    """Legacy chat-generated tickets have an ai_usage link. Keep their records intact."""
    from db import Ticket,Usage
    automatic=db.query(Usage.id).filter(Usage.ticket==Ticket.id,Usage.user==u.id).exists()
    return db.query(Ticket).filter(Ticket.customer==u.id,~automatic)
