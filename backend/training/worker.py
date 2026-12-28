"""One offline, serialized inference worker. Only the request carries context."""
import os,sys,json
os.environ.update(HF_HUB_OFFLINE='1',HF_HUB_DISABLE_TELEMETRY='1',TOKENIZERS_PARALLELISM='false')
from finetune import OUT,MODEL
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer
from peft import PeftModel

torch.set_num_threads(min(os.cpu_count() or 2,6))
active=json.loads((OUT/'active.json').read_text('utf8'))
folder=OUT/str(int(active['adapter']))
tok=AutoTokenizer.from_pretrained(folder,local_files_only=True,trust_remote_code=False)
base=AutoModelForCausalLM.from_pretrained(MODEL,revision=active['base_revision'],local_files_only=True,use_safetensors=True,trust_remote_code=False)
model=PeftModel.from_pretrained(base,folder,local_files_only=True).eval()
if torch.cuda.is_available():
    model.to('cuda')
with torch.inference_mode():
    for raw in sys.stdin.buffer:
        try:
            messages=json.loads(raw)
            prompt=tok.apply_chat_template(messages,add_generation_prompt=True,tokenize=False)
            x=tok(prompt,add_special_tokens=False,return_tensors="pt").to(model.device)
            if x.input_ids.size(1)>8192:
                raise ValueError()
            result=model.generate(**x,max_new_tokens=200,repetition_penalty=1.07,do_sample=False,pad_token_id=tok.eos_token_id)
            text=tok.decode(result[0,x.input_ids.size(1):],skip_special_tokens=True)
            print(json.dumps([text,result.size(1)]),flush=True)
        except Exception:
            print('null',flush=True)
