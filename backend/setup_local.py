"""Generate missing local Compose secrets once. Do not print secrets."""
from dotenv import dotenv_values,set_key
from pathlib import Path
import secrets, base64
from cryptography.hazmat.primitives.asymmetric import ec
from paths import ENV_FILE

def initialize():
    if not ENV_FILE.exists():
        ENV_FILE.write_bytes(ENV_FILE.with_name('.env.example').read_bytes())
    config=dotenv_values(ENV_FILE)
    for key in ('POSTGRES_PASSWORD','RELAY_DEMO_PASSWORD','RELAY_VAPID_PRIVATE_KEY'):
        if config.get(key):
            continue
        if key=='RELAY_VAPID_PRIVATE_KEY':
            raw=ec.generate_private_key(ec.SECP256R1()).private_numbers().private_value.to_bytes(32,'big')
            value=base64.urlsafe_b64encode(raw).decode().rstrip('=')
        else:
            value=secrets.token_urlsafe(32)
        set_key(str(ENV_FILE),key,value,quote_mode='never')
        print('Configured',key)

if __name__=='__main__':
    initialize()
