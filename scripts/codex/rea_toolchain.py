"""NPT-ENG-REA-001A: isolated, credential-free qualification of locked audit tools.

No application checkout, provider access, release authority, arbitrary commands or live
input is mounted into tool containers. Network is allowed only for pinned dependency
acquisition; all subsequent tool execution is network-none. The workflow, rather
than a tool, records the source and run binding after verifying the fixture.
"""
from __future__ import annotations

import argparse
import asyncio
import errno
import hashlib
import ipaddress
import json
import os
from pathlib import Path
import platform
import re
import resource
import shutil
import socket
import subprocess
import tempfile
import uuid

NODE = "docker.io/library/node@sha256:0925478b811e8890f5508ad2a75135933310effd45492696ecf7c111c8339d02"
# Docker Official Image 3.12.16-bookworm index; platform is explicitly linux/amd64.
PYTHON = "docker.io/library/python@sha256:1881c05f01b230414fa4b1fc23f0ac4890a34d1ebdfddbf8e06324dc0bf02ff3"
REA_INTEGRITY = "sha512-aIQx6EVG94lYF0B6CR9LZY0Su+rfhekljIgEdCrAvB/YwIeL9heJYgDDXvKn/2XIbuggNLAs512JmWmAodGMng=="
REA_URL = "https://registry.npmjs.org/rea-agents/-/rea-agents-7.0.0.tgz"
REPO = "neptliumtech/neptlium"
WORKFLOW = ".github/workflows/rea-toolchain-qualification.yml"
SCRIPT = "scripts/codex/rea_toolchain.py"
TEST = "scripts/codex/test_rea_toolchain.py"
LOCKS = tuple("scripts/codex/rea-tools/" + tool + "/" + name
              for tool in ("rea", "lsp", "pnpm")
              for name in ("package.json", "package-lock.json")) + (
                  "scripts/codex/serena-build-requirements.txt",
                  "scripts/codex/serena-requirements.txt")
INPUTS = (WORKFLOW, SCRIPT, TEST) + LOCKS
LIMIT = 2 * 1024 * 1024
FIXTURE = {"owner.ts": "export function fixtureSymbol(x: number): number { return x + 1; }\n",
           "consumer.ts": 'import { fixtureSymbol } from "./owner";\nexport const result = fixtureSymbol(2);\n',
           "tsconfig.json": '{"compilerOptions":{"target":"ES2022","module":"ESNext","strict":true},"include":["*.ts"]}\n'}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(path):
    require(path.is_file() and not path.is_symlink(), "not a regular input")
    return hashlib.sha256(path.read_bytes()).hexdigest()


def git(root, *args):
    return subprocess.check_output(["git", "-C", str(root), *args], text=True, timeout=30).strip()


def bound_inputs(root):
    result = {}
    for path in INPUTS:
        source = root / path
        require(source.resolve().is_relative_to(root.resolve()), "input escaped checkout")
        oid = git(root, "rev-parse", "HEAD:" + path)
        require(git(root, "hash-object", str(source)) == oid, "input diverges from commit")
        result[path] = {"blob": oid, "sha256": digest(source)}
    return result


def bind(path, target, readonly):
    require(path.is_dir() and not path.is_symlink(), "invalid mount")
    source = str(path.resolve(strict=True))
    require("," not in source and "\n" not in source, "invalid mount path")
    return ["--mount", "type=bind,source=" + source + ",target=" + target +
            (",readonly" if readonly else "")]


