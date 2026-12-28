"""Explicit opt-in live smoke check. No app data or credentials in output."""
import os
from dotenv import dotenv_values
from paths import ENV_FILE

def main():
    os.environ.update(DATABASE_URL="sqlite://", REDIS_URL="", PYTHON_DOTENV_DISABLED="1")
    key=os.getenv("GEMINI_API_KEY") or dotenv_values(ENV_FILE).get("GEMINI_API_KEY")
    if not key:
        raise SystemExit("Missing GEMINI_API_KEY")
    os.environ["GEMINI_API_KEY"]=key
    from providers import Provider,transport_options
    import httpx
    provider=Provider("Gemini")
    try:
        result=httpx.get(provider.base+"/models?pageSize=1000",headers=provider.headers,timeout=15,**transport_options())
        if result.status_code!=200:
            detail=result.json().get("error",{}).get("status","unavailable")
            raise SystemExit(f"Gemini discovery HTTP {result.status_code} {detail}")
        models=[m["name"].split("/")[-1] for m in result.json()["models"]
                if "generateContent" in m.get("supportedGenerationMethods",[]) and "flash" in m["name"]
                and not any(k in m["name"] for k in ("image","audio","preview","tts","live","exp"))]
        if not models:raise SystemExit("No stable flash model available")
        model=next((m for m in models if 'lite' in m),models[0])
        print("Discovery passed",len(models),"eligible models. Testing",model)
        answer,tokens=provider.generate(model,"Return only the numeric answer.", "What is 17 + 24?")
        if answer.strip()!="41":raise SystemExit("Generation returned an unexpected answer")
        print("Generation passed.",tokens,"tokens")
    except httpx.HTTPError as e:
        raise SystemExit("Discovery error: "+type(e).__name__) from None
    except Exception as e:
        raise SystemExit("Provider error: "+type(e).__name__) from None
if __name__=="__main__":
    main()
