"""NEP-OSS technology register schema and trust-boundary validator.

This does not clear licensing, prove upstream security, or certify adoption.
"""
from __future__ import annotations

import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
REGISTER = ROOT / "docs/engineering/oss/technology-register.json"
SHA = re.compile(r"[0-9a-f]{40}\Z")
HTTPS_GITHUB = re.compile(r"https://github\.com/[^/]+/[^/]+\Z")
MODELS = set("ABCDEFG")
REQUIRED = {"name", "repository", "source_revision", "license_observed",
            "license_clearance", "maintenance", "purpose", "neptlium_equivalent",
            "model", "justification", "priority", "provisional_score",
            "score_method", "operating_cost", "security_risks",
            "independent_review", "deployment_status", "evidence"}

class Invalid(ValueError):
    pass

def ensure(value, why):
    if not value:
        raise Invalid(why)

def validate(data):
    ensure(type(data) is dict and data.get("schema_version") == 1, "invalid schema")
    baseline = data.get("baseline")
    ensure(type(baseline) is dict, "missing baseline")
    ensure(baseline.get("repo") == "neptliumtech/neptlium"
           and baseline.get("branch") == "main"
           and type(baseline.get("sha")) is str
           and SHA.fullmatch(baseline["sha"]), "invalid baseline source")
    weights = data.get("weights")
    ensure(type(weights) is dict and set(weights) == {
        "strategic_relevance","architectural_compatibility","security_reliability",
        "licensing_sovereignty","engineering_maturity","operating_cost","maintainability"
    } and all(type(n) is int and n > 0 for n in weights.values())
    and sum(weights.values()) == 100, "invalid weights")
    entries = data.get("entries")
    ensure(type(entries) is list and len(entries) == 44, "incomplete register")
    ensure(data.get("score_status", "").startswith("PROVISIONAL"), "unsupported score claim")
    seen_names, seen_repos = set(), set()
    for item in entries:
        ensure(type(item) is dict and set(item) == REQUIRED, "entry schema")
        ensure(all(type(item[k]) is str and item[k].strip()
                   for k in REQUIRED - {"repository", "provisional_score"}), "empty entry")
        ensure(item["name"] not in seen_names, "duplicate technology")
        seen_names.add(item["name"])
        ensure(item["model"] in MODELS, "unknown model")
        ensure(type(item["provisional_score"]) is int
               and 0 <= item["provisional_score"] <= 100, "invalid score")
        ensure(item["license_clearance"].startswith("BLOCKED"),
               "unverified license clearance")
        ensure(item["independent_review"] == "BLOCKED", "unverified review")
        ensure(item["deployment_status"] == "NOT INSTALLED BY NEP-OSS",
               "unsupported deployment claim")
        if item["name"] == "Artemis":
            ensure(item["repository"] is None and "NOT PINNED" in item["source_revision"],
                   "internal assurance boundary")
        else:
            ensure(type(item["repository"]) is str
                   and HTTPS_GITHUB.fullmatch(item["repository"]), "invalid upstream URL")
            ensure(item["repository"] not in seen_repos, "duplicate repository")
            seen_repos.add(item["repository"])
            ensure(SHA.fullmatch(item["source_revision"]), "unbound upstream revision")
            ensure(item["evidence"].startswith(item["repository"] + "/tree/") or
                   item["name"] == "BookStack", "evidence mismatches upstream")
    ensure(len(seen_repos) == 43, "incomplete external inventory")
    return len(entries)

def main():
    try:
        count = validate(json.loads(REGISTER.read_text(encoding="utf-8")))
    except (OSError, json.JSONDecodeError, Invalid) as exc:
        print("BLOCKED: NEP-OSS inventory rejected (" + type(exc).__name__ + ")")
        return 1
    print(f"PASS: {count} technology inventory records; licensing and adoption remain BLOCKED")
    return 0

if __name__ == "__main__":
    sys.exit(main())
