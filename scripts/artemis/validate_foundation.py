"""NEP-ART-001 source-inventory contract, not a certification validator.

No network, credentials, CI status API, financial state or production dependencies.
NEP-ART-003 will separately implement bound evidence and artifact integrity.
"""
from __future__ import annotations

import json
import re
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[2]
REGISTER = ROOT / "docs/engineering/artemis/coverage.json"
DOMAINS = {
    "ENG": "engineering_integrity",
    "SEC": "security_identity",
    "FIN": "financial_integrity",
    "WEB": "browser_experience",
    "INF": "infrastructure_integrations",
    "AI": "intelligence_ai",
    "OPS": "regulatory_operational",
}
BASELINE_KEYS = {"repository", "branch", "sha"}
REGISTER_KEYS = {"schema_version", "authority", "baseline", "domains"}
DOMAIN_KEYS = {
    "id", "name", "source_state", "assurance_state", "sources", "gaps",
}


class ContractError(ValueError):
    """A foundation input violates the strict inventory contract."""


def require(condition: bool, reason: str) -> None:
    if not condition:
        raise ContractError(reason)


def exact_keys(value: object, keys: set[str], name: str) -> None:
    require(type(value) is dict and set(value) == keys, name + ": unexpected or missing fields")


def nonempty_strings(value: object, name: str) -> list[str]:
    require(type(value) is list and bool(value), name + ": must be a nonempty list")
    require(
        all(type(item) is str and item == item.strip() and bool(item) for item in value),
        name + ": empty or malformed value",
    )
    require(len(set(value)) == len(value), name + ": duplicate value")
    return value


def source_file(path: str, root: Path) -> None:
    relative = PurePosixPath(path)
    require(
        not relative.is_absolute()
        and len(relative.parts) > 0
        and all(part not in (".", "..") for part in path.split("/"))
        and "\\" not in path
        and path == relative.as_posix(),
        "source: noncanonical or unsafe path",
    )
    candidate = (root / path).resolve()
    require(candidate.is_relative_to(root.resolve()), "source: path escapes repository")
    require(candidate.is_file(), "source: referenced file missing")


def validate_document(data: object, root: Path = ROOT) -> int:
    exact_keys(data, REGISTER_KEYS, "register")
    require(data["schema_version"] == 1 and type(data["schema_version"]) is int,
            "register: unsupported schema")
    require(data["authority"] == "docs/engineering/ARTEMIS_ASSURANCE.md",
            "register: unexpected authority")
    source_file(data["authority"], root)
    baseline = data["baseline"]
    exact_keys(baseline, BASELINE_KEYS, "baseline")
    require(baseline["repository"] == "neptliumtech/neptlium"
            and baseline["branch"] == "main", "baseline: wrong repository or branch")
    require(type(baseline["sha"]) is str
            and re.fullmatch(r"[0-9a-f]{40}", baseline["sha"]) is not None,
            "baseline: invalid source revision")
    entries = data["domains"]
    require(type(entries) is list and len(entries) == len(DOMAINS),
            "domains: incomplete inventory")
    seen = set()
    for entry in entries:
        exact_keys(entry, DOMAIN_KEYS, "domain")
        ident = entry["id"]
        require(type(ident) is str and ident in DOMAINS and ident not in seen,
                "domains: invalid or duplicate domain")
        seen.add(ident)
        require(entry["name"] == DOMAINS[ident], "domains: name mismatch")
        require(entry["source_state"] in ("IMPLEMENTED", "PLANNED"),
                "domains: invalid source state")
        # The foundation inventory cannot produce certification evidence.
        require(entry["assurance_state"] == "BLOCKED",
                "domains: uncertified claim in a source inventory")
        for source in nonempty_strings(entry["sources"], "sources"):
            source_file(source, root)
        nonempty_strings(entry["gaps"], "gaps")
    require(seen == set(DOMAINS), "domains: incomplete inventory")
    return len(entries)


def main() -> int:
    try:
        domains = validate_document(json.loads(REGISTER.read_text(encoding="utf-8")))
    except (OSError, json.JSONDecodeError, ContractError) as error:
        print("BLOCKED: Artemis foundation inventory contract rejected: " + type(error).__name__)
        return 1
    print(f"PASS: foundation source-inventory contract ({domains} domains); certification remains BLOCKED")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
