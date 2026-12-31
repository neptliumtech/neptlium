"""Network-free adversarial tests of the toolchain qualification contract."""
import json
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
import sys
from unittest.mock import patch

import rea_toolchain as q


class Boundary(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.dirs = [self.root / name for name in ("tools", "scratch", "contract", "fixture")]
        for d in self.dirs:
            d.mkdir()

    def tearDown(self):
        self.tmp.cleanup()

    def args(self, network="none", image=q.NODE):
        with patch.object(q.os,"getuid",return_value=1000), patch.object(q.os,"getgid",return_value=1000):
            return q.docker_args(image,"fixture",network,*self.dirs)

    def test_runtime_mounts_readonly_and_no_network(self):
        a=self.args()
        self.assertEqual(a[a.index("--network")+1],"none")
        self.assertIn("--read-only",a)
        self.assertIn("--cap-drop",a)
        self.assertIn("no-new-privileges=true",a)
        self.assertIn("1000:1000",a)
        self.assertIn("-i",a)
        self.assertNotIn("-e",a)
        self.assertNotIn("--privileged",a)
        mounts=[a[i+1] for i,v in enumerate(a) if v=="--mount"]
        self.assertEqual(len(mounts),4)
        self.assertTrue(all("readonly" in m for m in mounts if "target=/scratch" not in m))
        self.assertTrue(any("target=/scratch" in m and "readonly" not in m for m in mounts))
        self.assertIn("NPM_CONFIG_OFFLINE=true",a)
        self.assertIn("PIP_NO_INDEX=1",a)

    def test_acquisition_does_not_mount_checkout(self):
        a=self.args("bridge",q.PYTHON)
        self.assertEqual(a[a.index("--network")+1],"bridge")
        mounts=[a[i+1] for i,v in enumerate(a) if v=="--mount"]
        self.assertTrue(any("target=/tools" in m and "readonly" not in m for m in mounts))
        self.assertFalse(any("docker.sock" in m or "/work" in m for m in mounts))
        self.assertIn("NPM_CONFIG_IGNORE_SCRIPTS=true",a)
        self.assertIn("PIP_CONFIG_FILE=/dev/null",a)
        self.assertIn("NPM_CONFIG_USERCONFIG=/tmp/rea-npm-userconfig",a)
        self.assertIn("NPM_CONFIG_GLOBALCONFIG=/tmp/rea-npm-globalconfig",a)

    def test_unregistered_image_and_network_rejected(self):
        for image,network in (("node:latest","none"),(q.NODE,"host")):
            with self.assertRaises(ValueError):
                self.args(network,image)

    def test_symlink_mount_rejected(self):
        link=self.root/"link"
        link.symlink_to(self.dirs[0],target_is_directory=True)
        with self.assertRaises(ValueError):
            q.bind(link,"/tools",True)

    def test_installers_enforce_integrity_and_no_scripts(self):
        self.assertIn(q.REA_INTEGRITY,q.NODE_INSTALL)
        self.assertIn(q.REA_URL,q.NODE_INSTALL)
        self.assertIn("--ignore-scripts --omit=optional",q.NODE_INSTALL)
        self.assertIn("*/node_modules/frida",q.NODE_INSTALL)
        self.assertIn("--require-hashes --only-binary=:all:",q.PYTHON_INSTALL)
        self.assertIn("--require-hashes --no-build-isolation",q.PYTHON_INSTALL)
        self.assertIn("pip check",q.PYTHON_INSTALL)
        self.assertIn("/tools/npm-cli/bin/npm-cli.js /tools/bin/npm",q.NODE_INSTALL)

    def test_frida_adapter_source_is_not_native_dependency(self):
        modules=self.root/"node_modules"
        (modules/"rea-agents/dist/ports/frida").mkdir(parents=True)
        self.assertFalse(q.frida_installed(modules))
        dependency=modules/"rea-agents/node_modules/frida"
        dependency.parent.mkdir()
        dependency.symlink_to(self.root/"absent",target_is_directory=True)
        self.assertTrue(q.frida_installed(modules))

    def test_semantic_network_requires_namespace_and_denied_route(self):
        fake=SimpleNamespace(net_if_stats=lambda:{"eth0":SimpleNamespace(isup=True)},net_if_addrs=lambda:{})
        with patch.dict(sys.modules,{"psutil":fake}):
            with self.assertRaises(ValueError):
                q.verify_offline_socket()
        fake.net_if_stats=lambda:{"eth0":SimpleNamespace(isup=False)}
        fake.net_if_addrs=lambda:{"eth0":[SimpleNamespace(family=q.socket.AF_INET,address="192.0.2.2")]}
        with patch.dict(sys.modules,{"psutil":fake}):
            with self.assertRaises(ValueError):
                q.verify_offline_socket()
        fake.net_if_addrs=lambda:{"lo":[SimpleNamespace(family=q.socket.AF_INET,address="127.0.0.1")]}
        with patch.dict(sys.modules,{"psutil":fake}), patch.object(q.socket,"socket") as sock:
            connection=sock.return_value.__enter__.return_value
            connection.connect_ex.return_value=q.errno.ENETUNREACH
            q.verify_offline_socket()
            connection.connect_ex.return_value=0
            with self.assertRaises(ValueError):
                q.verify_offline_socket()

    def test_pip_report_requires_complete_exact_hashes(self):
        lock=self.root/"lock"
        lock.write_text("example==1.0 --hash=sha256:"+"a"*64+"\n")
        report=self.root/"report"
        entry={"metadata":{"name":"Example","version":"1.0"},
               "download_info":{"url":"https://files.pythonhosted.org/example.whl",
                                "archive_info":{"hashes":{"sha256":"a"*64}}}}
        report.write_text(json.dumps({"install":[entry]}))
        self.assertEqual(q.verify_pip_report(report,q.lock_hashes(lock))["example"]["version"],"1.0")
        for mutation in ("wrong-hash","wrong-origin","missing","duplicate"):
            obj=json.loads(json.dumps(entry))
            if mutation=="wrong-hash":
                obj["download_info"]["archive_info"]["hashes"]["sha256"]="b"*64
            if mutation=="wrong-origin":
                obj["download_info"]["url"]="https://example.invalid/example.whl"
            report.write_text(json.dumps({"install":[] if mutation=="missing" else
                                          [obj,obj] if mutation=="duplicate" else [obj]}))
            with self.assertRaises(ValueError):
                q.verify_pip_report(report,q.lock_hashes(lock))


if __name__=="__main__":
    unittest.main()
