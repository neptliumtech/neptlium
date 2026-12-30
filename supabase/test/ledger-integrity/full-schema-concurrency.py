import subprocess
import time
import os
assert os.environ.get("PGHOST") == "127.0.0.1" and os.environ.get("PGPORT") == "54322", "local rehearsal only"

BASE = ["psql", "-h", "127.0.0.1", "-p", "54322", "-U", "postgres", "-d", "postgres", "-X", "-qAt", "-v", "ON_ERROR_STOP=1"]
A = "20000000-0000-4000-8000-000000000001"
B = "20000000-0000-4000-8000-000000000002"
OWNER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"

def sql(q):
    return subprocess.run(BASE+["-c",q],capture_output=True,text=True,timeout=15,check=True).stdout.strip()

def reserve(t,k):
    return f"select public.reserve_transfer_capital('{t}','test','{k}')"

a = subprocess.Popen(BASE,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
b = None
try:
    a.stdin.write("begin isolation level read committed;\n"+reserve(A,"a")+";\n\\echo READY\n")
    a.stdin.flush()
    import select
    # Use an explicit database-visible lock barrier, not a sleep as proof.
    deadline = time.monotonic()+10
    while True:
        if time.monotonic()>deadline: raise RuntimeError("session A not ready")
        if sql("select count(*) from pg_stat_activity where datname=current_database() and state='idle in transaction' and query like '%reserve_transfer_capital%'") == "1": break
        time.sleep(.05)
    b = subprocess.Popen(BASE+["-c","set application_name='reservation_competitor'; set statement_timeout='12s'; "+reserve(B,"b")],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    deadline=time.monotonic()+8
    while sql("select count(*) from pg_stat_activity where application_name='reservation_competitor' and wait_event_type='Lock' and cardinality(pg_blocking_pids(pid))>0") != "1":
        if b.poll() is not None or time.monotonic()>deadline: raise RuntimeError("competitor did not block")
        time.sleep(.05)
    a.stdin.write("commit;\n\\q\n")
    a.stdin.flush()
    a.communicate(timeout=10)
    assert a.returncode==0
    out,err=b.communicate(timeout=15)
    assert b.returncode!=0 and "insufficient available capital" in err, (out,err)
    assert sql(f"select public.canonical_liability_balance('{OWNER}','capital:available','USDC','ethereum')")=="20"
    assert sql(f"select public.canonical_liability_balance('{OWNER}','capital:reserved','USDC','ethereum')")=="80"
    assert sql("select count(*) from public.capital_reservations")=="1"
    assert sql(f"select state from public.transfer_executions where id='{B}'")=="requested"
    assert sql("select count(*) from public.ledger_journals where source_type='transfer_reservation'")=="1"
    assert sql(reserve(A,"a"))==sql("select id from public.capital_reservations")
    conflict=subprocess.run(BASE+["-c",reserve(A,"different")],capture_output=True,text=True,timeout=10)
    assert conflict.returncode!=0 and "idempotency conflict" in conflict.stderr
    assert sql("select count(*) from public.capital_reservations")=="1"
    print("PASS: concurrent reservation blocked, insufficient capital rejected, final balances 20/80, rollback and idempotency")
finally:
    for proc in (a,b):
        if proc is not None and proc.poll() is None:
            proc.kill()
            proc.communicate()
