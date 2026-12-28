import os,tempfile
tmp=tempfile.TemporaryDirectory()
os.environ.update(DATABASE_URL="sqlite:///"+tmp.name+"/tests.db",DEMO="1",RELAY_FIXTURES="1",RELAY_NO_WEIGHTS="1",ORIGIN="http://127.0.0.1:8000",REDIS_URL="")
def pytest_sessionfinish(session,exitstatus):
    from db import engine
    engine.dispose()
    tmp.cleanup()
