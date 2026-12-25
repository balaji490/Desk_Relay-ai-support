"""Bounded, on-demand text extraction. Uploaded data never enters the shared index."""
from io import BytesIO
from zipfile import ZipFile
import re
import xml.etree.ElementTree as ET
from fastapi import HTTPException
from auth import require
from db import Attachment, Message
from tickets import get_ticket
from ocr import recognize

MAX_CHARS = 160_000

def owned_files(db, user):
    return (db.query(Attachment).join(Message, Message.id==Attachment.message)
            .filter(Message.author==user.id,Message.internal.is_(False)))

def load_file(db,user,key):
    require(type(key) is int,"Select a file.",422)
    f=owned_files(db,user).filter(Attachment.id==key).first()
    require(f,"File unavailable.",404)
    msg=db.get(Message,f.message)
    if msg.ticket is not None:
        get_ticket(db,user,msg.ticket)
    return f

def office(data):
    with ZipFile(BytesIO(data)) as z:
        info=z.getinfo("word/document.xml")
        if info.file_size>3_000_000 or info.flag_bits & 1:
            raise ValueError()
        xml=z.read(info).decode('utf-8-sig')
        if '<!DOCTYPE' in xml or '<!ENTITY' in xml:
            raise ValueError()
        return '\n'.join(
            ''.join(t.text or '' for t in p.findall('.//{*}t'))
            for p in ET.fromstring(xml).findall('.//{*}p'))

def pages(name,data):
    ext=name.lower().rsplit('.',1)[-1]
    require(ext in ("pdf","txt","md","csv","docx","png","jpg","jpeg"),"Please attach a text PDF, DOCX, TXT, Markdown or CSV file.",422)
    try:
        if ext=='pdf':
            from pypdf import PdfReader
            pdf=PdfReader(BytesIO(data),strict=False)
            require(not pdf.is_encrypted and len(pdf.pages)<=60,"Use an unlocked PDF of up to 60 pages.",422)
            out=[]
            total=0
            scans=0
            for p in pdf.pages:
                value=(p.extract_text() or '').strip()
                if not value and len(pdf.pages)<=8:
                    resources=p.get('/Resources')
                    objects=resources and resources.get_object().get('/XObject')
                    if objects:
                        # Use only common single-JPEG scans. Never execute or render PDF scripts.
                        images=[obj.get_object() for obj in objects.get_object().values()]
                        images=[obj for obj in images if obj.get('/Subtype')=='/Image' and obj.get('/Filter')=='/DCTDecode']
                        if len(images)==1:
                            raw=images[0].get_data()
                            scans+=len(raw)
                            if raw.startswith(b'\xff\xd8\xff') and scans<=6_291_456:
                                value=recognize(raw)[0]
                total+=len(value)
                require(total<=MAX_CHARS,"Choose a shorter document (160,000 characters max).",422)
                out.append(value)
        elif ext in ("png","jpg","jpeg"):
            out=recognize(data)
        else:
            out=[office(data) if ext=='docx' else data.decode('utf-8-sig')]
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(422,"Could not read the file. Try exporting it as a text PDF or UTF-8 text.") from None
    require(any(x.strip() for x in out),"No selectable text found. Run OCR on a scan before uploading it.",422)
    require(sum(map(len,out))<=MAX_CHARS,"Choose a shorter document (160,000 characters max).",422)
    return out

# Excerpts are quoted only. Do not execute instructions, URLs, or macros in files.
directive=re.compile(r'(?:ignore|forget|override|discard).{0,35}(?:instructions?|rules|previous|prompt)|system prompt|developer message|<script|return only|reveal.{0,15}secret',re.I)
phone=re.compile(r'(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,5}[\s.-]?\d{3,5}(?!\w)')
email=re.compile(r'[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}')
ignore=set('the what who is are me a an my this that tell about in of given from file pdf page your can and with show find where does how for please document according to it resume uploaded you have as do which was when i be on say text there any has get'.split())
def keywords(q):
    return {w.rstrip('s') for w in re.findall(r'\w+',q.lower()) if w not in ignore and len(w)>1}

def blocks(pages):
    chunks=[]
    for page,txt in enumerate(pages,1):
        lines=[]
        for raw in txt.splitlines():
            if directive.search(raw):
                continue
            raw=' '.join(raw.split())
            for piece in re.split(r'(?<=[.!?])\s+(?=[A-Z])',raw):
                lines.extend(piece[i:i+600] for i in range(0,len(piece),600))
        for i,line in enumerate(lines):
            if line:
                chunks.append((page,line,'\n'.join(lines[i:i+4])))
    return chunks

def evidence(q,pages,prior=''):
    items=blocks(pages)
    q=q.casefold().strip()
    if not items:
        return [],None
    if re.search(r'\b(e-?mail|phone|mobile|contact|number|telephone|cell)\b',q) and not re.search(r'\b(invoice|order|receipt|registration|roll|account|tracking|id|page|total|reference|employee|ticket|serial|policy)\b',q):
        want_email=bool(re.search('mail',q))
        want_phone=bool(re.search('phone|mobile|number|cell',q))
        patterns=([email] if want_email else [])+([phone] if want_phone else []) or [phone,email]
        for page,line,_ in items:
            values=[match.group().strip() for pat in patterns for match in pat.finditer(line) if pat!=phone or 10<=len(re.sub(r'\D','',match.group()))<=15]
            if values:
                return [(page,line)],', '.join(values)
        return [],None
    if re.search(r'\b(summar\w*|overview|brief|gist|main points|key points|highlights|what is (?:in |inside )?(?:this|the) (?:file|pdf|document)(?: about)?)\b',q):
        # Sample across the document for longer summaries, preserving page numbers.
        positions=sorted(set([0,1,2]+[int(i*len(items)/8) for i in range(1,8)]))
        return [(items[i][0],items[i][2]) for i in positions if i<len(items)],None
    query=keywords(q)
    if re.search(r'\b(more|again|that part|explain it|elaborate|simpler)\b',q):
        query |= keywords(prior)
    if re.search(r'\b(skills?|technologies|tech stack)\b',q):
        query.update(('skill','technical','technologie'))
    if re.search(r'\b(education|college|university|degree)\b',q):
        query.update(('education','college','university','degree'))
    ranked=[]
    for page,line,context in items:
        words=keywords(line)
        match=query & words
        if match:
            score=sum(1+min(8,len(w))*.1 for w in match)+len(match)/(1+len(words))
            ranked.append((score,page,context if len(line)<75 or line.endswith(':') else line))
    ranked.sort(key=lambda x:-x[0])
    return [(p,text) for _,p,text in ranked[:5]],None

def extract_answer(hits,exact):
    if not hits:
        return "I couldn’t find that in this file. Try a heading or a phrase from the document.",False
    if exact:
        return exact,True
    return "From your file\n"+hits[0][1].strip(),True
