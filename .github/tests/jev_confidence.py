"""Exercise the real ESC-10 controls and their fold-5 results in headless Chrome."""
import contextlib
import functools
import http.server
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading
import urllib.parse

root = Path(__file__).resolve().parents[2]
page_path = "/qwen-audio-jev/confidence/"
driver = """
<script>
addEventListener("load", () => {
  const ready = setInterval(() => {
    if (!document.querySelector(".result-card")) return;
    clearInterval(ready);
    const $ = id => document.getElementById(id);
    function choose(id, value) {
      $(id).value = value;
      $(id).dispatchEvent(new Event("change"));
    }
    const result = document.createElement("output");
    try {
      const count = model => [...document.querySelectorAll('[data-model="' + model + '"] dd')].map(x => Number(x.textContent));
      if (!$("comparison-result").textContent.includes("400")) throw Error("Incomplete five-fold data");
      document.querySelector("[data-lang=en]").click();
      choose("fold", "5");
      choose("cutoff", "0.95");
      if (count("original").join() !== "53,45,8,27" || count("tuned").join() !== "62,61,1,18")
        throw Error("Unexpected fold-5 counts");
      if ($("recording").value !== "5-213802-A-12.wav" || $("player").hidden ||
          !$("clip").textContent.includes("laribum")) throw Error("Missing credited fold-5 error");
      choose("cutoff", "0.99");
      if (!$("recording").disabled || !$("player").hidden || $("player").hasAttribute("src"))
        throw Error("Stale audio for empty selection");
      choose("model", "original");
      if (count("original").join() !== "43,38,5,37" || $("recording").options.length !== 5)
        throw Error("Original-model errors missing");
      result.id = "confidence-pass";
    } catch (error) { result.textContent = error.message; }
    document.body.append(result);
  }, 20);
});
</script>
"""


class Server(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if urllib.parse.urlsplit(self.path).path != page_path:
            return super().do_GET()
        content = (root / page_path.strip("/") / "index.html").read_text()
        body = content.replace("</body>", driver + "</body>").encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    rows = json.loads((root / page_path.strip("/") / "predictions.json").read_text())
    assert len(rows) == len({row["filename"] for row in rows}) == 400
    assert all(sum(r["fold"] == fold for r in rows) == 80 for fold in range(1, 6))
    browser = os.environ.get("CHROME_BIN") or shutil.which("google-chrome") or shutil.which("chromium")
    if not browser:
        raise SystemExit("Chrome is required (set CHROME_BIN)")
    handler = functools.partial(Server, directory=root)
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as host:
        threading.Thread(target=host.serve_forever, daemon=True).start()
        with tempfile.TemporaryDirectory() as profile, contextlib.ExitStack() as cleanup:
            cleanup.callback(host.shutdown)
            url = f"http://127.0.0.1:{host.server_port}{page_path}"
            args = [browser, "--headless", "--no-sandbox", "--disable-dev-shm-usage",
                    "--disable-gpu", "--virtual-time-budget=3000", "--dump-dom",
                    "--user-data-dir=" + profile, url]
            dom = subprocess.run(args, capture_output=True, text=True, check=True, timeout=45).stdout
            assert '<output id="confidence-pass">' in dom, dom[-1200:]
    print("Verified five test folds, original and fine-tuned counts, and the credited error player.")
