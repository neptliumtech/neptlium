"""Artemis NEA review scheduling advisory; no review, dispatch or acceptance authority."""
from __future__ import annotations

import json
import os
import sys

from pr_acceptance import GitHub, REPO, SHA

ROOT = "/repos/" + REPO
STATUS_CONTEXT = "nea-01/independent-review"
RUNNER = ".github/workflows/codex-engineering.yml"
MAX_PRS = 20
MAX_PATHS = 40  # existing NEA source collector limit; no eligibility override


def sha(value):
    return isinstance(value, str) and SHA.fullmatch(value) is not None


def identity(pr):
    """Validate the complete trusted API routing tuple, never PR text."""
    if not isinstance(pr, dict):
        raise ValueError("invalid pull request")
    n = pr.get("number")
    b, h = pr.get("base"), pr.get("head")
    if (type(n) is not int or n < 1 or
            not isinstance(b, dict) or not isinstance(h, dict) or
            b.get("ref") != "main" or
            not isinstance(b.get("repo"), dict) or b["repo"].get("full_name") != REPO or
            not isinstance(h.get("repo"), dict) or h["repo"].get("full_name") != REPO or
            not sha(b.get("sha")) or not sha(h.get("sha")) or
            type(pr.get("draft")) is not bool or type(pr.get("merged")) is not bool or
            type(pr.get("changed_files")) is not int):
        raise ValueError("unverified pull request routing")
    return n, b["sha"], h["sha"], pr["state"], pr["merged"], pr["draft"], pr["changed_files"]


def inspect(api, number, expected_main):
    if type(number) is not int or number < 1 or not sha(expected_main):
        raise ValueError("invalid queue item")
    endpoint = ROOT + "/pulls/" + str(number)
    pr = api.get(endpoint)
    key = identity(pr)
    n, base, head, state, merged, draft, paths = key
    if n != number:
        raise ValueError("wrong pull request")
    record = {"pr": n, "base": base, "head": head, "workflow": RUNNER}

    def outcome(state, reason):
        return {**record, "disposition": state, "reason": reason}

    if state != "open" or merged or draft:
        return outcome("HOLD", "not an open, ready pull request")
    if base != expected_main or base == head:
        return outcome("HOLD", "current main binding absent or empty change")
    if not 0 < paths <= MAX_PATHS:
        return outcome("HOLD", "outside NEA current changed-file bound")
    # GitHub compare may also return commit messages and patches. The shared
    # client bounds the response; only ancestry fields are inspected here.
    comparison = api.get(ROOT + "/compare/" + base + "..." + head)
    if (comparison.get("status") != "ahead" or
            comparison.get("base_commit", {}).get("sha") != base or
            comparison.get("merge_base_commit", {}).get("sha") != base or
            type(comparison.get("behind_by")) is not int or comparison["behind_by"] != 0 or
            type(comparison.get("ahead_by")) is not int or comparison["ahead_by"] < 1):
        return outcome("HOLD", "candidate is not a verified descendant of current main")
    statuses = api.pages(ROOT + "/commits/" + head + "/statuses")
    if not isinstance(statuses, list) or any(
            not isinstance(s, dict) or not isinstance(s.get("context"), str)
            or not s["context"].strip()
            for s in statuses):
        raise ValueError("invalid status inventory")
    current = identity(api.get(endpoint))
    current_main = api.get(ROOT + "/git/ref/heads/main").get("object", {}).get("sha")
    if current != key or current_main != expected_main:
        return outcome("HOLD", "source changed during collection")
    # Presence of a status, even one not attributable to NEA, is not grounds
    # for acceptance or automatic retry. Absence also cannot prove that no
    # independently dispatched review is in progress.
    if any(s["context"].casefold() == STATUS_CONTEXT.casefold() for s in statuses):
        return outcome("HOLD", "review status exists; inspect provenance and exact-run evidence")
    return {**outcome("OPERATOR_CHECK_REQUIRED",
                      "no status observed; check existing runner activity and NEA bounds before dispatch"),
            "manual_inputs": {"task": "independent-review", "review_pr": str(n),
                              "review_head": head, "review_base": base,
                              "review_mode": "open", "review_merge": ""}}


def collect(api, expected_main=None):
    main = api.get(ROOT + "/git/ref/heads/main").get("object", {}).get("sha")
    if not sha(main) or (expected_main is not None and main != expected_main):
        raise ValueError("invalid or moved main")
    # Bounded latest-first inventory; never describe the result as exhaustive.
    prs = api.get(ROOT + "/pulls?state=open&base=main&sort=updated&direction=desc&per_page=" + str(MAX_PRS))
    if not isinstance(prs, list) or len(prs) > MAX_PRS:
        raise ValueError("invalid PR inventory")
    numbers = [p.get("number") for p in prs if isinstance(p, dict)]
    if (len(numbers) != len(prs) or any(type(n) is not int or n < 1 for n in numbers)
            or len(set(numbers)) != len(numbers)):
        raise ValueError("ambiguous PR inventory")
    records = []
    for n in numbers:
        try:
            records.append(inspect(api, n, main))
        except Exception:
            # No raw provider payload, token, URL or exception is printed.
            records.append({"pr": n, "disposition": "HOLD", "reason": "evidence unavailable"})
    if api.get(ROOT + "/git/ref/heads/main").get("object", {}).get("sha") != main:
        raise ValueError("main moved")
    return {"repository": REPO, "main": main, "bounded_pr_count": len(numbers),
            "review_queue": records, "authority": "ADVISORY_ONLY"}


def render(report):
    lines = ["## Artemis — NEA review queue (advisory only)",
             "", "Current main: `" + report["main"] + "`",
             "", "Latest open PRs inspected (bounded, not exhaustive): " + str(report["bounded_pr_count"]),
             "", "No review was dispatched. No status or approval was published.",
             "A missing status does not rule out a review already in progress.", ""]
    for item in report["review_queue"]:
        lines.extend(["### PR #" + str(item["pr"]) + ": " + item["disposition"],
                      item["reason"]])
        if "manual_inputs" in item:
            lines.extend(["", "Manual input proposal (reanalyze current source and run activity before use):",
                          "```json", json.dumps(item["manual_inputs"], indent=2), "```"])
        lines.append("")
    return "\n".join(lines)


def main():
    try:
        if os.environ.get("GITHUB_REPOSITORY") != REPO or os.environ.get("GITHUB_REF") != "refs/heads/main":
            raise ValueError("untrusted runtime")
        trusted = os.environ["GITHUB_SHA"]
        if not sha(trusted):
            raise ValueError("unverified trusted workflow SHA")
        report = render(collect(GitHub(os.environ["GH_TOKEN"]), expected_main=trusted))
        print(report)
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as out:
            out.write(report + "\n")
    except Exception:
        print("Artemis queue blocked: trusted source or read-only evidence unavailable", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
