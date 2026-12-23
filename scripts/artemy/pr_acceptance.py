"""Artemy PR assurance: trusted-source, read-only GitHub evidence summary.

Runs only from repository-default-branch workflow. PR descriptions, paths,
reviews and check outputs are untrusted data. No PR checkout or code execution.
The summary is ADVISORY, not a required GitHub branch-protection rule.
"""
from __future__ import annotations
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

REPO = "neptliumtech/neptlium"
SHA = re.compile(r"^[0-9a-f]{40}$")
CHECKS = (
    "retired-auth-contract", "validate-stripe-ingress", "validate-app",
    "validate-canonical-balances", "validate-admin", "validate-web",
    "validate-profile-authority", "validate-legacy-browser-authority",
    "validate-product-family", "CodeQL (actions)",
    "CodeQL (javascript-typescript)", "CodeQL (python)",
)
TRUSTED_CHECK_WORKFLOWS = {
    **{name: ".github/workflows/ci.yml" for name in (
        "validate-stripe-ingress", "validate-app", "validate-canonical-balances",
        "validate-admin", "validate-web", "validate-profile-authority",
        "validate-legacy-browser-authority")},
    "retired-auth-contract": ".github/workflows/auth-reference-audit.yml",
    "validate-product-family": ".github/workflows/product-family-validate.yml",
    **{name: ".github/workflows/codeql.yml" for name in (
        "CodeQL (actions)", "CodeQL (javascript-typescript)", "CodeQL (python)")},
}
CHECK_RUN_PATH = re.compile(
    r"^https://github[.]com/neptliumtech/neptlium/actions/runs/([0-9]{1,20})/job/[0-9]{1,20}$"
)

ROUTINE = ("apps/web/", "apps/docs/", "apps/status/",
           "docs/experience/", "docs/brand/", "docs/research/")
ROUTINE_FILES = ("README.md", "LICENSE", ".github/PULL_REQUEST_TEMPLATE.md")
SENSITIVE_LABELS = (
    ("apps/api/", "API financial and authorization authority"),
    ("apps/treasury/", "treasury operating boundary"),
    ("apps/pay/", "payments and provider interaction"),
    ("apps/admin/", "privileged operator access"),
    ("apps/app/", "authenticated application"),
    ("packages/", "shared code can change protected consumers"),
    ("supabase/", "database, migrations and RLS"),
    (".github/", "review, CI and release protections"),
    ("scripts/", "engineering and privileged automation"),
    ("docs/financial/", "financial control definitions"),
    ("docs/platform/SECURITY", "security policy"),
    ("AGENTS.md", "review and engineering authority"),
)
MAX_ITEMS = 400

def safe(value, maximum=160):
    value = str(value or "")[:maximum]
    return re.sub(r"[^a-zA-Z0-9 ._/@:#-]", "_", value)

def classification(paths):
    if not paths or len(paths) > MAX_ITEMS:
        return True, ["missing, truncated or oversized change inventory"]
    reasons = set()
    for path in paths:
        if not isinstance(path, str) or not path or path.startswith("/") or ".." in path.split("/"):
            reasons.add("invalid or untrusted path")
        elif path in ROUTINE_FILES or any(path.startswith(p) for p in ROUTINE):
            continue
        else:
            match = next((reason for prefix,reason in SENSITIVE_LABELS
                          if path == prefix or path.startswith(prefix)), None)
            reasons.add(match or "unclassified path; conservative sensitivity")
    return bool(reasons), sorted(reasons)

