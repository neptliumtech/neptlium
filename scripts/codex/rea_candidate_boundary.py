"""Offline execution boundary for the REA Web candidate; never execute it on the runner."""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import resource
import stat
import shutil
import subprocess
import tempfile
import uuid
import re

from rea_title_contract import (AFFECTED, ROUTES, REGRESSION, CHECKS, exact_helper, expectations,
                                read_regular, verify_render)

# Verified upstream official Node linux/amd64 manifest, not a mutable tag.
NODE = "docker.io/library/node@sha256:0925478b811e8890f5508ad2a75135933310effd45492696ecf7c111c8339d02"
OWNER = "apps/web/lib/seo.ts"
TEST = "apps/web/test/seo-title-brand.test.ts"
MAX_LOG = 16 * 1024 * 1024
PNPM = "/tools/node_modules/.bin/pnpm"

def require(ok, message):
    if not ok:
        raise ValueError(message)

def command(*args):
    return subprocess.check_output(args, text=True).strip()

def sha(path, limit=2_000_000):
    return hashlib.sha256(read_regular(path.parent, path.name, limit)).hexdigest()

def tracked_snapshot(root, tree, work):
    # Bind the tested tree to immutable Git blob IDs; never follow a replacement symlink.
    raw=subprocess.check_output(["git","-C",str(root),"ls-tree","-r","-z",tree])
    for entry in raw.split(b"\0"):
        if not entry:
            continue
        meta, name=entry.split(b"\t",1)
        mode, kind, oid=meta.decode().split()
        p=work/os.fsdecode(name)
        require(p.parent.resolve().is_relative_to(work.resolve()), "tracked path escapes stage")
        st=p.lstat()
        if mode=="120000":
            require(stat.S_ISLNK(st.st_mode),"tracked symlink replaced")
            data=os.fsencode(os.readlink(p))
            computed=hashlib.sha1(b"blob "+str(len(data)).encode()+b"\0"+data).hexdigest()
        else:
            require(kind=="blob" and stat.S_ISREG(st.st_mode) and
                    bool(st.st_mode & 0o111)==(mode=="100755"),"tracked file type changed")
            digest=hashlib.sha1(b"blob "+str(st.st_size).encode()+b"\0")
            digest.update(read_regular(work, os.fsdecode(name), 64*1024*1024, allow_empty=True))
            computed=digest.hexdigest()
        require(computed==oid,"tracked source diverged from exact tree")

def synthetic_git(root, work, tree):
    """Provide only the exact tree for Git-aware tests, without runner history or config."""
    require(re.fullmatch(r"[0-9a-f]{40}",tree), "invalid Git tree identity")
    meta=work/".git"
    require(not meta.is_symlink(), "symlinked Git metadata")
    if meta.exists():
        require(meta.is_dir(), "invalid Git metadata")
        shutil.rmtree(meta)
    env={"PATH":os.defpath,"HOME":str(work),"GIT_CONFIG_NOSYSTEM":"1",
         "GIT_CONFIG_GLOBAL":"/dev/null","GIT_AUTHOR_NAME":"REA fixture",
         "GIT_AUTHOR_EMAIL":"fixture@invalid.example","GIT_COMMITTER_NAME":"REA fixture",
         "GIT_COMMITTER_EMAIL":"fixture@invalid.example"}
    def git(*args, **kwargs):
        return subprocess.run(["git","-C",str(work),*args],env=env,check=True,**kwargs)
    git("init","--quiet","--template=","--initial-branch=fixture")
    with tempfile.TemporaryFile() as pack:
        subprocess.run(["git","-C",str(root),"pack-objects","--stdout","--revs","--no-reuse-delta"],
                       input=(tree+"\n").encode(),stdout=pack,check=True,timeout=180)
        pack.seek(0)
        git("index-pack","--stdin",stdin=pack,stdout=subprocess.DEVNULL,timeout=180)
    git("read-tree",tree)
    commit=git("commit-tree",tree,"-m","Isolated exact-tree fixture",stdout=subprocess.PIPE).stdout.decode().strip()
    git("update-ref","refs/heads/fixture",commit)
    require(git("rev-parse","HEAD^{tree}",stdout=subprocess.PIPE).stdout.decode().strip()==tree,
            "isolated Git tree diverged")
    require(not git("remote",stdout=subprocess.PIPE).stdout, "isolated Git remote exists")

