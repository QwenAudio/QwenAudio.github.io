"""Validate the public listening index without depending on a remote audio host."""
import json
import re
from collections import Counter
from pathlib import Path


root = Path(__file__).resolve().parents[2] / "qwen-audio-jev"
data = json.loads((root / "fleurs/pairs.json").read_text())
assert re.fullmatch(
    r"https://huggingface\.co/datasets/FunAudioLLM/"
    r"Jev-Tiny-FLEURS-Mandarin-Cantonese/resolve/[0-9a-f]{40}/audio/",
    data["audioBase"],
)
ids = [pair["id"] for pair in data["pairs"]]
assert len(ids) == len(set(ids)) == 50 and ids == sorted(ids)
counts = Counter()
files = set()
for pair in data["pairs"]:
    recordings = pair["recordings"]
    assert len(recordings) == 2
    assert {clip["reference"] for clip in recordings} == {"cmn", "yue"}
    for clip in recordings:
        ref = clip["reference"]
        folder = "cmn_hans_cn" if ref == "cmn" else "yue_hant_hk"
        assert re.fullmatch(folder + r"/\d+\.wav", clip["file"])
        assert clip["file"] not in files and clip["transcript"].strip()
        files.add(clip["file"])
        assert abs(clip["p_cmn"] + clip["p_yue"] - 1.0) < 1e-5
        assert 0 <= min(clip["p_cmn"], clip["p_yue"]) <= max(clip["p_cmn"], clip["p_yue"]) <= 1
        predicted = "cmn" if clip["p_cmn"] > clip["p_yue"] else "yue"
        assert predicted == clip["prediction"]
        counts[ref, predicted] += 1
assert counts == {("cmn", "cmn"): 45, ("cmn", "yue"): 5, ("yue", "yue"): 50}
assert 'href="fleurs/"' in (root / "index.html").read_text()
print("50 FLEURS pairs, 100 distinct recordings and both label distributions verified.")
