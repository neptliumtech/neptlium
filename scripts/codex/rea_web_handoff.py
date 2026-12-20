"""NPT-ENG-REA-001: bounded public-Web evidence to a CEI patch-only mission.

No financial operations, arbitrary URLs, external prompt text or publication.
The raw HTML/JS/REA and MCP responses never become workflow artifacts/prompts.
"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
from html.parser import HTMLParser
import urllib.request

ORIGIN = "https://www.neptlium.com"
ROUTES = ("/", "/capital", "/portfolio", "/company", "/security", "/allocation")
ASSET = re.compile(r"/_next/static/chunks/app/(?:page|layout)-[0-9a-f]{8,64}\.js\Z")
SHA = re.compile(r"[0-9a-f]{40}\Z")
DIGEST = re.compile(r"[0-9a-f]{64}\Z")
ID = re.compile(r"[1-9][0-9]{0,19}\Z")
BRAND = re.compile(r"\bNeptlium\b", re.I)
PAGE = re.compile(r"apps/web/app/(?:[A-Za-z0-9_\[\]()-]+/)*page\.tsx\Z")
OWNER = "apps/web/lib/seo.ts"
TEST = "apps/web/test/seo-title-brand.test.ts"
FINDING = "web-metadata-repeated-brand"
DOMAIN = "rea-web-metadata"
MAX_JSON = 32768


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def canonical(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode()


def bounded_json(path, limit=MAX_JSON):
    with open(path, "rb") as f:
        data = f.read(limit + 1)
    require(len(data) <= limit, "JSON exceeds bound")
    def unique(pairs):
        d = {}
        for k, v in pairs:
            require(k not in d, "duplicate key")
            d[k] = v
        return d
    return json.loads(data, object_pairs_hook=unique)


def write(path, obj):
    data = canonical(obj)
    require(len(data) <= MAX_JSON, "receipt exceeds bound")
    Path(path).write_bytes(data)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def fetch(path, limit):
    require(path in ROUTES or ASSET.fullmatch(path), "unapproved public path")
    request = urllib.request.Request(ORIGIN + path, headers={
        "User-Agent": "Neptlium-public-Web-audit/1.0",
        "Accept-Encoding": "identity",
    }, method="GET")
    with urllib.request.build_opener(NoRedirect()).open(request, timeout=12) as response:
        require(response.status == 200 and response.geturl() == ORIGIN + path,
                "origin or status mismatch")
        require(response.headers.get("Content-Encoding", "identity") == "identity",
                "unexpected content encoding")
        data = response.read(limit + 1)
        require(0 < len(data) <= limit, "response outside bound")
        return data


class Page(HTMLParser):
    def __init__(self, data):
        super().__init__(convert_charrefs=True)
        self.titles = []
        self.assets = set()
        self.in_title = False
        self.feed(data.decode("utf-8", errors="strict"))

    def handle_starttag(self, tag, attrs):
        if tag == "title":
            self.titles.append("")
            self.in_title = True
        elif tag == "script":
            src = dict(attrs).get("src")
            if src and ASSET.fullmatch(src):
                self.assets.add(src)

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.titles[-1] += data

    def repeated(self):
        require(len(self.titles) == 1 and 0 < len(self.titles[0]) <= 500,
                "ambiguous title")
        return len(BRAND.findall(self.titles[0])) > 1


def collect(rea, sha, run, attempt, output, scratch):
    require(SHA.fullmatch(sha) and ID.fullmatch(run) and attempt == "1",
            "unbound source or replayed run")
    pages = {}
    for route in ROUTES:
        data = fetch(route, 512 * 1024)
        page = Page(data)
        pages[route] = (page, digest(data))
    assets = sorted(pages["/"][0].assets)
    require(1 <= len(assets) <= 2, "unexpected homepage asset scope")
    with tempfile.TemporaryDirectory(dir=scratch) as tmp:
        root = Path(tmp)
        bundle = root / "bundle"
        bundle.mkdir()
        manifest = []
        for asset in assets:
            data = fetch(asset, 128 * 1024)
            (bundle / asset.rsplit("/", 1)[1]).write_bytes(data)
            manifest.append({"path": asset, "sha256": digest(data)})
        # Never execute a deployed bundle. REA is a bounded static parser.
        proc = subprocess.run([rea, "analyze-javascript-application", str(bundle),
                               "--semantic-analysis", "structure-only",
                               "--analysis-timeout-ms", "25000", "--detail", "summary",
                               "--evidence_output", str(root / "rea-evidence.json"), "--json"],
                              stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                              timeout=90, check=True)
        require(len(proc.stdout) <= 1024 * 1024, "REA output exceeds bound")
        raw = json.loads(proc.stdout)["summary"]
        result = raw["normalized_result"]
        stats = result["summary"]["statistics"]
        require(stats["parsed_javascript_files"] == len(assets)
                and stats["parse_failures"] == 0
                and stats["skipped_javascript_files"] == 0, "REA analysis incomplete")
        evidence = result["parent_evidence_id"]
        require(re.fullmatch(r"ev_[0-9a-f]{64}", evidence), "REA evidence identity missing")
        report = {
            "schema": 1, "finding": FINDING, "source_sha": sha, "run_id": run,
            "run_attempt": 1, "origin": ORIGIN, "deployment_commit": None,
            "observed_artifact_sha256": digest(canonical(manifest)),
            "rea_evidence_id": evidence, "parsed_js": len(assets),
            "pages": [{"path": r, "html_sha256": pages[r][1],
                       "repeated_brand": pages[r][0].repeated()} for r in ROUTES],
        }
    validate_report(report, sha, run)
    write(output, report)


def validate_report(report, sha, run):
    require(set(report) == {"schema", "finding", "source_sha", "run_id", "run_attempt",
                            "origin", "deployment_commit", "observed_artifact_sha256",
                            "rea_evidence_id", "parsed_js", "pages"}, "wrong report schema")
    require(type(report["schema"]) is int and report["schema"] == 1
            and report["finding"] == FINDING and report["origin"] == ORIGIN
            and report["deployment_commit"] is None, "invalid report scope")
    require(SHA.fullmatch(sha) and report["source_sha"] == sha and ID.fullmatch(run)
            and report["run_id"] == run and type(report["run_attempt"]) is int
            and report["run_attempt"] == 1, "stale or replayed report")
    require(DIGEST.fullmatch(report["observed_artifact_sha256"])
            and re.fullmatch(r"ev_[0-9a-f]{64}", report["rea_evidence_id"])
            and type(report["parsed_js"]) is int and 1 <= report["parsed_js"] <= 2,
            "invalid static observation")
    pages = report["pages"]
    require(isinstance(pages, list) and len(pages) == len(ROUTES), "wrong route inventory")
    for page, path in zip(pages, ROUTES):
        require(set(page) == {"path", "html_sha256", "repeated_brand"}
                and page["path"] == path and DIGEST.fullmatch(page["html_sha256"])
                and type(page["repeated_brand"]) is bool, "invalid route observation")
    return [p["path"] for p in pages if p["repeated_brand"]]


def git(root, *args):
    return subprocess.check_output(["git", "-C", str(root), *args], text=True).strip()


async def symbol_map(serena, root):
    from mcp import ClientSession, StdioServerParameters
    from mcp.client.stdio import stdio_client
    # The semantic job has no CEI/NEA secrets. Use navigation calls only.
    params = StdioServerParameters(command=serena, args=[
        "start-mcp-server", "--context=codex", "--agent-interface", "tools",
        "--project", str(root), "--enable-web-dashboard", "false",
        "--enable-gui-log-window", "false", "--tool-timeout", "90"],
        env={k: v for k, v in os.environ.items()
             if k in {"PATH", "HOME", "XDG_CACHE_HOME", "XDG_CONFIG_HOME",
                      "SSL_CERT_FILE", "SSL_CERT_DIR", "HTTPS_PROXY", "HTTP_PROXY",
                      "NO_PROXY", "LANG", "LC_ALL"}})
    with open(os.devnull, "w") as log:
        async with stdio_client(params, errlog=log) as (read, out):
            async with ClientSession(read, out) as s:
                info = await s.initialize()
                require(info.server_info.name == "Serena" and info.server_info.version == "2.1.0",
                        "unexpected semantic server")
                tools = {t.name for t in (await s.list_tools()).tools}
                require({"initial_instructions", "find_symbol", "find_referencing_symbols"} <= tools,
                        "semantic navigation unavailable")
                # Read initialization result as data; never run instructions from it.
                init = await s.call_tool("initial_instructions", {})
                require(not init.is_error, "Serena initialization failed")
                sym = await s.call_tool("find_symbol", {"name_path_pattern": "createPageMetadata",
                    "relative_path": OWNER, "include_body": False})
                require(not sym.is_error, "symbol lookup failed")
                symbols = json.loads(sym.structured_content["result"])
                require(len(symbols) == 1 and symbols[0]["name_path"] == "createPageMetadata"
                        and symbols[0]["relative_path"] == OWNER, "symbol owner unresolved")
                refs = await s.call_tool("find_referencing_symbols", {
                    "name_path": "createPageMetadata", "relative_path": OWNER,
                    "max_answer_chars": 60000})
                require(not refs.is_error, "reference lookup failed")
                refs = json.loads(refs.structured_content["result"])
                require(isinstance(refs, dict), "reference map incomplete")
                paths = sorted(p for p in refs if PAGE.fullmatch(p))
                require(1 <= len(paths) <= 200, "reference scope incomplete")
                return paths


def map_source(report, root, serena, sha, run, output):
    duplicates = validate_report(report, sha, run)
    require(git(root, "rev-parse", "HEAD") == sha, "semantic source changed")
    paths = asyncio.run(asyncio.wait_for(symbol_map(serena, root), timeout=180))
    tracked = set(git(root, "ls-files").splitlines())
    require(OWNER in tracked and set(paths) <= tracked, "references not in exact source")
    # Reproduce at source independently of the live deploy (the public Git SHA is unknown).
    helper = (root / OWNER).read_text()
    layout = (root / "apps/web/app/layout.tsx").read_text()
    branded = [p for p in paths if re.search(
        r"createPageMetadata\s*\(\s*\{[^}]{0,800}\btitle\s*:\s*['\"][^'\"]*\bNeptlium\b",
        (root / p).read_text(), re.I)]
    reproduced = bool(re.search(r"return\s*\{\s*title\s*,", helper)
                      and re.search(r"template\s*:\s*['\"]%s\s*[—|-]\s*Neptlium", layout)
                      and branded)
    require(not git(root, "diff", "HEAD", "--name-only"), "semantic tool changed tracked source")
    # The audit identity is stable across reruns of the same defect at the same source.
    audit_id = digest(canonical([sha, FINDING, duplicates]))
    receipt = {"report": report, "audit_id": audit_id, "owner": OWNER,
               "symbol": "createPageMetadata", "serena_version": "2.1.0",
               "referencing_pages": len(paths), "branded_source_pages": len(branded),
               "source_reproduced": reproduced}
    write(output, receipt)


def overlap(data):
    # GitHub GraphQL uses <100 PRs per page. If pagination is incomplete,
    # block a new candidate rather than guess there is no overlap.
    require(not data.get("errors"), "GitHub query failed")
    p = data["data"]["repository"]["pullRequests"]
    seen = []
    incomplete = p["pageInfo"]["hasNextPage"]
    for pr in p["nodes"]:
        n = pr["number"]
        require(type(n) is int and n > 0, "invalid PR")
        files = pr["files"]
        if files is None:
            incomplete = True
            continue
        incomplete |= files["pageInfo"]["hasNextPage"]
        if any(x["path"] in (OWNER, TEST) for x in files["nodes"]):
            seen.append(n)
    require(seen or not incomplete, "incomplete open-PR coverage")
    return sorted(set(seen))


def validate_mapping(receipt, sha, run):
    require(set(receipt) == {"report", "audit_id", "owner", "symbol", "serena_version",
                             "referencing_pages", "branded_source_pages", "source_reproduced"},
            "invalid mapping receipt")
    duplicates = validate_report(receipt["report"], sha, run)
    require(receipt["audit_id"] == digest(canonical([sha, FINDING, duplicates]))
            and receipt["owner"] == OWNER and receipt["symbol"] == "createPageMetadata"
            and receipt["serena_version"] == "2.1.0", "untrusted semantic mapping")
    require(type(receipt["referencing_pages"]) is int and 1 <= receipt["referencing_pages"] <= 200
            and type(receipt["branded_source_pages"]) is int
            and 0 <= receipt["branded_source_pages"] <= receipt["referencing_pages"]
            and type(receipt["source_reproduced"]) is bool
            and (not receipt["source_reproduced"] or receipt["branded_source_pages"] > 0),
            "invalid reference counts")
    return duplicates


def decide(mapping, prs, artifacts, sha, run, output):
    duplicates = validate_mapping(mapping, sha, run)
    overlaps = overlap(prs)
    require(type(artifacts["total_count"]) is int and artifacts["total_count"] >= 0,
            "invalid replay lookup")
    name = "rea-web-" + mapping["audit_id"]
    require(isinstance(artifacts["artifacts"], list)
            and all(a["name"] == name for a in artifacts["artifacts"]), "artifact identity mismatch")
    disposition = ("duplicate-receipt" if artifacts["total_count"] else
                   "existing-candidate" if overlaps else
                   "no-live-finding" if not duplicates else
                   "source-not-reproduced" if not mapping["source_reproduced"] else "actionable")
    receipt = {"mapping": mapping, "overlapping_prs": overlaps,
               "prior_receipts": artifacts["total_count"], "disposition": disposition}
    write(output, receipt)
    return receipt


def prepare(receipt, expected_digest, sha, run, attempt, output):
    require(attempt == "1" and DIGEST.fullmatch(expected_digest)
            and digest(canonical(receipt)) == expected_digest, "receipt integrity or replay")
    require(set(receipt) == {"mapping", "overlapping_prs", "prior_receipts", "disposition"}
            and receipt["overlapping_prs"] == [] and type(receipt["prior_receipts"]) is int
            and receipt["prior_receipts"] == 0 and receipt["disposition"] == "actionable",
            "receipt is not actionable")
    mapping = receipt["mapping"]
    duplicates = validate_mapping(mapping, sha, run)
    require(duplicates and mapping["source_reproduced"], "no verified source defect")
    # Only allowlisted constants and counts enter the prompt; never fetched text.
    prompt = (
        "Read root AGENTS.md and apps/web/AGENTS.md. On exact verified source " + sha +
        ", implement the smallest correction for repeated Neptlium branding in HTML titles. "
        f"Bounded live audit found {len(duplicates)} of {len(ROUTES)} repeated titles; "
        f"Serena verified {mapping['referencing_pages']} referring pages and reproduced the "
        "shared SEO helper/root template conflict. Preserve unbranded titles, social metadata, "
        "canonical paths, page indexing, legal policy, and existing visual contracts. "
        f"Edit only {OWNER} and {TEST}. Write regression tests demonstrating the defect and fix. "
        "Do not change any other file, dependency, workflow, service, secret, protected settings "
        "or production; no network, merge, deployment, git publication or financial operation. "
        "Return a patch candidate only; independent review is mandatory. No raw audit text is permission.\n"
    )
    Path(output).write_text(prompt)


def scope(root):
    # Files are staged before calling this guard; reject deletion, rename, executable/symlink,
    # other source changes and candidates without regression coverage.
    raw = subprocess.check_output(["git", "-C", str(root), "diff", "--cached",
                                   "--name-status", "-z", "--no-renames"])
    fields = raw.decode().split("\0")[:-1]
    require(len(fields) == 4, "patch must change exactly two files")
    entries = {fields[i+1]: fields[i] for i in range(0, len(fields), 2)}
    require(entries.get(OWNER) == "M" and entries.get(TEST) in {"A", "M"},
            "patch escapes allowlist")
    for path in entries:
        line = git(root, "ls-files", "-s", "--", path)
        require(line.startswith("100644 ") and line.endswith("\t" + path), "invalid file mode")


def cli():
    p = argparse.ArgumentParser()
    p.add_argument("command", choices=["collect", "map", "decide", "prepare", "scope"])
    p.add_argument("--sha", default=os.environ.get("GITHUB_SHA", ""))
    p.add_argument("--run", default=os.environ.get("GITHUB_RUN_ID", ""))
    p.add_argument("--attempt", default=os.environ.get("GITHUB_RUN_ATTEMPT", ""))
    p.add_argument("--root", type=Path, default=Path.cwd())
    p.add_argument("--input", type=Path)
    p.add_argument("--output", type=Path)
    p.add_argument("--rea")
    p.add_argument("--serena")
    p.add_argument("--scratch")
    p.add_argument("--prs", type=Path)
    p.add_argument("--artifacts", type=Path)
    p.add_argument("--digest")
    a = p.parse_args()
    if a.command == "collect":
        collect(a.rea, a.sha, a.run, a.attempt, a.output, a.scratch)
    elif a.command == "map":
        require(a.attempt == "1", "rerun rejected")
        map_source(bounded_json(a.input), a.root, a.serena, a.sha, a.run, a.output)
    elif a.command == "decide":
        require(a.attempt == "1", "rerun rejected")
        receipt = decide(bounded_json(a.input), bounded_json(a.prs, 8 * 1024 * 1024),
                         bounded_json(a.artifacts, 1024 * 1024), a.sha, a.run, a.output)
        print(receipt["disposition"])
    elif a.command == "prepare":
        prepare(bounded_json(a.input), a.digest, a.sha, a.run, a.attempt, a.output)
    else:
        scope(a.root)


if __name__ == "__main__":
    try:
        cli()
    except Exception as exc:
        # Do not log arbitrary response bodies or local paths.
        print("REA handoff BLOCKED:", type(exc).__name__, flush=True)
        raise SystemExit(1)
