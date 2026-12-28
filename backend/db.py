import os,time
from dotenv import load_dotenv
from sqlalchemy import create_engine,Column,Integer,String,Float,Boolean,LargeBinary,ForeignKey,JSON,UniqueConstraint
from sqlalchemy.orm import DeclarativeBase,sessionmaker
from paths import ROOT, ENV_FILE

load_dotenv(ENV_FILE)
env=os.getenv
DEMO=env('DEMO')=='1'
FIXTURES=DEMO and env('RELAY_FIXTURES')=='1'
ORIGIN=(env('ORIGIN') or env('RENDER_EXTERNAL_URL') or 'http://127.0.0.1:8000').rstrip('/')
URL=env("DATABASE_URL") or "sqlite:///"+(ROOT/"relay.db").as_posix()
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
    active=Column(Boolean,nullable=False,default=True,server_default="1")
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
    push=Column(JSON(none_as_null=True))

class SigninCode(Base):
    __tablename__='signin_codes'
    user=Column(Integer,ForeignKey('users.id',ondelete='CASCADE'),primary_key=True)
    challenge=Column(String,unique=True,nullable=False)
    proof=Column(String,nullable=False)
    expires=Column(Integer,nullable=False)
    attempts=Column(Integer,nullable=False)

class Token(Base):
    __tablename__='tokens'
    id=Column(String,primary_key=True)
    email=Column(String)
    purpose=Column(String)
    role=Column(String)
    expires=Column(Integer)

class Ticket(Base):
    __tablename__='tickets'
    category=Column(String,default="General",server_default="General")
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
    is_policy=Column(Boolean,nullable=False,default=False,server_default="0")
    published=Column(Boolean,nullable=False,default=True,server_default="1")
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
    schedule=Column(JSON(none_as_null=True),nullable=True)
    created=Column(Integer,default=now)

class Audit(Base):
    __tablename__='audit_logs'
    id=key()
    actor=ref('users')
    action=Column(String)
    created=Column(Integer,default=now)

class Settings(Base):
    __tablename__='ai_settings'
    options=Column(JSON,default=dict)
    id=key()
    provider=Column(String,default='Mock')
    model=Column(String,default='Extractive demo')
    embed=Column(String,default='Mock')
    embedding=Column(String,default='Local keywords')
    price=Column(Float,default=0)

class Usage(Base):
    __tablename__='ai_usage'
    answer=ref('messages',unique=True)
    question=ref('messages')
    outcome=Column(String)
    gap=Column(String)
    addressed=Column(Integer)
    id=key()
    user=ref('users')
    ticket=ref('tickets')
    model=Column(String)
    tokens=Column(Integer)
    cost=Column(Float)
    answered=Column(Boolean)
    created=Column(Integer,default=now)
