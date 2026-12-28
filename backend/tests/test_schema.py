from db import Base
from sqlalchemy import create_engine,inspect
def test_tables():
    engine=create_engine("sqlite://")
    Base.metadata.create_all(engine)
    assert set(inspect(engine).get_table_names())==set(Base.metadata.tables)
    assert set(Base.metadata.tables)=={
        "users","sessions","tokens","tickets","messages","attachments","articles",
        "chunks","ratings","notifications","audit_logs","ai_settings","ai_usage","signin_codes"
    }
    assert inspect(engine).get_pk_constraint("signin_codes")["constrained_columns"]==["user"]
