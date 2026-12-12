"""Exercise two simultaneous claims on the disposable PostgreSQL CI service."""

import os
import subprocess
import time
import uuid

PSQL = ["psql", "-XqAt", "-v", "ON_ERROR_STOP=1"]


def query(sql, **kwargs):
    return subprocess.run(
        [*PSQL, "-c", sql], text=True, capture_output=True, check=True, timeout=10, **kwargs
    ).stdout.strip()


def main():
    suffix = uuid.uuid4().hex
    event = f"evt_concurrency_{suffix}"
    second_worker = f"nxn_claim_{suffix}"
    claim = f"select public.claim_provider_webhook_v2('stripe_v2', 'test', '{event}')->>'acquired';"
    query(
        "insert into public.provider_webhook_inbox "
        "(provider, environment, provider_event_id, payload, payload_digest, signature_verified_at) "
        f"values ('stripe_v2', 'test', '{event}', '{{}}', 'synthetic', now())"
    )
    try:
        with subprocess.Popen(PSQL, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as first:
            try:
                first.stdin.write("begin; set local statement_timeout = '8s'; set local role service_role;\n" + claim + "\n")
                first.stdin.flush()
                if first.stdout.readline().strip() != "true":
                    raise AssertionError("First worker did not acquire the lease")

                env = dict(os.environ, PGAPPNAME=second_worker, PGOPTIONS="-c statement_timeout=8000")
                with subprocess.Popen(
                    [*PSQL, "-c", "set role service_role; " + claim],
                    env=env, stdout=subprocess.PIPE, text=True,
                ) as second:
                    for _ in range(20):
                        waiting = query(
                            "select exists (select 1 from pg_stat_activity "
                            f"where application_name = '{second_worker}' and wait_event_type = 'Lock')"
                        )
                        if waiting == "t":
                            break
                        time.sleep(0.1)
                    else:
                        raise AssertionError("Second worker never contended for the row lock")

                    first.stdin.write("commit;\n")
                    first.stdin.flush()
                    answer, _ = second.communicate(timeout=10)
                    if second.returncode != 0 or answer.strip() != "false":
                        raise AssertionError("Second worker incorrectly acquired a competing lease")
            finally:
                first.stdin.close()

        state = query(
            "select attempts || ':' || processing_state from public.provider_webhook_inbox "
            f"where provider = 'stripe_v2' and environment = 'test' and provider_event_id = '{event}'"
        )
        if state != "1:processing":
            raise AssertionError(f"Expected a single attempt in processing, got {state!r}")
    finally:
        query(f"delete from public.provider_webhook_inbox where provider_event_id = '{event}'")
    print("Concurrent webhook claim: PASS (one lease, one attempt)")


if __name__ == "__main__":
    main()
