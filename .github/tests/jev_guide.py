"""Check the Jev demo-to-tutorial path in a real, dependency-free Chrome run."""

import html
import json
import os
import shutil
import subprocess
import tempfile
from html.parser import HTMLParser
from pathlib import Path


class Result(HTMLParser):
    def __init__(self):
        super().__init__()
        self.values = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "output" and attrs.get("id") == "guide-smoke":
            self.values.append(json.loads(attrs["data-result"]))


driver = """
<script>
document.addEventListener('DOMContentLoaded', () => {
  const report = {viewport: window.innerWidth};
  try {
    const area = document.querySelector('#full-clip-demos');
    const link = area.querySelector('a[data-href-en]');
    if (!link) throw Error('No tutorial link beside the full-clip demos');
    for (const [step, lang] of [['initial','zh'], ['english','en'], ['restored','zh']]) {
      if (step !== 'initial') document.querySelector('button[data-lang="'+lang+'"]').click();
      const box = link.getBoundingClientRect();
      const title = area.querySelector('h3').getBoundingClientRect();
      report[step] = {
        lang: document.documentElement.lang, href: link.href,
        title: link.textContent.trim(), visible: box.width > 0 && box.height > 0,
        fits: box.left >= 0 && box.right <= document.documentElement.clientWidth + 1,
        separate: box.left >= title.right - 1 || box.top >= title.bottom - 1,
        artifact: area.querySelector('.section-title code')?.textContent,
      };
    }
    report.replay = !!area.querySelector('.workbench audio');
    const speech = document.querySelector('#tiny-speech-replay');
    const movie = speech.querySelector('video');
    const bounds = movie.getBoundingClientRect();
    report.speech = {
      src: movie.querySelector('source')?.getAttribute('src'), poster: movie.getAttribute('poster'),
      visible: bounds.width > 0 && bounds.right <= document.documentElement.clientWidth + 1,
      controls: movie.controls && movie.playsInline && !movie.autoplay,
      demo: speech.querySelector('.button')?.href,
      output: speech.querySelector('a[href$=".json"]')?.getAttribute('href'),
      hasTranscript: speech.querySelector('details')?.textContent.includes('Concord returned'),
    };
    report.exports = {};
    for (const lang of ['zh', 'en']) {
      document.querySelector('button[data-lang="'+lang+'"]').click();
      report.exports[lang] = {};
      for (const task of area.querySelectorAll('#tasks [data-task]')) {
        task.click();
        for (const sample of area.querySelectorAll('#samples [data-id]')) {
          sample.click();
          const links = [...area.querySelectorAll('#case-view a[download]')];
          if (links.length < 2) throw Error('Missing local request files: '+sample.dataset.id);
          const [json, ...audio] = links;
          const box = json.getBoundingClientRect();
          const guide = area.querySelector('#case-view .request-files a:not([download])');
          const guideBox = guide?.getBoundingClientRect();
          report.exports[lang][sample.dataset.id] = {
            request: JSON.parse(decodeURIComponent(json.href.split(',').slice(1).join(','))),
            filename: json.download, label: json.textContent.trim(),
            guide: guide?.href, guideLabel: guide?.textContent.trim(),
            guideFits: guideBox?.width > 0 && guideBox.left >= 0 && guideBox.right <= document.documentElement.clientWidth + 1,
            visible: box.width > 0 && box.left >= 0 && box.right <= document.documentElement.clientWidth + 1,
            audio: audio.map(a => [a.getAttribute('href'), a.download]),
          };
        }
      }
    }
  } catch (e) { report.error = String(e); }
  const output = document.createElement('output');
  output.id = 'guide-smoke';
  output.dataset.result = JSON.stringify(report);
  window.parent.document.body.append(output);
});
</script>
"""