def assess(candidate, policy):
    """Pure evaluation: test without GitHub tokens, runner or network."""
    reasons = []
    repo, pr = candidate.get("repository"), candidate.get("pr")
    base, head = candidate.get("base_sha"), candidate.get("head_sha")
    if repo != REPO or not isinstance(pr, int) or pr < 1 or not SHA.fullmatch(str(base or "")) or not SHA.fullmatch(str(head or "")):
        return {"disposition":"BLOCKED","sensitive":True,"reasons":["invalid repository, PR or source revision"],"checks":{},"codex":"UNAVAILABLE","human":"UNVERIFIED"}
    sensitive, why = classification(candidate.get("paths"))
    observed = candidate.get("checks", [])
    by_name = {}
    for item in observed:
        if not isinstance(item, dict) or item.get("head_sha") != head:
            continue
        name = item.get("name")
        if (name in CHECKS and item.get("app_slug") == "github-actions"
            and item.get("verified_workflow") == TRUSTED_CHECK_WORKFLOWS[name]):
            by_name.setdefault(name, []).append(item)
    check_results = {}
    for name in CHECKS:
        entries = by_name.get(name, [])
        # Duplicate names with contradicting conclusions are not silently reduced to PASS.
        states = {(x.get("status"), x.get("conclusion")) for x in entries}
        if not entries: status = "MISSING"
        elif len(states) != 1 or any(x.get("definition_verified") is not True for x in entries): status = "INCONCLUSIVE"
        else:
            state, conclusion = next(iter(states))
            status = "PASS" if state == "completed" and conclusion == "success" else (
                "PENDING" if state != "completed" else
                "SKIPPED" if conclusion in ("skipped", "neutral") else
                "FAILED" if conclusion in ("failure", "timed_out", "cancelled", "action_required") else "INCONCLUSIVE")
        check_results[name] = status
        if status != "PASS": reasons.append("required check " + name + ": " + status)
    # Codex review identity is an exact, owner-verified login; no substring matching.
    codex_login = policy.get("codex_login")
    codex = "UNAVAILABLE"
    reviews = candidate.get("reviews", [])
    if codex_login:
        matches = [x for x in reviews if x.get("login") == codex_login
                   and x.get("commit_id") == head]
        if matches:
            last = matches[-1]
            codex = "CURRENT_" + str(last.get("state") or "UNKNOWN")
            if last.get("state") not in ("APPROVED",):
                reasons.append("Codex review is not an explicit current clean review")
        else:
            reasons.append("Codex review missing for exact head")
    else:
        reasons.append("Codex reviewer login not verified; integration configuration required")
    comments = candidate.get("codex_comments")
    if comments is None:
        reasons.append("Codex actionable findings not reliably readable")
    elif comments:
        reasons.append("Codex comments require human disposition")
    if codex != "CURRENT_APPROVED":
        if not any("Codex review" in x for x in reasons):
            reasons.append("Codex current clean review unverified")
    author = candidate.get("author")
    # Only latest state per human matters; dismissals/new requests override older approvals.
    latest = {}
    for review in reviews:
        if review.get("type") == "User" and review.get("login") != author:
            latest[review.get("login")] = review
    current_humans = [x.get("login") for x in latest.values()
                      if x.get("state") == "APPROVED" and x.get("commit_id") == head]
    human = "CURRENT" if current_humans else "MISSING_OR_STALE"
    owners = policy.get("sensitive_owner_logins", [])
    if sensitive:
        if not owners:
            reasons.append("sensitive owner identity/team not approved or configured")
        elif not set(current_humans).intersection(set(owners)):
            reasons.append("no current approval from an eligible sensitive owner")
        if not policy.get("codeowner_reviews_enforced"):
            reasons.append("GitHub CODEOWNERS review requirement not verified/enforced")
        if not policy.get("codeowners_present"):
            reasons.append("trusted-main CODEOWNERS file missing")
    if not policy.get("required_reviews_enforced"):
        reasons.append("GitHub required-review and stale dismissal not verified/enforced")
    if not current_humans:
        reasons.append("human approval missing or stale for exact head")
    if not policy.get("required_checks_enforced"):
        reasons.append("GitHub required-status checks not verified/enforced")
    if type(candidate.get("draft")) is not bool:
        reasons.append("draft status unverified")
    if candidate.get("draft"):
        reasons.append("draft PR cannot be accepted")
    if candidate.get("head_sha") == candidate.get("base_sha"):
        reasons.append("head equals base; change evidence incomplete")
    # Human absence is an actionable sign-off step, not evidence failure,
    # but missing owners, Codex or checks still block.
    nonhuman = [x for x in reasons if x != "human approval missing or stale for exact head"
                and x != "draft PR cannot be accepted"]
    if nonhuman: disposition = "BLOCKED"
    elif not current_humans or candidate.get("draft"): disposition = "READY FOR HUMAN SIGN-OFF"
    else: disposition = "CHECKS SATISFIED"
    check_urls = {name: next((x.get("url") for x in by_name.get(name, [])
                               if x.get("url")), None) for name in CHECKS}
    return {"disposition":disposition,"sensitive":sensitive,"sensitivity_reasons":why,
            "reasons":reasons,"checks":check_results,"check_urls":check_urls,
            "changed_paths":candidate.get("paths",[])[:24],
            "codex_findings":(comments or [])[:20],"codex":codex,"human":human,
            "base_sha":base,"head_sha":head,"pr":pr}

