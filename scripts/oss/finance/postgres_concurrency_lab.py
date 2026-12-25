"""Disposable PostgreSQL 17 ledger proposal concurrency and rollback laboratory.

REQUIRES a throwaway GitHub Actions PostgreSQL service on localhost. Never
accepts an externally supplied database URL/host; creates its own throwaway DB.
Runs only with an explicit CI opt-in. Does NOT apply migrations to Supabase.
"""
from __future__ import annotations
import json
import os
import pathlib
import re
import subprocess
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parents[3]
OWNER = "11111111-1111-4111-8111-111111111111"
OTHER = "22222222-2222-4222-8222-222222222222"
DEBIT = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
CREDIT = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
OTHER_OWNER_ACCOUNT = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
OTHER_NETWORK_ACCOUNT = "dddddddd-dddd-4ddd-8ddd-dddddddddddd"
EVENT = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee"
ENV = {**os.environ, "PGHOST": "127.0.0.1", "PGPORT": "5432", "PGUSER": "postgres"}
DB = "oss_fin_" + os.environ.get("GITHUB_RUN_ID", "")
assert os.environ.get("GITHUB_ACTIONS") == "true", "GitHub-hosted ephemeral CI required"
assert os.environ.get("NEPTLIUM_OSS_ALLOW_DISPOSABLE_POSTGRES") == "1", "explicit synthetic authorization required"
assert re.fullmatch(r"oss_fin_[0-9]{1,16}", DB), "refusing unsafe database identifier"
assert os.environ.get("PGPASSWORD") == "postgres", "require dedicated fixture password"
assert os.environ.get("DATABASE_URL", "") in ("", "synthetic-do-not-connect"), "external DB address forbidden"


def cmd(args: list[str], db: str = "postgres", expected: bool = True) -> subprocess.CompletedProcess[str]:
    result = subprocess.run(args if args[0] != "psql" else
                            ["psql", "-X", "-v", "ON_ERROR_STOP=1", "-d", db, *args[1:]],
                            env=ENV, text=True, capture_output=True, timeout=50)
    if expected and result.returncode:
        raise AssertionError(f"command {args[0]} failed; exit {result.returncode}: {result.stderr[-900:]}")
    if not expected and result.returncode == 0:
        raise AssertionError("expected rejection but command succeeded")
    return result


def sql(source: str, expected: bool = True) -> str:
    result = cmd(["psql", "-At", "-c", source], DB, expected)
    return result.stdout.strip()


def post(event: str, owner: str, debit: str, credit: str,
         amount: str = "900719925474099300000", reversal: str | None = None) -> str:
    entries = [
        {"account_id": debit, "direction": "debit", "asset": "USDC",
         "network": "BASE", "amount_atomic": amount},
        {"account_id": credit, "direction": "credit", "asset": "USDC",
         "network": "BASE", "amount_atomic": amount},
    ]
    payload = json.dumps(entries, separators=(",", ":")).replace("'", "''")
    ref = "null" if reversal is None else "'" + reversal + "'::uuid"
    return (f"select public.post_balanced_journal('{owner}'::uuid,"
            f"'oss_postgres_concurrency','{event}'::uuid,'synthetic',"
            f"{ref},'{payload}'::jsonb);")


def count(table: str) -> int:
    assert table in {"ledger_journals", "ledger_postings"}
    return int(sql(f"select count(*) from public.{table};"))