def main():
    root = Path(__file__).resolve().parents[2]
    site = root / "qwen-audio-jev"
    page = (site / "request-examples.html").read_text(encoding="utf-8")
    data = (site / "demo-data.js").read_text(encoding="utf-8").split("window.JEV_DEMOS = ", 1)[1]
    demos = json.loads(data.strip().removesuffix(";"))
    chrome = os.environ.get("CHROME_BIN") or shutil.which("google-chrome") or shutil.which("chromium")
    if not chrome:
        raise SystemExit("Chrome is required (set CHROME_BIN)")
    prefix = "https://github.com/modelscope/FunASR/blob/main/examples/qwen_audio_jev/"
    for width in (390, 1280):
        with tempfile.TemporaryDirectory() as tmp:
            file = Path(tmp) / "probe.html"
            base = '<base href="' + html.escape(site.as_uri() + "/", quote=True) + '">'
            file.write_text(page.replace("<head>", "<head>" + base, 1).replace("</body>", driver + "</body>", 1), encoding="utf-8")
            frame = Path(tmp) / "viewport.html"
            frame.write_text(f'<body><iframe src="probe.html?lang=zh" width="{width}" height="900" style="border:0"></iframe></body>', encoding="utf-8")
            args = [chrome, "--headless", "--disable-gpu", "--disable-dev-shm-usage",
                    "--disable-background-networking", "--no-first-run",
                    "--user-data-dir=" + str(Path(tmp) / "profile"),
                    "--window-size=1400,1000", "--allow-file-access-from-files",
                    "--dump-dom", frame.as_uri()]
            if os.geteuid() == 0:
                args.insert(1, "--no-sandbox")
            result = subprocess.run(args, capture_output=True, text=True, timeout=40, check=True)
            parser = Result()
            parser.feed(result.stdout)
            assert len(parser.values) == 1, "Browser did not return a guide report"
            report = parser.values[0]
            assert not report.get("error"), report
            assert report["viewport"] == width, (width, report["viewport"])
            for step, lang, name, label in [
                ("initial", "zh-CN", "README_zh.md", "FunASR 乐器判断教程"),
                ("english", "en", "README.md", "FunASR instrument tutorial"),
                ("restored", "zh-CN", "README_zh.md", "FunASR 乐器判断教程"),
            ]:
                row = report[step]
                assert (row["lang"], row["href"], row["title"]) == (lang, prefix + name, label), row
                assert row["visible"] and row["fits"] and row["separate"], (width, row)
                assert row["artifact"] == "decision.json", row
            assert report["replay"], "The full-clip player no longer renders"
            speech = report["speech"]
            assert speech["controls"] and speech["visible"] and speech["hasTranscript"], speech
            assert speech["demo"] == "https://huggingface.co/spaces/FunAudioLLM/qwen-audio-jev?demo=speech-activity"
            assert (site / speech["src"]).is_file() and (site / speech["poster"]).is_file(), speech
            output = json.loads((site / speech["output"]).read_text())
            windows = output["windows"]
            assert len(windows) == 38 and windows[0]["start_seconds"] == 0
            assert windows[-1]["end_seconds"] == output["duration_seconds"] == 6.065
            assert all(a["end_seconds"] == b["start_seconds"] for a, b in zip(windows, windows[1:]))
            for lang, label in [("zh", "请求 JSON"), ("en", "Request JSON")]:
                exports = report["exports"][lang]
                assert set(exports) == {d["id"] for d in demos}
                for demo in demos:
                    item = exports[demo["id"]]
                    audio = [a["path"] for a in demo["audio"]]
                    names = [Path(p).name for p in audio]
                    expected = dict(task=demo["task"], question_id=demo["questionId"],
                                    question=demo["question"], criteria=demo["criteria"], audio=names,
                                    audio_roles=["input"] if len(audio) == 1 else ["reference", "comparison"])
                    if demo["task"] == "score":
                        expected["score_values"] = demo["scoreValues"]
                    assert item["visible"] and item["label"] == label, item
                    assert item["filename"] == demo["id"] + ".json"
                    guide = "qwen-audio-jev/README.md" if lang == "zh" else "README.md"
                    assert item.get("guide") == "https://github.com/QwenAudio/QwenAudio.github.io/blob/main/" + guide + "#run-funasr"
                    assert item["guideFits"] and item["guideLabel"] == ("用 FunASR 运行" if lang == "zh" else "Run with FunASR")
                    assert '<a id="run-funasr"></a>' in (root / guide).read_text(encoding="utf-8")
                    assert item["audio"] == list(map(list, zip(audio, names)))
                    assert all((site / p).is_file() for p in audio)
                    assert item["request"] == expected
                    assert list(item["request"]["criteria"]) == list(demo["criteria"])
            print(f"{width}px: {len(demos)} local request exports match in both languages")
            print(f"{width}px: Chinese -> English -> Chinese, guide target, layout and player OK")


if __name__ == "__main__":
    main()
