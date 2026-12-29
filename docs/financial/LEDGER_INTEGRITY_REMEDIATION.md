# NPT-FIN-001D — Ledger integrity remediation

Baseline: bf1245b94d09720ef56fff6aa0afb56e92f134d4. No hosted changes authorized.

## Findings

- reserve_transfer_capital reads available liability before ensure_canonical_ledger_account acquires its row lock. Distinct transfer IDs can therefore observe the same balance. Verify with two concurrent transactions in disposable PostgreSQL.
- post_balanced_journal validates posting network against account network but balances by asset alone. Require conservation by asset and normalized network unless a separately specified bridge accounting model is approved.
- post_ledger_reversal does not enforce one full reversal per original journal; inspected journal indexes do not uniquely constrain reversal_of. Audit existing reversal semantics and historical duplicates before introducing a constraint.

## Acceptance gates

1. Inventory all debit writers and establish a common lock order before balance reads; test competing reservations, rollback and retry.
2. Reject cross-network imbalance and retain valid same-network journals.
3. Reject concurrent duplicate full reversals; preserve historical records and distinguish partial or compensating entries.
4. Verify funding availability, settlement, omnibus backing, ownership and effective RPC grants remain intact.
5. Run migration rehearsal and regression tests on disposable PostgreSQL only. No live transactions, hosted migration or capability activation.

Status: design and source findings only; implementation and runtime verification pending.
