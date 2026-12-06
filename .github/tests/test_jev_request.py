"""Check the downloadable SDK example without installing a model or touching a GPU."""

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "qwen-audio-jev" / "run_funasr.py"
STUB = """
import json
import os
from pathlib import Path

class AutoModel:
    def __init__(self, **kw):
        assert kw["model"] == "Qwen-Audio-Jev" and kw["device"] == os.environ["EXPECTED_DEVICE"]
        assert kw["disable_update"] and kw["disable_pbar"]
        assert Path(kw["jev_checkpoint"]).is_absolute()
        print("fixture SDK status")
    def generate(self, *, input, key, jev_base_dir):
        assert all((Path(jev_base_dir) / f).is_file() for f in input["audio"])
        return [{"key": key, "decision": {"answers": {input["question_id"]: input["audio_roles"]}}}]
"""


class ShowcaseRunner(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.files = self.root / "download folder"
        self.files.mkdir()
        self.ckpt = self.root / "checkpoint"
        self.ckpt.mkdir()
        self.req = self.files / "speaker.json"
        self.req.write_text(json.dumps({"audio": ["ref.wav", "cmp.wav"],
                                        "question_id": "q1", "audio_roles": ["reference", "comparison"]}))

    def invoke(self, *args, expected_device="cuda:0"):
        return subprocess.run([sys.executable, str(SCRIPT), *map(str, args)], cwd=self.root,
                              env=dict(os.environ, PYTHONPATH=str(self.root), PYTHONNOUSERSITE="1",
                                       EXPECTED_DEVICE=expected_device),
                              capture_output=True, text=True, timeout=10)

    def test_help_without_sdk(self):
        p = self.invoke("--help")
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertIn("--checkpoint", p.stdout)

    def test_missing_second_recording_stops_before_sdk_import(self):
        (self.files / "ref.wav").touch()
        (self.root / "funasr.py").write_text('raise AssertionError("must not load SDK")')
        p = self.invoke("--input", self.req, "--checkpoint", self.ckpt)
        self.assertEqual(p.returncode, 2)
        self.assertIn("Place cmp.wav beside speaker.json", p.stderr)
        self.assertNotIn("AssertionError", p.stderr)

    def test_cli_resolves_both_roles_from_json_directory(self):
        for name in ["ref.wav", "cmp.wav"]:
            (self.files / name).touch()
        (self.root / "funasr.py").write_text(STUB)
        for args, device in [((), "cuda:0"), (("--device", "cpu"), "cpu"),
                             (("--device", "cuda:0"), "cuda:0")]:
            with self.subTest(args=args):
                p = self.invoke("--input", self.req, "--checkpoint", self.ckpt, *args,
                                expected_device=device)
                self.assertEqual(p.returncode, 0, p.stderr)
                result = json.loads(p.stdout.splitlines()[-1])
                self.assertEqual(result, {"key": "speaker", "decision": {"answers": {"q1": ["reference", "comparison"]}}})

    def test_invalid_device_is_rejected_before_import(self):
        (self.root / "funasr.py").write_text('raise AssertionError("must not load SDK")')
        p = self.invoke("--input", self.req, "--checkpoint", self.ckpt, "--device", "auto")
        self.assertEqual(p.returncode, 2)
        self.assertIn("invalid choice", p.stderr)
        self.assertNotIn("AssertionError", p.stderr)


if __name__ == "__main__":
    unittest.main()
