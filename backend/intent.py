"""A tiny supervised fallback. This classifies intents, it is not an LLM."""
from pathlib import Path
import json, re, math, functools, random
ROOT=Path(__file__).parent/'training'

def features(s):
    words=re.findall(r"\w+",s.casefold().strip(' ?!.'))
    return set(words + [a+' '+b for a,b in zip(words,words[1:])])

def softmax(x,w):
    scores={k:sum(v.get(f,0) for f in x) for k,v in w.items()}
    top=max(scores.values())
    p={k:math.exp(s-top) for k,s in scores.items()}
    total=sum(p.values())
    return {k:v/total for k,v in p.items()}

@functools.lru_cache(maxsize=1)
def train():
    rows=json.loads((ROOT/'starter.json').read_text('utf8'))
    answers={k:a for k,_,a in rows}
    w={k:{} for k in answers}
    examples=[(features(q),k) for k,qs,_ in rows for q in qs]
    rng=random.Random(24)
    for epoch in range(36):
        rng.shuffle(examples)
        for x,y in examples:
            for k,v in softmax(x,w).items():
                step=.4*((k==y)-v)/math.sqrt(len(x))
                for f in x:
                    w[k][f]=.9999*w[k].get(f,0)+step
    return w,answers,examples

def predict(q):
    weights,answers,examples=train()
    x=features(q)
    p=softmax(x,weights)
    k=max(p,key=p.get)
    key={s for s in x if ' ' not in s and s not in 'a i in for is of and can do you to the me would want are that please my tell what how where about we it'.split()}
    if any(x==z and label==k for z,label in examples):
        return k, answers[k]
    key-=set('there here relay used meaning your by does use'.split())
    if not key or len(q)>110 or p[k]<.32:
        return None,None
    if max((len(z&key)/len(key) for z,label in examples if label==k),default=0)<.65:
        return None,None
    return k,answers[k]

if __name__=='__main__':
    held=json.loads((ROOT/'heldout.json').read_text('utf8'))
    print(len(train()[2]),'training examples,',len(train()[1]),'intents')
    misses=[(q,y,predict(q)[0]) for q,y in held if predict(q)[0]!=y]
    print(len(held)-len(misses),'/',len(held),'held-out examples recognized',misses)