def mount(path, target, readonly=False):
    require(not path.is_symlink(), "symlinked mount")
    p = str(path.resolve(strict=True))
    require("," not in p and "\n" not in p, "invalid mount")
    return ["--mount", f"type=bind,source={p},target={target}" + (",readonly" if readonly else "")]

def docker_args(name, work, tools, network, tools_readonly=True, work_readonly=True, outputs=(), file_limit=None):
    require(network in ("none", "bridge"), "unapproved network")
    require(os.getuid() > 0 and os.getgid() > 0, "non-root runner required")
    return ["docker", "run", "--rm", "--name", name, "--platform", "linux/amd64",
            "--pull", "never", "--network", network, "--read-only",
            "--cap-drop", "ALL", "--security-opt", "no-new-privileges=true",
            "--user", f"{os.getuid()}:{os.getgid()}", "--pids-limit", "512",
            "--memory", "6g", "--cpus", "3", "--tmpfs", "/tmp:rw,nosuid,nodev,size=2g",
            "--workdir", "/work"] + mount(work, "/work", work_readonly) + mount(tools, "/tools", tools_readonly) + [arg for path, target in outputs for arg in mount(path,target)] + (["--ulimit", f"fsize={file_limit}:{file_limit}"] if file_limit else []) + [
            "--entrypoint", "/usr/bin/env", NODE, "-i", "HOME=/tmp",
            "PATH=/tools/node_modules/.bin:/usr/local/bin:/usr/bin:/bin",
            "CI=true", "GIT_OPTIONAL_LOCKS=0", "GIT_CONFIG_NOSYSTEM=1", "GIT_CONFIG_GLOBAL=/dev/null",
            "NEXT_TELEMETRY_DISABLED=1", "NPM_CONFIG_AUDIT=false",
            "NPM_CONFIG_FUND=false", "NPM_CONFIG_REGISTRY=https://registry.npmjs.org"]

def box_result(work, tools, args, *, network="none", tools_readonly=True,
               work_readonly=True, outputs=(), timeout=600, limit=MAX_LOG, file_limit=None, merge_stderr=False):
    # A new container and separate stdout per command; never echo untrusted logs.
    name = "rea-box-" + uuid.uuid4().hex
    def cap():
        resource.setrlimit(resource.RLIMIT_FSIZE, (limit, limit))
    with tempfile.TemporaryFile() as log:
        try:
            p = subprocess.run(docker_args(name, work, tools, network, tools_readonly,
                                           work_readonly, outputs, file_limit) + args,
                               stdout=log, stderr=subprocess.STDOUT if merge_stderr else subprocess.DEVNULL, timeout=timeout, preexec_fn=cap)
            require(log.tell() < limit, "container output limit")
            log.seek(0)
            return p.returncode, log.read(limit)
        finally:
            subprocess.run(["docker", "rm", "-f", name], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                           timeout=20, check=False)

def safe_failure(log):
    # Diagnostic output is never executed or interpreted as workflow commands.
    lines=log.decode("utf-8",errors="replace").splitlines()
    errors=[line for line in lines if re.search(r"error TS\d+|EROFS|EACCES|EPERM|read-only file system|permission denied",line,re.I)]
    for line in list(dict.fromkeys(errors[:8]+lines[-12:])):
        print("REA container diagnostic:",ascii(line[:250]))

def run_box(work, tools, args, **kwargs):
    code, log=box_result(work,tools,args,merge_stderr=True,**kwargs)
    if code!=0:
        safe_failure(log)
    return code

