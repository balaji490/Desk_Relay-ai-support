"""Supervised, assistant-only LoRA tuning on approved examples. No access to Relay data."""
import argparse
import json
from pathlib import Path
import random
import time
import os
if __package__:
    from .brief import STYLE,handbook_answer
else:
    from brief import STYLE,handbook_answer

ROOT=Path(__file__).resolve().parent
MODEL="Qwen/Qwen2.5-0.5B-Instruct"
OUT=ROOT/"weights"
SYSTEM="You are Relay. "+STYLE+" Never invent customer data, prices, sources or completed actions."

def examples():
    rows=json.loads((ROOT/'starter.json').read_text('utf8'))
    held=json.loads((ROOT/'heldout.json').read_text('utf8'))
    targets={k:a for k,_,a in rows}
    train=[(q,a) for _,questions,a in rows for q in questions]
    test=[(q,targets[k]) for q,k in held]
    book=json.loads((ROOT/"handbook.json").read_text("utf8"))
    for section in book["sections"]:
        def target(q):
            return "Cedar Lane Labs (fictional) · "+handbook_answer(section,q)
        train.extend((q,target(q)) for q in section["train"])
        test.append((section["check"],target(section["check"])))
    assert not {q.lower() for q,_ in train} & {q.lower() for q,_ in test}
    return train,test

def tune(extend=False):
    import torch
    from transformers import AutoTokenizer, AutoModelForCausalLM
    from peft import get_peft_model, LoraConfig, PeftModel
    train,test=examples()
    torch.manual_seed(16)
    torch.set_num_threads(min(6,os.cpu_count() or 2))
    device='cuda' if torch.cuda.is_available() else 'cpu'
    tok=AutoTokenizer.from_pretrained(MODEL,trust_remote_code=False)
    base=AutoModelForCausalLM.from_pretrained(MODEL,trust_remote_code=False,use_safetensors=True,dtype=torch.float32)
    if not tok.pad_token:
        tok.pad_token=tok.eos_token
    previous=None
    if extend:
        previous=json.loads((OUT/"active.json").read_text("utf8"))
        if previous.get("handbook"):
            raise SystemExit("This adapter already contains handbook examples.")
        model=PeftModel.from_pretrained(base,str(OUT/previous["adapter"]),is_trainable=True,local_files_only=True).to(device)
        train=[pair for pair in train if pair[1].startswith("Cedar Lane Labs")]
        test=[pair for pair in test if pair[1].startswith("Cedar Lane Labs")]
    else:
        model=get_peft_model(base,LoraConfig(task_type="CAUSAL_LM",r=8,lora_alpha=16,lora_dropout=.05,target_modules=["q_proj","v_proj"])).to(device)
    model.config.use_cache=False
    model.print_trainable_parameters()
    def batch(q,a):
        context=[{"role":"system","content":SYSTEM},{"role":"user","content":q}]
        def encode(messages,generation):
            s=tok.apply_chat_template(messages,tokenize=False,add_generation_prompt=generation)
            return tok(s,add_special_tokens=False,return_tensors="pt").input_ids.to(device)
        prefix=encode(context,True)
        seq=encode(context+[{"role":"assistant","content":a}],False)
        labels=seq.clone()
        assert torch.equal(seq[:,:prefix.size(1)],prefix)
        labels[:,:prefix.size(1)]=-100
        return model(input_ids=seq,labels=labels).loss
    @torch.no_grad()
    def eval_loss():
        model.eval()
        return sum(batch(q,a).item() for q,a in test)/len(test)
    def progress(stage,done=0):
        OUT.mkdir(exist_ok=True)
        (OUT/"progress.json").write_text(json.dumps(dict(stage=stage,done=done,total=len(train))),"utf8")
    progress("validation")
    before=eval_loss()
    print("Validation loss before",before,flush=True)
    model.train()
    params=[p for p in model.parameters() if p.requires_grad]
    opt=torch.optim.AdamW(params,lr=1e-4)
    random.Random(16).shuffle(train)
    for i,(q,a) in enumerate(train,1):
        loss=batch(q,a)
        if not torch.isfinite(loss):
            raise RuntimeError("Non-finite loss. Model was not activated.")
        (loss/4).backward()
        if i%4==0 or i==len(train):
            torch.nn.utils.clip_grad_norm_(params,1.)
            opt.step()
            opt.zero_grad(set_to_none=True)
            progress("training",i)
            print("Example",i,"of",len(train),flush=True)
    progress("validation after training",len(train))
    after=eval_loss()
    destination=OUT/str(time.time_ns())
    destination.mkdir(parents=True)
    model.save_pretrained(destination,safe_serialization=True)
    tok.save_pretrained(destination)
    report=dict(model=MODEL,handbook="Cedar Lane Labs 2027",parent=previous["adapter"] if previous else None,base_revision=base.config._commit_hash,device=device,examples=len(train),validation_examples=len(test),before=before,after=after,adapter=destination.name,activate=after<before)
    (destination/'report.json').write_text(json.dumps(report,indent=2),'utf8')
    print(json.dumps(report,indent=2))
    progress('completed',len(train))
    if report['activate']:
        marker=OUT/'active.tmp'
        marker.write_text(json.dumps(report),'utf8')
        marker.replace(OUT/'active.json')
    else:
        print("No validation improvement. Keeping the previous model.")
        raise SystemExit(2)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--extend',action='store_true')
    args=parser.parse_args()
    if args.check:
        train,test=examples()
        print(len(train),"training examples;",len(test),"held out")
    else:
        tune(args.extend)