class GitHub:
    def __init__(self, token):
        self.token = token
    def get(self, path):
        req = urllib.request.Request("https://api.github.com" + path,
            headers={"Accept":"application/vnd.github+json","Authorization":"Bearer " + self.token,
                     "X-GitHub-Api-Version":"2022-11-28","User-Agent":"neptlium-artemy-read-only"})
        with urllib.request.urlopen(req, timeout=20) as response:
            raw = response.read(1_500_001)
        if len(raw) > 1_500_000:
            raise ValueError("oversized API response")
        return json.loads(raw)
    def pages(self, path, key=None):
        output = []
        for page in range(1, 6):
            separator = "&" if "?" in path else "?"
            result = self.get(path + separator + "per_page=100&page=" + str(page))
            values = result[key] if key else result
            if not isinstance(values, list): raise ValueError("invalid API shape")
            output.extend(values)
            if len(output) > MAX_ITEMS: raise ValueError("truncated evidence")
            if len(values) < 100: return output
        raise ValueError("page limit reached")

def open_main_target(pr, number):
    return (type(pr.get("number")) is int and pr["number"] == number
            and pr.get("state") == "open" and pr.get("merged") is False
            and type(pr.get("draft")) is bool
            and pr.get("base", {}).get("ref") == "main"
            and pr.get("base", {}).get("repo", {}).get("full_name") == REPO)


def workflow_definition_verified(api, root, path, base, head, paths):
    if path in paths:
        return False
    try:
        content = Path(path).read_bytes()
        expected = hashlib.sha1(b"blob " + str(len(content)).encode() + b"\0" + content,
                                usedforsecurity=False).hexdigest()
        for sha in (base, head):
            metadata = api.get(root + "/contents/" + path + "?ref=" + sha)
            if (type(metadata) is not dict or metadata.get("type") != "file"
                    or metadata.get("path") != path or metadata.get("sha") != expected):
                return False
        return True
    except (OSError, ValueError):
        return False


def changed_paths(files):
    paths = []
    for file in files:
        paths.append(file.get("filename"))
        if file.get("status") == "renamed":
            previous = file.get("previous_filename")
            if not isinstance(previous, str) or not previous:
                raise ValueError("renamed path missing its previous name")
            paths.append(previous)
    return paths


def collect(api, number, policy):
    root = "/repos/" + REPO
    p = api.get(root + "/pulls/" + str(number))
    if not open_main_target(p, number):
        raise ValueError("invalid canonical open main PR")
    head = p.get("head",{}).get("sha")
    base = p.get("base",{}).get("sha")
    if not SHA.fullmatch(str(head or "")) or not SHA.fullmatch(str(base or "")):
        raise ValueError("invalid PR source revision")
    files = api.pages(root + "/pulls/" + str(number) + "/files")
    paths = changed_paths(files)
    checks = api.pages(root + "/commits/" + head + "/check-runs", key="check_runs")
    # A PR can create a check with the same display name using a malicious
    # workflow. Trust the workflow run's official GitHub metadata, never the
    # check name, details URL, or a file in PR-controlled source by itself.
    runs, verified_definitions = {}, {}
    trusted_checks = []
    for item in checks:
        details = str(item.get("details_url") or item.get("html_url") or "")
        match = CHECK_RUN_PATH.fullmatch(details)
        workflow_path = None
        if match and item.get("app",{}).get("slug") == "github-actions":
            run_id = int(match.group(1))
            if run_id not in runs:
                runs[run_id] = api.get(root + "/actions/runs/" + str(run_id))
            run = runs[run_id]
            reported_path = str(run.get("path") or "").split("@",1)[0]
            if (run.get("head_sha") == head and
                run.get("repository",{}).get("full_name") == REPO and
                run.get("event") in ("pull_request", "push") and
                reported_path == TRUSTED_CHECK_WORKFLOWS.get(item.get("name"))):
                workflow_path = reported_path
                if workflow_path not in verified_definitions:
                    verified_definitions[workflow_path] = workflow_definition_verified(api, root, workflow_path, base, head, paths)
        trusted_checks.append({"name":item.get("name"),"status":item.get("status"),
                               "conclusion":item.get("conclusion"),
                               "head_sha":item.get("head_sha"),
                               "app_slug":item.get("app",{}).get("slug"),
                               "verified_workflow":workflow_path,
                               "definition_verified":verified_definitions.get(workflow_path, False),
                               "url":item.get("html_url")})
    reviews = api.pages(root + "/pulls/" + str(number) + "/reviews")
    identity = policy.get("codex_login")
    comments = None
    if identity:
        raw_comments = api.pages(root + "/pulls/" + str(number) + "/comments")
        comments = [{"path":safe(x.get("path")), "line":x.get("line")}
                    for x in raw_comments if x.get("user",{}).get("login") == identity
                    and x.get("commit_id") == head]
    current = api.get(root + "/pulls/" + str(number))
    if (not open_main_target(current, number) or current.get("head",{}).get("sha") != head or
        current.get("base",{}).get("sha") != base or current["draft"] != p["draft"]):
        raise ValueError("PR source changed during evidence collection")
    return {"repository":REPO,"pr":number,"base_sha":base,"head_sha":head,
            "draft":p.get("draft"),"author":p.get("user",{}).get("login"),
            "paths":paths,
            "checks":trusted_checks,
            "reviews":[{"login":x.get("user",{}).get("login"),
                        "type":x.get("user",{}).get("type"),"state":x.get("state"),
                        "commit_id":x.get("commit_id")} for x in reviews],
            "codex_comments":comments}

