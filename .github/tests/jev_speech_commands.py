"""Keep the bilingual listening page, original WAVs and displayed counts in sync."""
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import wave


class ListeningPage(HTMLParser):
    def __init__(self):
        super().__init__()
        self.examples = ""
        self.rows = {}
        self.options = []
        self.links = []
        self.reference = None
        self.cell = False
        self.script = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script" and attrs.get("id") == "examples":
            self.script = True
        if tag == "tr" and "data-reference" in attrs:
            self.reference = attrs["data-reference"]
            self.rows[self.reference] = []
        if tag == "td" and self.reference:
            self.cell = True
        if tag == "option":
            self.options.append(attrs["value"])
        if tag == "a":
            self.links.append(attrs.get("href"))

    def handle_endtag(self, tag):
        if tag == "script":
            self.script = False
        if tag == "tr":
            self.reference = None
        if tag == "td":
            self.cell = False

    def handle_data(self, data):
        if self.script:
            self.examples += data
        if self.cell:
            self.rows[self.reference].append(data.strip())


root = Path(__file__).resolve().parents[2] / "qwen-audio-jev"
page = root / "speech-commands"
content = (page / "index.html").read_text()
parsed = ListeningPage()
parsed.feed(content)
examples = json.loads(parsed.examples)
classes = set("yes no up down left right on off stop go unknown silence".split())
assert len(parsed.options) == 12
assert set(parsed.options) == classes == examples.keys() == parsed.rows.keys()
assert len(set(e["id"] for e in examples.values())) == 12
totals = []
for reference, sample in examples.items():
    source_class, filename = sample["id"].split("/")
    assert source_class.strip("_") == reference and filename.endswith(".wav")
    scores = sample["probabilities"]
    assert scores.keys() == classes and abs(sum(scores.values()) - 1) < 1e-5
    assert all(0 <= value <= 1 for value in scores.values())
    assert scores[sample["prediction"]] == max(scores.values())
    path = page / "audio" / (reference + ".wav")
    assert sha256(path.read_bytes()).hexdigest() == sample["sha256"]
    with wave.open(str(path)) as audio:
        assert audio.getframerate() == 16000 and audio.getnchannels() == 1
        assert audio.getsampwidth() == 2 and 0 < audio.getnframes() <= 16000
    count, percentage = parsed.rows[reference]
    correct, total = map(int, count.split(" / "))
    assert 0 <= correct <= total and percentage == f"{correct / total:.2%}"
    totals.append((correct, total))
correct = sum(pair[0] for pair in totals)
total = sum(pair[1] for pair in totals)
assert total == 4890 and f"{correct:,} of 4,890 clips correct" in content
assert f'<strong class="stat">{correct / total:.2%}</strong>' in content
assert 'href="speech-commands/"' in (root / "index.html").read_text()
assert any(link and link.startswith("https://huggingface.co/datasets/") for link in parsed.links)
assert any(link and link.endswith("#evaluate-the-official-test-set") for link in parsed.links)
assert "https://creativecommons.org/licenses/by/4.0/" in parsed.links
print(f"Verified all 12 recordings, their probabilities and {total:,} scored clips.")