def rea_static(work, tools):
    # Trusted fetch happened outside; REA can only read bundles and locked tools.
    # Sidecar is ephemeral inside the container, never a host-visible path.
    pull()
    script = """
set -eu
cd /tmp
/tools/node_modules/.bin/rea-agents analyze-javascript-application /work --semantic-analysis structure-only --analysis-timeout-ms 25000 --detail summary --evidence_output /tmp/rea-evidence.json --json > /tmp/rea-stdout
test -f /tmp/rea-evidence.json && test ! -L /tmp/rea-evidence.json
test "$(wc -c < /tmp/rea-evidence.json)" -gt 0
test "$(wc -c < /tmp/rea-evidence.json)" -le 1048576
cat /tmp/rea-stdout
"""
    code, payload = box_result(work, tools, ["sh","-c",script], timeout=90,
                               limit=1024*1024, file_limit=1024*1024)
    require(code==0, "isolated REA analysis failed")
    return payload

# A non-secret canary verifies that sandbox config is actually effective on the runner.
PROBE = """const fs=require('node:fs'),os=require('node:os'),net=require('node:net');
if(process.getuid()===0||process.env.GITHUB_TOKEN||process.env.GITHUB_ENV||
process.env.REA_HOST_CANARY||fs.existsSync('/var/run/docker.sock')||
fs.existsSync('/runner-canary')||Object.keys(os.networkInterfaces()).some(k=>k!=='lo'))process.exit(7);
for(const p of ['/rea-root-write','/work/rea-write','/tools/rea-write']){try{fs.writeFileSync(p,'x');process.exit(8)}catch(e){if(!['EROFS','EACCES','EPERM'].includes(e.code))process.exit(9)}}
const s=net.connect({host:'192.0.2.1',port:80});s.on('connect',()=>process.exit(10));
s.on('error',()=>process.exit(0));setTimeout(()=>process.exit(11),3000);
"""

def probe(work, tools):
    require(run_box(work, tools, ["node", "-e", PROBE], timeout=30) == 0, "offline boundary proof failed")

def pull():
    subprocess.run(["docker", "pull", "--platform", "linux/amd64", NODE], check=True, timeout=180,
                   stdout=subprocess.DEVNULL)

def proof():
    pull()
    with tempfile.TemporaryDirectory() as d:
        base = Path(d)
        work, tools = base/"work", base/"tools"
        work.mkdir(); tools.mkdir()
        os.environ["REA_HOST_CANARY"] = "synthetic-non-secret"
        probe(work, tools)
    print("REA offline boundary proof passed")

def named_regression(code, output, success):
    # The exact trusted fixture produces one TAP test. Loading/syntax failures are not reproduction.
    text=output.decode("utf-8",errors="strict")
    match=re.findall(r"^(not ok|ok) 1 - (.*)$", text, re.M)
    require(match==[("ok" if success else "not ok", REGRESSION)], "named regression did not execute")
    require(re.search(r"^# tests 1$", text, re.M), "unexpected regression test count")
    require(code==(0 if success else 1) and
            re.search(r"^# pass "+("1" if success else "0")+r"$",text,re.M) and
            re.search(r"^# fail "+("0" if success else "1")+r"$",text,re.M), "unexpected regression outcome")
    if not success:
        require("REA_BRANDED_TITLE_MISMATCH" in text and "ERR_ASSERTION" in text, "not the registered assertion failure")

