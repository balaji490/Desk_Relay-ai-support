import os,time
from dotenv import load_dotenv
from sqlalchemy import create_engine,Column,Integer,String,Float,Boolean,LargeBinary,ForeignKey,JSON,UniqueConstraint
from sqlalchemy.orm import DeclarativeBase,sessionmaker

load_dotenv()
env=os.getenv
DEMO=env('DEMO')=='1'
FIXTURES=DEMO and env('RELAY_FIXTURES')=='1'
ORIGIN=env('ORIGIN','http://127.0.0.1:8000').rstrip('/')
URL=env("DATABASE_URL","sqlite:///relay.db")
engine=create_engine(URL,pool_pre_ping=True)
Session=sessionmaker(engine,expire_on_commit=False)

def connection():
    with Session() as db:
        yield db

def now():
    return int(time.time())

class Base(DeclarativeBase):
    pass

def key():
    return Column(Integer,primary_key=True)

def ref(name,**kwargs):
    return Column(Integer,ForeignKey(name+'.id'),index=True,**kwargs)

class User(Base):
    __tablename__='users'
    id=key()
    name=Column(String,nullable=False)
    email=Column(String,unique=True,nullable=False)
    password=Column(String)
    verified=Column(Boolean,default=False)
    role=Column(String,default='customer')

class Login(Base):
    __tablename__='sessions'
    id=Column(String,primary_key=True)
    user=ref('users')
    expires=Column(Integer)
    csrf=Column(String)

class Token(Base):
    __tablename__='tokens'
    id=Column(String,primary_key=True)
    email=Column(String)
    purpose=Column(String)
    role=Column(String)
    expires=Column(Integer)

class Ticket(Base):
    __tablename__='tickets'
    id=key()
    customer=ref('users')
    agent=ref('users')
    subject=Column(String)
    status=Column(String,default='Open')
    priority=Column(String,default='Normal')
    approval=Column(String,default='')
    created=Column(Integer,default=now)
    updated=Column(Integer,default=now)
    first_reply=Column(Integer)

class Message(Base):
    __tablename__='messages'
    id=key()
    ticket=ref('tickets')
    author=ref('users')
    body=Column(String)
    internal=Column(Boolean,default=False)
    created=Column(Integer,default=now)
    sources=Column(JSON,default=list)

class Attachment(Base):
    __tablename__='attachments'
    id=key()
    message=ref('messages')
    name=Column(String)
    data=Column(LargeBinary)

class Article(Base):
    __tablename__='articles'
    id=key()
    title=Column(String)
    body=Column(String)
    updated=Column(Integer,default=now)

class Chunk(Base):
    __tablename__='chunks'
    id=key()
    article=ref('articles')
    text=Column(String)
    if engine.dialect.name=='postgresql':
        from pgvector.sqlalchemy import Vector
        embedding=Column(Vector())
    else:
        embedding=Column(JSON)

class Rating(Base):
    __tablename__='ratings'
    id=key()
    user=ref('users')
    message=ref('messages')
    score=Column(Integer)
    __table_args__=(UniqueConstraint("user","message"),)

class Notification(Base):
    __tablename__='notifications'
    id=key()
    user=ref('users')
    ticket=ref('tickets')
    text=Column(String)
    seen=Column(Boolean,default=False)
    created=Column(Integer,default=now)

class Audit(Base):
    __tablename__='audit_logs'
    id=key()
    actor=ref('users')
    action=Column(String)
    created=Column(Integer,default=now)

class Settings(Base):
    __tablename__='ai_settings'
    id=key()
    provider=Column(String,default='Mock')
    model=Column(String,default='Extractive demo')
    embed=Column(String,default='Mock')
    embedding=Column(String,default='Local keywords')
    price=Column(Float,default=0)

class Usage(Base):
    __tablename__='ai_usage'
    id=key()
    user=ref('users')
    ticket=ref('tickets')
    model=Column(String)
    tokens=Column(Integer)
    cost=Column(Float)
    answered=Column(Boolean)
    created=Column(Integer,default=now)