def render(result):
    a = ["## Artemy — exact-source PR acceptance", "",
         "**Disposition: " + result["disposition"] + "**", "",
         "Repository: `" + REPO + "` | PR #" + str(result.get("pr","?")),
         "Base: `" + str(result.get("base_sha","unavailable")) + "`",
         "Head: `" + str(result.get("head_sha","unavailable")) + "`",
         "Classification: **" + ("SENSITIVE" if result.get("sensitive") else "ROUTINE") + "**",
         ""]
    if result.get("sensitivity_reasons"):
        a.extend(["Reasons: " + ", ".join(map(safe,result["sensitivity_reasons"])), ""])
    a.extend(["| Required check | Exact-head result |","|---|---|"])
    for k,v in result.get("checks",{}).items():
        url = result.get("check_urls",{}).get(k)
        label = "[" + safe(k) + "](" + url + ")" if isinstance(url,str) and url.startswith("https://github.com/") else safe(k)
        a.append("| " + label + " | " + safe(v) + " |")
    a.extend(["", "### Changed surfaces"])
    a += ["- " + safe(x,180) for x in result.get("changed_paths",[])[:24]] or ["- Unavailable."]
    a.extend(["", "### Codex findings (untrusted summaries, inspect the PR comments)"])
    a += ["- " + safe(x.get("path"),130) + ":" + safe(x.get("line"))
          for x in result.get("codex_findings",[])[:20]] or ["- No reliably exposed inline findings."]
    a.extend(["", "Codex: " + safe(result.get("codex","UNVERIFIED")),
              "Human approval: " + safe(result.get("human","UNVERIFIED")),
              "", "### Unresolved requirements"])
    a += ["- " + safe(x,250) for x in result.get("reasons",[])] or ["- None recorded."]
    a += ["", "_Advisory, not a GitHub branch-protection or human merge approval. PR-controlled code is never executed in this report job._"]
    return "\n".join(a) + "\n"

def protected_review_policy(api):
    """Fail closed unless effective active rulesets protect main against stale approvals."""
    settings = {"required_reviews_enforced":False, "required_checks_enforced":False,
                "codeowner_reviews_enforced":False, "codeowners_present":False}
    try:
        # GitHub resolves organization conditions, exclusions and active mode
        # for this exact branch. Raw ruleset names or includes are insufficient.
        rules = api.pages("/repos/" + REPO + "/rules/branches/main")
        enforced_checks = set()
        for rule in rules:
            params = rule.get("parameters") or {}
            if rule.get("type") == "pull_request":
                count = params.get("required_approving_review_count")
                if type(count) is int and count >= 1 and params.get("dismiss_stale_reviews_on_push") is True:
                    settings["required_reviews_enforced"] = True
                    if params.get("require_code_owner_review") is True:
                        settings["codeowner_reviews_enforced"] = True
            elif rule.get("type") == "required_status_checks":
                enforced_checks.update(x.get("context") for x in params.get("required_status_checks", []))
        settings["required_checks_enforced"] = set(CHECKS).issubset(enforced_checks)
        for path in (".github/CODEOWNERS", "docs/CODEOWNERS", "CODEOWNERS"):
            try:
                file=api.get("/repos/"+REPO+"/contents/"+path+"?ref=main")
                if file.get("type")=="file" and int(file.get("size",0))>0:
                    settings["codeowners_present"]=True
                    break
            except urllib.error.HTTPError as error:
                if error.code != 404:
                    raise
    except (ValueError,KeyError,TypeError,urllib.error.URLError):
        pass
    return settings

def lookup_rows(api, path, cap):
    rows = api.get(path)
    if type(rows) is not list or len(rows) > cap or any(type(row) is not dict for row in rows):
        raise ValueError("invalid target lookup response")
    return rows


