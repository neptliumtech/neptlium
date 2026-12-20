"""Offline execution boundary for the REA Web candidate; never execute it on the runner."""
from __future__ import annotations

import argparse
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

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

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
            with p.open("rb") as f:
                for block in iter(lambda:f.read(1024*1024),b""):
                    digest.update(block)
            computed=digest.hexdigest()
        require(computed==oid,"tracked source diverged from exact tree")

def mount(path, target, readonly=False):
    p = str(path.resolve(strict=True))
    require("," not in p and "\n" not in p, "invalid mount")
    return ["--mount", f"type=bind,source={p},target={target}" + (",readonly" if readonly else "")]

def docker_args(name, work, tools, network, tools_readonly=True):
    require(network in ("none", "bridge"), "unapproved network")
    require(os.getuid() > 0 and os.getgid() > 0, "non-root runner required")
    return ["docker", "run", "--rm", "--name", name, "--platform", "linux/amd64",
            "--pull", "never", "--network", network, "--read-only",
            "--cap-drop", "ALL", "--security-opt", "no-new-privileges=true",
            "--user", f"{os.getuid()}:{os.getgid()}", "--pids-limit", "512",
            "--memory", "6g", "--cpus", "3", "--tmpfs", "/tmp:rw,nosuid,nodev,size=2g",
            "--workdir", "/work"] + mount(work, "/work") + mount(tools, "/tools", tools_readonly) + [
            "--entrypoint", "/usr/bin/env", NODE, "-i", "HOME=/tmp",
            "PATH=/tools/node_modules/.bin:/usr/local/bin:/usr/bin:/bin",
            "CI=true", "NEXT_TELEMETRY_DISABLED=1", "NPM_CONFIG_AUDIT=false",
            "NPM_CONFIG_FUND=false", "NPM_CONFIG_REGISTRY=https://registry.npmjs.org"]

def run_box(work, tools, args, *, network="none", tools_readonly=True, timeout=600):
    # Host logs are never emitted as workflow commands or used as proof of success.
    name = "rea-box-" + uuid.uuid4().hex
    def cap():
        resource.setrlimit(resource.RLIMIT_FSIZE, (MAX_LOG, MAX_LOG))
    with tempfile.TemporaryFile() as log:
        try:
            p = subprocess.run(docker_args(name, work, tools, network, tools_readonly) + args,
                               stdout=log, stderr=log, timeout=timeout, preexec_fn=cap)
            require(log.tell() < MAX_LOG, "container output limit")
            return p.returncode
        finally:
            subprocess.run(["docker", "rm", "-f", name], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                           timeout=20, check=False)