def generated_paths(work):
    # Only known output/cache paths are writable; never mount source or dependency executables writable.
    paths=[".turbo", "node_modules/.cache", "node_modules/.vite", "node_modules/.vite-temp",
           "packages/types/dist", "packages/lib/dist", "packages/ui/dist"]
    for parent in ("apps","packages"):
        for app in sorted((work/parent).iterdir()):
            if app.is_dir() and not app.is_symlink() and (app/"package.json").is_file():
                paths += [str(app.relative_to(work)/".next"), str(app.relative_to(work)/".turbo")]
                dependencies=app/"node_modules"
                if dependencies.is_dir() and not dependencies.is_symlink():
                    paths += [str(dependencies.relative_to(work)/cache) for cache in (".cache", ".vite", ".vite-temp")]
    for rel in paths:
        require(not command("git","-C",str(work),"ls-files","--",rel), "output path contains tracked source")
        p=work/rel
        require(not p.is_symlink() and p.parent.resolve().is_relative_to(work.resolve()), "output path escaped stage")
        p.mkdir(parents=True,exist_ok=True)
        require(p.resolve().is_relative_to(work.resolve()), "output path escaped stage")
    return paths

def generated_files(work):
    # Exact files emitted by the checked-in TypeScript configuration. The tracked
    # Next-generated declaration stub is copied byte-for-byte per check; only that
    # declared generated stub may shadow a tracked file. Never shadow source/config.
    files=["apps/web/next-env.d.ts", "apps/api/tsconfig.tsbuildinfo"]
    for rel in files:
        if rel!="apps/web/next-env.d.ts":
            require(not command("git","-C",str(work),"ls-files","--",rel), "generated file is tracked")
        path=work/rel
        require(not path.is_symlink() and path.parent.resolve().is_relative_to(work.resolve()), "generated file escaped stage")
        if not path.exists():
            path.touch()
        require(stat.S_ISREG(path.lstat().st_mode), "not a regular generated file")
    return files

def isolated_check(work, tools, area, name, args, outputs, timeout=600):
    # All checks get the same immutable prepared tree and distinct output directories.
    # No generated file, dependency mutation, or test output survives into another command.
    d=area/name
    d.mkdir()
    mounts=[]
    for i, rel in enumerate(outputs):
        child=d/str(i)
        child.mkdir()
        mounts.append((child,"/work/"+rel))
    # Only exact generated files are writable, never their TypeScript configuration.
    for i, rel in enumerate(generated_files(work)):
        gen=d/("generated-"+str(i))
        gen.write_bytes(read_regular(work,rel,65536,allow_empty=True))
        mounts.append((gen,"/work/"+rel))
    code, log=box_result(work,tools,args, outputs=mounts, timeout=timeout, merge_stderr=True)
    if code!=0 and name!="baseline-regression":
        safe_failure(log)
    print("REA isolated check:",name,"exit",code,flush=True)
    render=d/str(outputs.index("apps/web/.next")) if "apps/web/.next" in outputs else None
    return code,log,render

