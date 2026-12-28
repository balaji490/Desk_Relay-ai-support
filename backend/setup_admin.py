"""Interactive first administrator setup from the local Relay directory."""
from getpass import getpass
import re
from launch import prepare
from paths import MIGRATIONS

def main():
    prepare()
    from alembic import command
    from alembic.config import Config
    from db import Session,User,Settings,FIXTURES
    from auth import initialize,password,audit
    from visibility import users,excluded
    if FIXTURES:
        raise SystemExit("Disable sample accounts before setting up your own administrator.")
    command.upgrade(Config(str(MIGRATIONS)),"head")
    initialize()
    with Session() as db:
        if users(db).filter_by(role="admin",active=True).first():
            raise SystemExit("An administrator is already set up. Use Log in or Forgot password.")
        name=input("Administrator name: ").strip()
        email=input("New administrator email: ").strip().lower()
        if not 1<=len(name)<=70 or len(email)>254 or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+",email) or excluded(email):
            raise SystemExit("Enter a name and a valid email address.")
        if db.query(User).filter_by(email=email).first():
            raise SystemExit("That address is registered. Use a new administrator address.")
        secret=getpass("New password (14 to 128 characters): ").strip()
        if not 14<=len(secret)<=128 or secret!=getpass("Repeat password: ").strip():
            raise SystemExit("The passwords must match and have 14 to 128 characters.")
        db.query(Settings).filter_by(id=1).with_for_update().one()
        if users(db).filter_by(role="admin",active=True).first():
            raise SystemExit("An administrator already exists.")
        owner=User(email=email,name=name,password=password(secret),role="admin",verified=True)
        db.add(owner)
        db.flush()
        audit(db,owner,"Created first administrator")
        db.commit()
    print("Administrator created. Open start-relay.cmd and sign in.")

if __name__=="__main__":
    main()