# A non-secret canary verifies that sandbox config is actually effective on the runner.
PROBE = """const fs=require('node:fs'),os=require('node:os'),net=require('node:net');
if(process.getuid()===0||process.env.GITHUB_TOKEN||process.env.GITHUB_ENV||
process.env.REA_HOST_CANARY||fs.existsSync('/var/run/docker.sock')||
fs.existsSync('/runner-canary')||Object.keys(os.networkInterfaces()).some(k=>k!=='lo'))process.exit(7);
try{fs.writeFileSync('/rea-root-write','x');process.exit(8)}catch(e){if(!['EROFS','EACCES','EPERM'].includes(e.code))process.exit(9)}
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

def candidate(root, patch, receipt, out, base):
    require(receipt.is_file() and not receipt.is_symlink() and receipt.stat().st_size <= 32768, "invalid receipt")
    routes = json.loads(receipt.read_bytes())["mapping"]["reproduced_routes"]
    require(isinstance(routes, list) and routes and len(routes) == len(set(routes)) and
            set(routes) <= {"/capital", "/portfolio", "/company", "/security", "/allocation"}, "invalid routes")
    require(command("git", "-C", str(root), "rev-parse", "HEAD") == base, "base changed")
    tree = command("git", "-C", str(root), "write-tree")
    patch_digest = sha(patch)
    pull()
    with tempfile.TemporaryDirectory() as d:
        area = Path(d); work=area/"work"; tools=area/"tools"
        work.mkdir(); tools.mkdir()
        # Stage only trusted exact-base bytes. No git metadata, host HOME, or runner temp/control files.
        with tempfile.TemporaryFile() as archive:
            subprocess.run(["git","-C",str(root),"archive",base],stdout=archive,check=True)
            archive.seek(0)
            subprocess.run(["tar","-xf","-","-C",str(work)],stdin=archive,check=True)
        for f in ("package.json", "package-lock.json"):
            shutil.copyfile(root/"scripts/codex/rea-tools/pnpm"/f, tools/f)
        shutil.copyfile(root/"scripts/codex/rea_title_probe.mjs", tools/"title-probe.mjs")
        probe(work, tools)
        # Network is available ONLY for dependency preparation using unchanged trusted base and scripts disabled.
        require(run_box(work,tools,["npm","ci","--prefix","/tools","--ignore-scripts","--no-audit","--no-fund"],
                        network="bridge",tools_readonly=False)==0,"locked pnpm install failed")
        require(run_box(work,tools,[PNPM,"install","--frozen-lockfile","--ignore-scripts"],
                        network="bridge")==0,"locked base dependencies failed")
        require(run_box(work,tools,[PNPM,"rebuild"],timeout=300)==0,"offline dependency preparation failed")
        tracked_snapshot(root,base,work)
        # Introduce candidate test only, confirm it is executed and baseline cannot pass it.
        require((root/TEST).is_file() and not (root/TEST).is_symlink(), "invalid test")
        baseline_work = area/"baseline"
        subprocess.run(["cp","-a","--reflink=auto",str(work),str(baseline_work)],check=True,timeout=180)
        require(run_box(baseline_work,tools,["node","/tools/title-probe.mjs","/work","repeated",*routes])==0,
                "trusted source defect not reproduced")
        (baseline_work/TEST).parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(root/TEST,baseline_work/TEST)
        baseline = run_box(baseline_work,tools,["node","--test",TEST],timeout=90)
        require(baseline == 1, "candidate regression must fail on trusted baseline")
        require((root/OWNER).is_file() and not (root/OWNER).is_symlink(), "invalid owner")
        (work/TEST).parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(root/TEST,work/TEST)
        shutil.copyfile(root/OWNER,work/OWNER)
        tracked_snapshot(root,tree,work)
        require(run_box(work,tools,["node","/tools/title-probe.mjs","/work","clean",*routes])==0,
                "trusted title probe did not confirm correction")
        # Every candidate command is offline; no authenticated process executes candidate code.
        steps = [["node","--test",TEST],
                 [PNPM,"--filter","@neptlium/web","typecheck"],
                 [PNPM,"--filter","@neptlium/web","lint"],
                 [PNPM,"--filter","@neptlium/web","test:node"],
                 [PNPM,"--filter","@neptlium/web","test:unit"],
                 [PNPM,"--filter","@neptlium/web","build"],
                 [PNPM,"exec","turbo","run","typecheck","--filter=./apps/*"],
                 [PNPM,"--filter","@neptlium/docs","test"],
                 [PNPM,"--filter","@neptlium/status","test"]]
        owner_hash, test_hash=sha(work/OWNER),sha(work/TEST)
        for step in steps:
            require(run_box(work,tools,step,timeout=600)==0,"offline candidate check failed")
            require(sha(work/OWNER)==owner_hash and sha(work/TEST)==test_hash,"candidate mutated tested files")
            tracked_snapshot(root,tree,work)
        require(sha(patch)==patch_digest and command("git","-C",str(root),"write-tree")==tree,
                "tested identity changed")
        out.write_text(json.dumps({"base":base,"tree":tree,"patch_sha256":patch_digest,
                                   "image":NODE,"baseline_exit":baseline,"candidate_checks":len(steps),
                                   "network":"none"},sort_keys=True,separators=(",",":")))
    print("REA offline validation passed; independent review still required")

if __name__ == "__main__":
    p=argparse.ArgumentParser()
    p.add_argument("mode",choices=["proof","candidate"])
    p.add_argument("--receipt",type=Path);p.add_argument("--patch",type=Path);p.add_argument("--output",type=Path)
    args=p.parse_args()
    try:
        if args.mode=="proof":proof()
        else:candidate(Path.cwd(),args.patch,args.receipt,args.output,os.environ["GITHUB_SHA"])
    except Exception as e:
        print("REA offline boundary BLOCKED:",type(e).__name__)
        raise SystemExit(1)