def candidate(root, patch, receipt, out, base, *, fixture=False):
    rec=read_regular(receipt.parent,receipt.name,32768)
    mapping=json.loads(rec)["mapping"]
    routes=mapping["reproduced_routes"]
    require(isinstance(routes,list) and routes and len(routes)==len(set(routes)) and set(routes)<=set(AFFECTED), "invalid routes")
    require(command("git","-C",str(root),"rev-parse","HEAD")==base, "base changed")
    tree=command("git","-C",str(root),"write-tree")
    patch_digest=sha(patch)
    pull()
    with tempfile.TemporaryDirectory() as d:
        area=Path(d); work=area/"base"; tools=area/"tools"
        work.mkdir(); tools.mkdir()
        with tempfile.TemporaryFile() as archive:
            subprocess.run(["git","-C",str(root),"archive",base],stdout=archive,check=True)
            archive.seek(0)
            subprocess.run(["tar","-xf","-","-C",str(work)],stdin=archive,check=True)
        expected=expectations(work)
        original=read_regular(work,OWNER,65536)
        # First adapter accepts only the registered deterministic transformation and trusted regression fixture.
        # Model edits outside these exact bytes are rejected, rather than executed.
        original_test=read_regular(work,"scripts/codex/rea_title_regression.ts.txt",65536)
        new_helper=read_regular(root,OWNER,65536)
        new_test=read_regular(root,TEST,65536)
        require(new_helper==exact_helper(original) and new_test==original_test, "candidate violates registered edit contract")
        for f in ("package.json","package-lock.json"):
            shutil.copyfile(work/"scripts/codex/rea-tools/pnpm"/f,tools/f)
        probe(work,tools)
        require(run_box(work,tools,["npm","ci","--prefix","/tools","--ignore-scripts","--no-audit","--no-fund"],
                        network="bridge",tools_readonly=False,work_readonly=False)==0,"locked pnpm install failed")
        require(run_box(work,tools,[PNPM,"install","--frozen-lockfile","--ignore-scripts"],
                        network="bridge",work_readonly=False)==0,"locked base dependencies failed")
        require(run_box(work,tools,[PNPM,"rebuild"],work_readonly=False,timeout=300)==0,"offline dependency preparation failed")
        tracked_snapshot(root,base,work)
        synthetic_git(root,work,command("git","-C",str(root),"rev-parse",base+"^{tree}"))
        generated=generated_paths(work)
        # Baseline and candidate share no writable state. Baseline has trusted fixture only.
        (work/TEST).parent.mkdir(parents=True,exist_ok=True)
        (work/TEST).write_bytes(original_test)
        baseline=isolated_check(work,tools,area,"baseline-regression",["node","--test","--test-reporter=tap",TEST],generated,90)
        named_regression(baseline[0],baseline[1],False)
        rendered=isolated_check(work,tools,area,"baseline-render",[PNPM,"--filter","@neptlium/web","build"],generated)
        require(rendered[0]==0,"baseline Web build failed")
        verify_render(rendered[2],expected,"baseline")
        # No container can change the mounted source/dependency inputs or any prior output.
        (work/OWNER).write_bytes(new_helper)
        tracked_snapshot(root,tree,work)
        synthetic_git(root,work,tree)
        steps = [
            ["node","--test","--test-reporter=tap",TEST],
            [PNPM,"--filter","@neptlium/web","typecheck"],
            [PNPM,"--filter","@neptlium/web","lint"],
            [PNPM,"--filter","@neptlium/web","test:node"],
            [PNPM,"--filter","@neptlium/web","test:unit"],
            [PNPM,"--filter","@neptlium/web","build"],
            [PNPM,"exec","turbo","run","typecheck","--filter=./apps/*"],
            [PNPM,"--filter","@neptlium/docs","test"],
            [PNPM,"--filter","@neptlium/status","test"]]
        checks=[]
        for name, step in zip(CHECKS,steps,strict=True):
            result=isolated_check(work,tools,area,name,step,generated)
            require(result[0]==0,"offline candidate check failed: "+name)
            if name=="regression":
                named_regression(result[0],result[1],True)
            if name=="web-render":
                verify_render(result[2],expected,"candidate")
            checks.append(name)
        require(sha(patch)==patch_digest and command("git","-C",str(root),"write-tree")==tree,
                "tested identity changed")
        out.write_text(json.dumps({"schema":2,"base":base,"tree":tree,"patch_sha256":patch_digest,
                                   "receipt_sha256":hashlib.sha256(rec).hexdigest(),
                                   "audit_id":mapping["audit_id"],"run_id":os.environ["GITHUB_RUN_ID"],
                                   "attempt":int(os.environ["GITHUB_RUN_ATTEMPT"]),"image":NODE,
                                   "baseline_assertion":REGRESSION,"baseline_render":list(ROUTES),
                                   "candidate_render":list(ROUTES),"checks":checks,"network":"none"},
                                   sort_keys=True,separators=(",",":")))
    print("REA offline validation passed; independent review still required")

