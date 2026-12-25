from db import Base
from sqlalchemy import create_engine,inspect
def test_tables():
    engine=create_engine("sqlite://")
    Base.metadata.create_all(engine)
    assert set(inspect(engine).get_table_names())==set(Base.metadata.tables)
    assert len(Base.metadata.tables)==13
