import os
import subprocess
import time

assert os.environ.get("PGHOST") == "127.0.0.1"
assert os.environ.get("PGPORT") == "54322"
BASE = ["psql", "-h", "127.0.0.1", "-p", "54322", "-U", "postgres", "-d", "postgres", "-X", "-qAt", "-v", "ON_ERROR_STOP=1"]
def sql(q):
    return subprocess.run(BASE+["-c",q],check=True,capture_output=True,text=True,timeout=15).stdout.strip()
q = "select public.ensure_canonical_ledger_account(null,'treasury:test-first-account','USDC','base','asset')"
a = subprocess.Popen(BASE,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
b = None
try:
    a.stdin.write("set application_name='first_account_a'; begin; "+q+";\n")
    a.stdin.flush()
    deadline=time.monotonic()+10
    while sql("select count(*) from pg_stat_activity where application_name='first_account_a' and state='idle in transaction'")!="1":
        if time.monotonic()>deadline: raise RuntimeError("first creator not ready")
        time.sleep(.05)
    b=subprocess.Popen(BASE+["-c","set application_name='first_account_b'; set statement_timeout='12s'; "+q],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    deadline=time.monotonic()+8
    while sql("select count(*) from pg_stat_activity where application_name='first_account_b' and wait_event_type='Lock' and cardinality(pg_blocking_pids(pid))>0")!="1":
        if b.poll() is not None or time.monotonic()>deadline: raise RuntimeError("second creator did not block")
        time.sleep(.05)
    a.stdin.write("commit;\n\\q\n")
    a.stdin.flush()
    ao,ae=a.communicate(timeout=10)
    bo,be=b.communicate(timeout=15)
    assert a.returncode==b.returncode==0,(ae,be)
    assert ao.strip()==bo.strip()==sql(q)
    assert sql("select count(*) from public.ledger_accounts where owner_id is null and account_code='treasury:test-first-account' and asset='USDC' and network='base'")=="1"
    print("PASS: concurrent first-account creation returns identical canonical account")
finally:
    for p in (a,b):
        if p is not None and p.poll() is None:
            p.kill()
            p.communicate()