def docker_args(image, name, network, tools, scratch, contract, fixture):
    require(image in (NODE, PYTHON) and network in ("bridge", "none"), "unregistered container")
    require(os.getuid() > 0 and os.getgid() > 0, "non-root runner required")
    # The only installation write scope is staged tool files. Runtime sees these read-only.
    return ["docker", "run", "--rm", "--name", name, "--platform", "linux/amd64",
            "--pull", "never", "--network", network, "--read-only", "--cap-drop", "ALL",
            "--security-opt", "no-new-privileges=true", "--user", f"{os.getuid()}:{os.getgid()}",
            "--memory", "4g", "--cpus", "3", "--pids-limit", "512",
            "--tmpfs", "/tmp:rw,nosuid,nodev,size=2g",
            "--workdir", "/scratch"] + bind(tools, "/tools", network == "none") + (
            bind(scratch, "/scratch", False) + bind(contract, "/contract", True) +
            bind(fixture, "/fixture", True)) + (
            ["--ulimit", "fsize=2097152:2097152"] if network == "none" else []) + [
            "--entrypoint", "/usr/bin/env", image, "-i", "HOME=/scratch/home",
            "PATH=/tools/bin:/tools/venv/bin:/usr/local/bin:/usr/bin:/bin",
            "LANG=C.UTF-8", "CI=true", "PYTHONDONTWRITEBYTECODE=1",
            "XDG_CACHE_HOME=/scratch/home/.cache", "XDG_CONFIG_HOME=/scratch/home/.config",
            "PIP_CONFIG_FILE=/dev/null", "PIP_DISABLE_PIP_VERSION_CHECK=1",
            "PIP_NO_INPUT=1", "NPM_CONFIG_USERCONFIG=/tmp/rea-npm-userconfig",
            "NPM_CONFIG_GLOBALCONFIG=/tmp/rea-npm-globalconfig",
            "NPM_CONFIG_IGNORE_SCRIPTS=true", "NPM_CONFIG_AUDIT=false", "NPM_CONFIG_FUND=false",
            "NPM_CONFIG_CACHE=/tmp/npm-cache", "NPM_CONFIG_REGISTRY=https://registry.npmjs.org"] + (
            ["NPM_CONFIG_OFFLINE=true", "PIP_NO_INDEX=1"] if network == "none" else [])


def run_box(image, network, tools, scratch, contract, fixture, args, timeout=180):
    name = "rea-toolchain-" + uuid.uuid4().hex
    def cap():
        resource.setrlimit(resource.RLIMIT_FSIZE, (LIMIT, LIMIT))
    with tempfile.TemporaryFile() as log:
        try:
            process = subprocess.run(docker_args(image, name, network, tools, scratch, contract, fixture)
                                     + args, stdout=log, stderr=subprocess.STDOUT, timeout=timeout,
                                     preexec_fn=cap, check=False)
            require(log.tell() < LIMIT, "container output limit")
            log.seek(0)
            data = log.read(LIMIT).decode("utf-8", errors="replace")
            if process.returncode != 0:
                lines=data.splitlines()
                explicit=[line for line in lines if "Serena tool diagnostic:" in line or "Serena setup diagnostic:" in line]
                for line in list(dict.fromkeys(explicit[-8:]+lines[-12:])):
                    print("Toolchain diagnostic:", ascii(line[:250]))
                raise ValueError("container execution failed")
            return data.strip()
        finally:
            subprocess.run(["docker", "rm", "-f", name], stdout=subprocess.DEVNULL,
                           stderr=subprocess.DEVNULL, timeout=20, check=False)


