"""Select a short, question-specific explanation while keeping the full source available."""
import re
import textwrap

STYLE = (
    "Answer the actual question in plain conversational English. Start with the answer, "
    "then explain how or why in one or two short sentences. Use a concrete example if useful. "
    "Skip introductions, repeated questions and generic offers of help. "
    "For a follow-up, address just the new point. Give more detail when asked."
)
MORE=re.compile(r'\b(in detail|detailed|step by step|expand|elaborate|tell me more|more details?)\b',re.I)
FOLLOWUP=re.compile(r'^(?:and |so |but )?(?:what about|how (?:many|much|long|far|often)|when|who|which day|why|how so|can i carry|does (?:it|that)|explain (?:it|that)|say it|simpler|more details?|tell me more|elaborate)\b',re.I)
STOP=set("the with you your for and what when where how why who about tell can are from that this get have will does please explain briefly would could should want".split())

def terms(text):
    return {w.rstrip("s") for w in re.findall(r'\w{3,}',text.casefold()) if w not in STOP}

def follows(question,text):
    if not FOLLOWUP.search(question):
        return False
    focus=terms(question)-set('many much long far often more detail day doe can did say simpler elaborate explain then about there those them which'.split())
    return not focus or bool(focus & terms(text))

def passage(question,text):
    lines=[s.strip(" \t#•") for s in re.split(r'(?<=[.!?])\s+|\n+',text) if s.strip(" \t#•")]
    if not lines:
        return text.strip()[:300]
    query=terms(question)
    scores=[len(terms(line)&query) for line in lines]
    best=max(range(len(lines)),key=scores.__getitem__)
    start=best
    if best and (re.match(r'^(?:it|this|that|then|they|these|also|select|click)\b',lines[best],re.I)
                 or re.search(r'\bhow\b',question,re.I) and best==1):
        start-=1
    end=start+(5 if MORE.search(question) else 2)
    result=lines[start:end]
    if end<len(lines) and re.match(r'^(?:only|unless|except|however|but)\b',lines[end],re.I):
        result.append(lines[end])
    return textwrap.shorten(' '.join(result),width=800 if MORE.search(question) else 390,placeholder='…')

# Topics correspond to clauses in the approved handbook. Numbers and conditions
# always come from the current source text.
TOPICS={
    'leave':(r'how many|how much|allowance|balance',r'notice|advance|request|apply|how far',r'approval|travel|\bbook\b',r'carry|unused|roll.?over|march|expire'),
    'sick':(r'how many|how much',r'who|tell|notify|unwell',r'document|proof|certificate|consecutive',r'private|medical details'),
    'hours':(r'which days|weekend',r'core|timing|collaborat',r'how many|weekly|how long|40',r'meeting|block'),
    'remote':(r'how often|how many|every day',r'mark|friday|when|calendar',r'another|different|elsewhere'),
    'expenses':(r'receipt|reimburse|how do',r'travel|booking|approval',r'cutoff|january|deadline|due'),
    'data':(r'how much|minimum',r'store|keep|workspace',r'train|dataset',r'accident|report|incident|sharing'),
    'holidays':(r'list|when|which',r'deadline|falls on|submit'),
    'agreement':(r'equipment|return|confidential',r'acknowledg',r'exception|question|contact',r'sign|binding'),
}

def handbook_answer(section,question):
    key=section['id']
    lines=re.split(r'(?<=\.)\s+',section['body'])
    q=question.casefold()
    if MORE.search(q):
        return ' '.join(lines)
    if key=='dates':
        # The handbook gives the year and time zone only once for the whole list.
        if len(lines)<6:
            return passage(question,section['body'])
        if re.search(r'change|reschedule',q):
            return lines[5]
        for i,pattern in enumerate((r'kick.?off|start',r'design',r'prototype|review',r'delivery|deadline|due|finish')):
            if re.search(pattern,q):
                line=lines[i].replace('The project','The Orchard project').replace('Final delivery','Final delivery for Orchard')
                return line+' '+lines[4] if i else line
        return ' '.join(lines[:5])
    matches=[i for i,pattern in enumerate(TOPICS.get(key,())) if i<len(lines) and re.search(pattern,q)]
    if key=='leave' and 3 in matches:
        matches=[3]
    if key=='expenses' and 2 in matches:
        matches=[0,2]
    if not matches:
        matches=[0,1]
    answer=' '.join(lines[i] for i in matches[:2] if i<len(lines))
    if key=='leave':
        answer=re.sub(r'^Full-time staff receive (\d+) paid days each January\.',
                      r'The sample policy gives full-time staff \1 paid days of annual leave per year, credited in January.',answer)
    return (answer.replace('Full-time staff receive ', 'If you work full time, you get ')
            .replace('Full-time staff can take ', 'If you work full time, you can take ')
            .replace('Employees may work remotely ', 'You can work remotely ')
            .replace('their normal work location','your normal work location')
            .replace('Request leave in the team calendar','Request time off in the team calendar'))