def canonical_target_rows(rows):
    return [row for row in rows if row.get("state") == "open"
            and row.get("base", {}).get("ref") == "main"
            and row.get("base", {}).get("repo", {}).get("full_name") == REPO
            and type(row.get("number")) is int and row["number"] > 0]


def originating_head(row, repository, branch):
    head = row.get("head") or {}
    return ((not repository or (head.get("repo") or {}).get("full_name") == repository)
            and (not branch or head.get("ref") == branch))


def numbers_for_event(api, event):
    root = "/repos/" + REPO
    if event.get("workflow_run"):
        run = event["workflow_run"]
        is_signal = run.get("name") == "Artemy PR activity signal"
        if is_signal and (run.get("event") not in ("pull_request", "pull_request_review") or
                          run.get("path") != ".github/workflows/artemy-pr-signal.yml"):
            return []
        head_repo = (run.get("head_repository") or {}).get("full_name")
        prs = run.get("pull_requests") or []
        numbers = sorted({pr["number"] for pr in prs if isinstance(pr, dict)
                          and type(pr.get("number")) is int and pr["number"] > 0})
        if numbers:
            return numbers[:10]

        sha, branch = run.get("head_sha"), run.get("head_branch")
        if SHA.fullmatch(str(sha or "")):
            try:
                matches = canonical_target_rows(lookup_rows(api, root + f"/commits/{sha}/pulls?per_page=10", 10))
            except urllib.error.HTTPError as exc:
                if not is_signal or exc.code not in (404, 422):
                    raise
            else:
                matches = [row for row in matches if originating_head(row, head_repo, branch)]
                if matches:
                    return [row["number"] for row in matches]

        if (isinstance(head_repo, str) and
                re.fullmatch(r"[A-Za-z0-9-]{1,39}/[A-Za-z0-9_.-]{1,100}", head_repo)
                and isinstance(branch, str) and 0 < len(branch) <= 255):
            query = urllib.parse.urlencode({"state": "open", "base": "main",
                                            "head": head_repo.split("/", 1)[0] + ":" + branch, "per_page": 10})
            matches = canonical_target_rows(lookup_rows(api, root + "/pulls?" + query, 10))
            return [row["number"] for row in matches
                    if ((row.get("head") or {}).get("repo") or {}).get("full_name") == head_repo
                    and (row.get("head") or {}).get("ref") == branch]
        return []
    if "inputs" in event:
        inputs = event["inputs"] or {}
        target = inputs.get("pr_number") or ""
        if target:
            if not isinstance(target, str) or not re.fullmatch(r"[1-9][0-9]{0,9}", target):
                raise ValueError("invalid manual PR number")
            return [int(target)]
    if event.get("pull_request"):
        # PR and review events are advisory signals only through workflow_run.
        return []
    inventory = root + "/pulls?state=open&base=main&sort=updated&direction=desc&per_page=40"
    return [row["number"] for row in canonical_target_rows(lookup_rows(api, inventory, 40))]


def main():
    try:
        event_path = os.environ["GITHUB_EVENT_PATH"]
        with open(event_path, encoding="utf8") as stream: event=json.load(stream)
        token=os.environ["GH_TOKEN"]
        api=GitHub(token)
        numbers=numbers_for_event(api,event)
        if event.get("workflow_run") and not numbers:
            notice = ("Artemy advisory unresolved: no canonical open main PR could be routed "
                      "from this completion. Scheduled reconciliation covers the latest 40 open main PRs.")
            print(notice)
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf8") as out:
                out.write(notice + "\n")
        if not numbers:
            return 0
        policy={"codex_login":os.environ.get("ARTEMY_CODEX_LOGIN") or None,
                "sensitive_owner_logins":[x.strip() for x in
                  os.environ.get("ARTEMY_SENSITIVE_OWNERS","").split(",") if x.strip()],
                **protected_review_policy(api)}
        for number in numbers:
            try:
                report=render(assess(collect(api,number,policy),policy))
            except (ValueError,KeyError,urllib.error.URLError,TimeoutError) as exc:
                report=render({"disposition":"BLOCKED","pr":number,"sensitive":True,
                    "reasons":["GitHub evidence unavailable or malformed: " + type(exc).__name__]})
            print(report)
            with open(os.environ["GITHUB_STEP_SUMMARY"],"a",encoding="utf8") as out:
                out.write(report+"\n---\n")
    except Exception as exc:
        print("Artemy evidence collection blocked:",type(exc).__name__,file=sys.stderr)
        return 1
    return 0

if __name__=="__main__":
    sys.exit(main())