NODE_INSTALL = r"""
set -eu
mkdir -p /tools/bin
cp /usr/local/bin/node /tools/bin/node
cp -a /usr/local/lib/node_modules/npm /tools/npm-cli
ln -s /tools/npm-cli/bin/npm-cli.js /tools/bin/npm
node --version
npm --version
cd /tools/rea
curl --fail --silent --show-error --proto '=https' --max-time 120 \
  https://registry.npmjs.org/rea-agents/-/rea-agents-7.0.0.tgz -o rea-agents-7.0.0.tgz
test "sha512-$(openssl dgst -sha512 -binary rea-agents-7.0.0.tgz | openssl base64 -A)" = \
  'sha512-aIQx6EVG94lYF0B6CR9LZY0Su+rfhekljIgEdCrAvB/YwIeL9heJYgDDXvKn/2XIbuggNLAs512JmWmAodGMng=='
npm ci --ignore-scripts --omit=optional --engine-strict --no-audit --no-fund
test -z "$(find /tools/rea/node_modules -path '*/node_modules/frida' -print -quit)"
for name in lsp pnpm; do
  cd "/tools/$name"
  npm ci --ignore-scripts --omit=optional --engine-strict --no-audit --no-fund
done
"""
PYTHON_INSTALL = r"""
set -eu
python -c 'import platform,sys; assert sys.version_info[:3] == (3,12,16) and platform.machine()=="x86_64"'
python -m venv /tools/venv
PY=/tools/venv/bin/python
"$PY" -m pip install --require-hashes --only-binary=:all: --no-cache-dir \
  --index-url https://pypi.org/simple --report /tools/build-report.json -r /tools/serena-build-requirements.txt
"$PY" -m pip install --require-hashes --no-build-isolation --no-cache-dir \
  --index-url https://pypi.org/simple --report /tools/runtime-report.json -r /tools/serena-requirements.txt
"$PY" -m pip check
"""
NODE_PROBE = r"""
const fs=require('node:fs'),os=require('node:os');
if(process.getuid()===0||process.env.GITHUB_TOKEN||process.env.GITHUB_ENV||
process.env.REA_HOST_CANARY||fs.existsSync('/var/run/docker.sock')||
Object.keys(os.networkInterfaces()).some(k=>k!=='lo'))process.exit(7);
for(const p of ['/root-write','/tools/write','/fixture/write','/contract/write']){
try{fs.writeFileSync(p,'x');process.exit(8)}catch(e){if(!['EROFS','EACCES','EPERM'].includes(e.code))process.exit(9)}}
"""
REA_LAUNCH = r"""
set -eu
cd /tmp
/tools/rea/node_modules/.bin/rea-agents analyze-javascript-application /fixture \
  --semantic-analysis structure-only --analysis-timeout-ms 25000 --detail summary \
  --evidence_output /tmp/rea-evidence.json --json > /tmp/rea-stdout 2>/tmp/rea-stderr
test -f /tmp/rea-evidence.json && test ! -L /tmp/rea-evidence.json
test "$(wc -c < /tmp/rea-evidence.json)" -gt 0
test "$(wc -c < /tmp/rea-evidence.json)" -le 1048576
cat /tmp/rea-stdout
"""


def lock_hashes(path):
    result = {}
    for line in path.read_text().splitlines():
        if not line or line.startswith("#"):
            continue
        match = re.fullmatch(r"([A-Za-z0-9_.-]+)==([^ ]+) --hash=sha256:([a-f0-9]{64})", line)
        require(match, "unregistered Python lock syntax")
        name, version, sha = match.groups()
        key = re.sub(r"[-_.]+", "-", name).lower()
        require(key not in result, "duplicate Python lock")
        result[key] = (version, sha)
    return result


def verify_pip_report(report, lock):
    from urllib.parse import urlsplit
    require(report.is_file() and not report.is_symlink() and report.stat().st_size <= 32*1024*1024,
            "invalid Python acquisition report")
    entries = {}
    for item in json.loads(report.read_text())["install"]:
        name = re.sub(r"[-_.]+", "-", item["metadata"]["name"]).lower()
        url = urlsplit(item["download_info"]["url"])
        sha = item["download_info"]["archive_info"]["hashes"]["sha256"]
        version = item["metadata"]["version"]
        require(url.scheme == "https" and url.hostname in {"files.pythonhosted.org", "pypi.org"}
                and not url.username and not url.password and not url.query
                and name in lock and lock[name] == (version, sha) and name not in entries,
                "unlocked Python distribution")
        entries[name] = {"version": version, "sha256": sha}
    require(set(entries) == set(lock), "incomplete Python distribution proof")
    return entries


def json_tail(data):
    # The final line is emitted by our fixture, not interpreted as a command.
    return json.loads(data.splitlines()[-1])


def frida_installed(node_modules):
    # REA bundles first-party adapter source directories named frida. These are
    # not the optional native npm dependency. Reject the actual package path,
    # including nested packages and symlinks, rather than unrelated source names.
    return any(p.parent.name=="node_modules" for p in node_modules.rglob("frida"))