def run() -> None:
    cmd(["createdb", "-h", "127.0.0.1", "-U", "postgres", DB])
    try:
        for file in ("fixture.sql", "ledger-hardening.sql"):
            path = ROOT / "docs/engineering/proposals/gate-01b" / file
            cmd(["psql", "-f", str(path)], DB)
        sql(f"""insert into auth.users(id) values ('{OTHER}');
        insert into public.ledger_accounts(id,owner_id,account_code,asset,network,account_class) values
        ('{DEBIT}','{OWNER}','capital:available','USDC','BASE','liability'),
        ('{CREDIT}','{OWNER}','capital:pending','USDC','BASE','liability'),
        ('{OTHER_OWNER_ACCOUNT}','{OTHER}','capital:available','USDC','BASE','liability'),
        ('{OTHER_NETWORK_ACCOUNT}','{OWNER}','capital:available','USDC','OTHER','liability');""")
        # Two concurrent sessions race to use the same business identity. One
        # holds the unique-index slot during a transaction, forcing the other to
        # wait and then fail. The abort must leave no partial postings.
        txn = "begin; " + post(EVENT, OWNER, DEBIT, CREDIT) + " select pg_sleep(2); commit;"
        def launch():
            return subprocess.Popen(
                ["psql", "-X", "-v", "ON_ERROR_STOP=1", "-d", DB, "-c", txn],
                env=ENV, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        first = launch()
        time.sleep(0.25)
        second = launch()
        responses = []
        for proc in (first, second):
            out, err = proc.communicate(timeout=25)
            responses.append((proc.returncode, err[-400:]))
        assert sorted(int(status == 0) for status, _ in responses) == [0, 1], responses
        rejected = [message for status, message in responses if status != 0]
        assert len(rejected) == 1 and "already exists" in rejected[0] and "oss_postgres_concurrency" in rejected[0], (
            "the losing concurrent writer must be rejected by the economic identity uniqueness guard; "
            + repr(rejected))
        assert count("ledger_journals") == 1, "replay created more than one journal"
        assert count("ledger_postings") == 2, "replay created extra postings"
        print("PASS: concurrent identical event accepted once, no duplicate postings")

        for label, reason, statement in (
            ("cross-owner", "posting ownership or asset/network mismatch", post("10000000-0000-4000-8000-000000000001",
                                 OWNER, DEBIT, OTHER_OWNER_ACCOUNT)),
            ("cross-network", "posting ownership or asset/network mismatch", post("10000000-0000-4000-8000-000000000002",
                                   OWNER, DEBIT, OTHER_NETWORK_ACCOUNT)),
            ("fractional", "invalid integer posting", post("10000000-0000-4000-8000-000000000003",
                                OWNER, DEBIT, CREDIT, "1.1")),
            ("unbalanced", "unbalanced journal by asset and network", post("10000000-0000-4000-8000-000000000004",
                                OWNER, DEBIT, CREDIT).replace(
                                    '"amount_atomic":"900719925474099300000"}]',
                                    '"amount_atomic":"1"}]')),
            ("foreign-reversal", "invalid reversal owner", post("10000000-0000-4000-8000-000000000005",
                                      OTHER, OTHER_OWNER_ACCOUNT,
                                      OTHER_OWNER_ACCOUNT, reversal=EVENT)),
        ):
            rejected_sql = cmd(["psql", "-At", "-c", statement], DB, expected=False)
            assert reason in rejected_sql.stderr, (
                "negative test failed for the wrong reason: " + label + ": " + rejected_sql.stderr[-250:])
            assert count("ledger_journals") == 1 and count("ledger_postings") == 2, label
            print("PASS: rejected", label, "without partial persistence")
        rollback = post("10000000-0000-4000-8000-000000000006", OWNER, DEBIT, CREDIT)
        sql("begin; " + rollback + " rollback;")
        assert count("ledger_journals") == 1 and count("ledger_postings") == 2
        print("PASS: explicit transaction rollback leaves no financial history")
        # Interrupt a PostgreSQL backend with an uncommitted journal; the server
        # must roll back the transaction, not persist a half-completed entry.
        interrupted_event = '10000000-0000-4000-8000-000000000007'
        session_name = 'oss_fin_crash_' + os.environ['GITHUB_RUN_ID']
        pending = (f"set application_name='{session_name}'; begin; "
                   + post(interrupted_event, OWNER, DEBIT, CREDIT)
                   + ' select pg_sleep(18); commit;')
        sleeper = subprocess.Popen(
            ['psql', '-X', '-v', 'ON_ERROR_STOP=1', '-d', DB, '-c', pending],
            env=ENV, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        try:
            target_pid = None
            for _ in range(50):
                rows = sql("select pid::text from pg_stat_activity where application_name='"
                           + session_name + "' and state='active' and pid<>pg_backend_pid();")
                if rows.isdigit():
                    target_pid = int(rows)
                    break
                if sleeper.poll() is not None:
                    raise AssertionError('backend exited before interruption')
                time.sleep(0.1)
            assert target_pid is not None, 'no active pending transaction observed'
            assert sql(f'select pg_terminate_backend({target_pid});') == 't'
            sleeper.communicate(timeout=12)
            assert sleeper.returncode != 0, 'interrupted session committed'
            assert count('ledger_journals') == 1 and count('ledger_postings') == 2, (
                'interrupted transaction left residual financial postings')
            print('PASS: terminated PostgreSQL backend rolled back uncommitted journal')
        finally:
            if sleeper.poll() is None:
                sleeper.kill()
                sleeper.communicate(timeout=6)
        total = sql("select sum(case when p.direction='debit' then p.amount_atomic else -p.amount_atomic end)::text "
                    "from public.ledger_postings p;")
        assert total == "0", f"ledger conservation failed: {total}"
        print("PASS: exact integer posting conservation across committed journal")
        print("LIMIT: proposed Gate 01B fixture only; no production or provider exercise")
    finally:
        cmd(["dropdb", "-h", "127.0.0.1", "-U", "postgres", "--if-exists",
             "--force", DB])


if __name__ == "__main__":
    try:
        run()
    except Exception as exc:
        print("FAILED: isolated PostgreSQL laboratory:", type(exc).__name__, str(exc)[:400])
        sys.exit(1)