def rea_fixture(root):
    # A real installed REA smoke test against a synthetic JS file; no live network inside the tool.
    locked=root/"scripts/codex/rea-tools/rea"
    with tempfile.TemporaryDirectory() as d:
        area=Path(d); tools=area/"tools"; bundle=area/"bundle"
        tools.mkdir();bundle.mkdir()
        for f in ("package.json","package-lock.json"):
            shutil.copyfile(locked/f,tools/f)
        tar=tools/"rea-agents-7.0.0.tgz"
        subprocess.run(["curl","--fail","--silent","--show-error","--location",
                        "https://registry.npmjs.org/rea-agents/-/rea-agents-7.0.0.tgz","-o",str(tar)],
                       check=True,timeout=90)
        require(base64.b64encode(hashlib.sha512(read_regular(tools,tar.name,64*1024*1024)).digest()).decode()
                =="aIQx6EVG94lYF0B6CR9LZY0Su+rfhekljIgEdCrAvB/YwIeL9heJYgDDXvKn/2XIbuggNLAs512JmWmAodGMng==",
                "REA distribution integrity mismatch")
        subprocess.run(["npm","ci","--ignore-scripts","--omit=optional","--no-audit","--no-fund","--engine-strict"],
                       cwd=tools,check=True,timeout=180,stdout=subprocess.DEVNULL)
        (bundle/"page.js").write_text("export function fixture(x){return x+1;}\n")
        payload=rea_static(bundle,tools)
        result=json.loads(payload)["summary"]["normalized_result"]
        stats=result["summary"]["statistics"]
        require(stats["parsed_javascript_files"]==1 and stats["parse_failures"]==0 and
                re.fullmatch(r"ev_[0-9a-f]{64}",result["parent_evidence_id"]),"REA isolated fixture invalid")
    print("Locked REA offline parser fixture passed")

def fixture(root, output):
    # A credential-free hosted rehearsal against the actual full checkout, no CEI call.
    base=command("git","-C",str(root),"rev-parse","HEAD")
    original=read_regular(root,OWNER,65536)
    require(not (root/TEST).exists(),"test already exists; fixture requires registered baseline")
    with tempfile.TemporaryDirectory() as d:
        tmp=Path(d)
        patch=tmp/"candidate.patch"; receipt=tmp/"receipt.json"
        (root/OWNER).write_bytes(exact_helper(original))
        (root/TEST).parent.mkdir(parents=True,exist_ok=True)
        (root/TEST).write_bytes(read_regular(root,"scripts/codex/rea_title_regression.ts.txt",65536))
        try:
            subprocess.run(["git","-C",str(root),"add","--",OWNER,TEST],check=True)
            patch.write_bytes(subprocess.check_output(["git","-C",str(root),"diff","--cached","--binary","HEAD"]))
            receipt.write_text(json.dumps({"mapping":{"reproduced_routes":list(AFFECTED),"audit_id":"0"*64}}))
            candidate(root,patch,receipt,output,base,fixture=True)
        finally:
            subprocess.run(["git","-C",str(root),"restore","--staged","--",OWNER,TEST],check=True)
            (root/OWNER).write_bytes(original)
            (root/TEST).unlink()
if __name__ == "__main__":
    p=argparse.ArgumentParser()
    p.add_argument("mode",choices=["proof","candidate","fixture","source","rea-fixture"])
    p.add_argument("--receipt",type=Path);p.add_argument("--patch",type=Path);p.add_argument("--output",type=Path)
    args=p.parse_args()
    try:
        if args.mode=="proof":proof()
        elif args.mode=="source":
            expectations(Path.cwd()); print("Trusted static source contract verified")
        elif args.mode=="fixture":fixture(Path.cwd(),args.output)
        elif args.mode=="rea-fixture":rea_fixture(Path.cwd())
        else:candidate(Path.cwd(),args.patch,args.receipt,args.output,os.environ["GITHUB_SHA"])
    except Exception as e:
        print("REA offline boundary BLOCKED:",type(e).__name__, ascii(str(e)[:180]) if isinstance(e,ValueError) else "")
        raise SystemExit(1)