def verify_offline_socket():
    # Device names may appear without an active interface or an assigned IP.
    # Check real interface state, assigned IP addresses and denied external TCP.
    import psutil
    stats=psutil.net_if_stats()
    addresses=psutil.net_if_addrs()
    require(not any(name!="lo" and state.isup for name,state in stats.items()),
            "semantic non-loopback interface is active")
    require(all(ipaddress.ip_address(addr.address.split("%")[0]).is_loopback
                for records in addresses.values() for addr in records
                if addr.family in (socket.AF_INET,socket.AF_INET6)),
            "semantic non-loopback IP address available")
    with socket.socket(socket.AF_INET,socket.SOCK_STREAM) as connection:
        connection.settimeout(2)
        require(connection.connect_ex(("192.0.2.1",80)) in
                (errno.ENETUNREACH,errno.EHOSTUNREACH,errno.EACCES,errno.EPERM),
                "semantic external network not denied")


async def serena_fixture():
    from mcp import ClientSession, StdioServerParameters
    from mcp.client.stdio import stdio_client
    require(os.getuid() > 0 and not os.environ.get("GITHUB_TOKEN") and not os.environ.get("GITHUB_ENV")
            and not Path("/var/run/docker.sock").exists(), "unsafe semantic environment")
    verify_offline_socket()
    for path in (Path("/tools/write"), Path("/fixture/write"), Path("/contract/write")):
        try:
            path.write_text("deny")
        except OSError as exc:
            require(exc.errno in (1, 13, 30), "unexpected write denial")
        else:
            raise ValueError("readonly mount writable")
    home = Path("/scratch/home")
    lsp = home / ".serena/language_servers/static/TypeScriptLanguageServer/ts-lsp"
    lsp.parent.mkdir(parents=True, exist_ok=True)
    lsp.symlink_to("/tools/lsp", target_is_directory=True)
    project = Path("/scratch/project")
    project.mkdir()
    for name, content in FIXTURE.items():
        (project / name).write_text(content)
    before = {name: digest(project / name) for name in FIXTURE}
    serena = "/tools/venv/bin/serena"
    for args in (["init"], ["project", "create", str(project), "--language", "typescript"]):
        proc=subprocess.run([serena] + args, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT,timeout=60)
        if proc.returncode:
            for line in proc.stdout.decode("utf-8",errors="replace").splitlines()[-10:]:
                print("Serena setup diagnostic:",ascii(line[:250]))
            raise ValueError("Serena fixture setup failed")
    env = {k:v for k,v in os.environ.items() if k in (
        "PATH","HOME","LANG","XDG_CACHE_HOME","XDG_CONFIG_HOME","NPM_CONFIG_OFFLINE",
        "NPM_CONFIG_USERCONFIG","NPM_CONFIG_GLOBALCONFIG","NPM_CONFIG_IGNORE_SCRIPTS",
        "PIP_NO_INDEX","PYTHONDONTWRITEBYTECODE")}
    params = StdioServerParameters(command=serena, args=[
        "start-mcp-server", "--context=codex", "--agent-interface", "tools",
        "--project", str(project), "--enable-web-dashboard", "false",
        "--enable-gui-log-window", "false", "--tool-timeout", "90"], env=env)
    with open(os.devnull, "w") as log:
        async with stdio_client(params, errlog=log) as (read, write):
            async with ClientSession(read, write) as session:
                info = await session.initialize()
                require(info.server_info.name == "Serena" and info.server_info.version == "2.1.0",
                        "unexpected Serena identity")
                init = await session.call_tool("initial_instructions", {})
                require(not init.is_error, "Serena initialization failed")
                sym = await session.call_tool("find_symbol", {"name_path_pattern":"fixtureSymbol",
                    "relative_path":"owner.ts","include_body":False})
                if sym.is_error:
                    print("Serena tool diagnostic:",ascii(sym.model_dump_json()[:1500]))
                require(not sym.is_error, "Serena symbol lookup failed")
                symbols = json.loads(sym.structured_content["result"])
                require(len(symbols)==1 and symbols[0]["name_path"]=="fixtureSymbol" and
                        symbols[0]["relative_path"]=="owner.ts", "wrong semantic owner")
                refs = await session.call_tool("find_referencing_symbols", {
                    "name_path":"fixtureSymbol","relative_path":"owner.ts","max_answer_chars":10000})
                if refs.is_error:
                    print("Serena tool diagnostic:",ascii(refs.model_dump_json()[:1500]))
                require(not refs.is_error, "Serena reference lookup failed")
                references = json.loads(refs.structured_content["result"])
                require(isinstance(references,dict) and "consumer.ts" in references, "reference not resolved")
    require(before == {name:digest(project/name) for name in FIXTURE}, "synthetic source changed")
    print(json.dumps({"server":"Serena","version":"2.1.0","owner":"owner.ts",
                      "reference":"consumer.ts","source_unchanged":True,"network":"none",
                      "python":platform.python_version(),"architecture":platform.machine()},sort_keys=True))


