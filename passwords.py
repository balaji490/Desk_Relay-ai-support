import os,sys,json,subprocess,secrets

def password(value,encoded=None):
    if exe:=os.getenv("ARGON_PYTHON"):
        return json.loads(subprocess.check_output([exe,__file__],input=json.dumps([value,encoded]).encode()))
    return derive(value,encoded)

def derive(value,encoded):
    from cryptography.hazmat.primitives.kdf.argon2 import Argon2id
    from cryptography.exceptions import InvalidKey
    if encoded:
        try:
            Argon2id.verify_phc_encoded(value.encode(),encoded)
            return True
        except InvalidKey:
            return False
    return Argon2id(salt=secrets.token_bytes(16),length=32,iterations=3,lanes=1,memory_cost=32768).derive_phc_encoded(value.encode())

if __name__=="__main__":
    print(json.dumps(derive(*json.load(sys.stdin))))