def qualify(root, output, head, run, attempt):
    require(os.environ.get("GITHUB_REPOSITORY")==REPO and re.fullmatch(r"[0-9a-f]{40}",head)
            and re.fullmatch(r"[1-9][0-9]*",run) and attempt=="1"
            and run==os.environ.get("GITHUB_RUN_ID") and attempt==os.environ.get("GITHUB_RUN_ATTEMPT")
            and os.environ.get("GITHUB_EVENT_NAME")=="pull_request", "invalid workflow binding")
    require(git(root,"rev-parse","HEAD")==head and not git(root,"status","--porcelain"),
            "checkout not exact clean head")
    inputs = bound_inputs(root)
    for image in (NODE,PYTHON):
        subprocess.run(["docker","pull","--platform","linux/amd64",image],check=True,timeout=360)
    with tempfile.TemporaryDirectory(prefix="rea-toolchain-") as tmp:
        area=Path(tmp); tools=area/"tools"; contract=area/"contract"; fixture=area/"fixture"
        tools.mkdir(); contract.mkdir(); fixture.mkdir()
        shutil.copyfile(root/SCRIPT,contract/"rea_toolchain.py")
        for tool in ("rea","lsp","pnpm"):
            shutil.copytree(root/"scripts/codex/rea-tools"/tool, tools/tool)
        for name in ("serena-build-requirements.txt","serena-requirements.txt"):
            shutil.copyfile(root/"scripts/codex"/name,tools/name)
        (fixture/"page.js").write_text("export function fixture(x){return x+1;}\n")
        def check(image,network,name,args,timeout=180):
            scratch=area/name; scratch.mkdir(); (scratch/"home").mkdir()
            print("Qualification step:",name,flush=True)
            return run_box(image,network,tools,scratch,contract,fixture,args,timeout)
        check(NODE,"bridge","npm-locked-install",["sh","-c",NODE_INSTALL],360)
        check(PYTHON,"bridge","python-locked-install",["sh","-c",PYTHON_INSTALL],600)
        package_reports={
            "build":verify_pip_report(tools/"build-report.json",lock_hashes(tools/"serena-build-requirements.txt")),
            "runtime":verify_pip_report(tools/"runtime-report.json",lock_hashes(tools/"serena-requirements.txt"))}
        # Ensure every staged lock stayed identical and the selected archive is the
        # same one specified by the committed npm integrity field.
        for path in LOCKS:
            src=root/path
            dest=(tools/Path(path).parent.name/src.name if "/rea-tools/" in path else tools/src.name)
            require(digest(dest)==inputs[path]["sha256"],"staged manifest changed")
        import base64
        archive=tools/"rea/rea-agents-7.0.0.tgz"
        require(archive.stat().st_size<=64*1024*1024,"REA archive too large")
        sri="sha512-"+base64.b64encode(hashlib.sha512(archive.read_bytes()).digest()).decode()
        lock=json.loads((tools/"rea/package-lock.json").read_text())
        require(sri==REA_INTEGRITY==lock["packages"]["node_modules/rea-agents"]["integrity"],
                "REA archive integrity mismatch")
        require(not frida_installed(tools/"rea/node_modules"),
                "optional Frida installed")
        check(NODE,"none","node-boundary",["node","-e",NODE_PROBE])
        node=check(NODE,"none","node-version",["node","--version"])
        npm=check(NODE,"none","npm-version",["npm","--version"])
        pnpm=check(NODE,"none","pnpm-launch",["/tools/pnpm/node_modules/.bin/pnpm","--version"])
        lsp=check(NODE,"none","lsp-launch",["/tools/lsp/node_modules/.bin/typescript-language-server","--version"])
        ts=check(NODE,"none","typescript-launch",["/tools/lsp/node_modules/.bin/tsc","--version"])
        require(node.startswith("v24.") and re.fullmatch(r"\d+\.\d+\.\d+",npm)
                and pnpm=="11.9.0" and lsp=="5.1.3" and ts=="Version 5.9.3","runtime version mismatch")
        raw=check(NODE,"none","rea-launch",["sh","-c",REA_LAUNCH],120)
        result=json.loads(raw)["summary"]["normalized_result"]
        stats=result["summary"]["statistics"]
        require(stats["parsed_javascript_files"]==1 and stats["parse_failures"]==0
                and re.fullmatch(r"ev_[0-9a-f]{64}",result["parent_evidence_id"]),"REA proof failed")
        # Node is copied from the pinned image and must actually execute in the
        # Python image where Serena launches the TypeScript server.
        require(check(PYTHON,"none","semantic-node",["/tools/bin/node","--version"])==node,
                "semantic Node image mismatch")
        require(check(PYTHON,"none","semantic-npm",["/tools/bin/npm","--version"])==npm,
                "semantic npm image mismatch")
        python_pip=check(PYTHON,"none","python-pip-version",["/tools/venv/bin/python","-m","pip","--version"])
        semantic=json_tail(check(PYTHON,"none","serena-launch",
                    ["/tools/venv/bin/python","/contract/rea_toolchain.py","--serena-fixture"],240))
        require(semantic["owner"]=="owner.ts" and semantic["reference"]=="consumer.ts"
                and semantic["source_unchanged"] is True and semantic["network"]=="none"
                and semantic["version"]=="2.1.0" and semantic["python"]=="3.12.16"
                and semantic["architecture"]=="x86_64","semantic fixture proof failed")
        evidence={"schema":1,"repository":REPO,"head":head,"run":run,"attempt":int(attempt),
                  "inputs":inputs,"images":{"node":NODE,"python":PYTHON},
                  "versions":{"node":node,"npm":npm,"pnpm":pnpm,"lsp":lsp,"typescript":ts,
                              "python":semantic["python"],"pip":python_pip,"serena":semantic["version"]},
                  "python_distributions":package_reports,
                  "rea":{"version":"7.0.0","archive_integrity":sri,"parsed":1,"failures":0,
                         "evidence_id":result["parent_evidence_id"],"optional_frida_absent":True,
                         "npm_lifecycle_scripts_disabled":True},
                  "semantic":semantic,"runtime_network":"none","source_mounts_readonly":True,
                  "production_authority":False}
    require(bound_inputs(root)==inputs and not git(root,"status","--porcelain"),"checkout changed")
    require(not output.exists() and not output.is_symlink(),"output already exists")
    with output.open("x") as out:
        json.dump(evidence,out,sort_keys=True,indent=2)
    print("REA toolchain qualification passed; no integration or release authority",flush=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--serena-fixture",action="store_true")
    parser.add_argument("--head")
    parser.add_argument("--run")
    parser.add_argument("--attempt")
    parser.add_argument("--output",type=Path)
    args=parser.parse_args()
    if args.serena_fixture:
        asyncio.run(serena_fixture())
    else:
        qualify(Path.cwd(),args.output,args.head,args.run,args.attempt)
