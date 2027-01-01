"""Exercise Jev's live demo, listening lab and saved demo links in Chrome."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from queue import Empty, Queue
import shutil
import subprocess
import tempfile
from threading import Thread


PROBE = """<!doctype html><meta charset="utf-8">
<body><iframe style="border:0;height:900px"></iframe>
<script>
(async () => {
  const frame = document.querySelector('iframe');
  const width = Number(new URLSearchParams(location.search).get('width'));
  frame.style.width = width + 'px';
  const home = '/qwen-audio-jev/index.html';
  const workbench = '/qwen-audio-jev/request-examples.html';
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const doc = () => frame.contentDocument;
  const wait = async (condition, message) => {
    for (let i = 0; i < 120; i++) {
      if (condition()) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw Error(message + ' at ' + frame.contentWindow.location.href);
  };
  const localized = () => doc().querySelector('button[data-lang][aria-pressed="true"]');
  const ready = (path, hash) => doc().readyState !== 'loading' &&
    doc().location.pathname === path && doc().location.hash === hash && localized();
  const target = element => element.getBoundingClientRect().top;
  const workbenchReady = hash => ready(workbench, hash) && doc().querySelector(hash);
  const checkRecordingLinks = (demo, lang) => {
    const section = doc().querySelector('section[aria-labelledby="own-audio"]');
    const link = section?.querySelector('a[aria-describedby="upload-note"]');
    assert(link?.href === 'https://funaudiollm-qwen-audio-jev.hf.space/?demo=' + demo,
           'Wrong hosted task for ' + demo);
    assert(section.querySelector('#upload-note')?.innerText.includes(lang === 'zh' ? '上传' : 'uploads'),
           'Missing localized upload notice for ' + demo);
    assert(section.querySelector('a[href^="https://github.com/"]')?.innerText.includes('CPU'),
           'Missing local alternative for ' + demo);
  };
  let previousTop;
  try {
    for (const hash of ['#demos', '#library']) {
      frame.src = home + '?entry=' + hash.slice(1) + hash;
      await wait(() => ready(home, hash) && doc().querySelector('#library #reader audio[src]'),
                 'Listening player did not render for ' + hash);
      await wait(() => {
        const top = target(doc().querySelector('#library'));
        return top >= -5 && top < 200;
      }, 'Fragment did not scroll to listening lab ' + hash);
      const top = target(doc().querySelector('#library'));
      if (previousTop !== undefined)
        assert(Math.abs(top - previousTop) < 5, 'Saved anchors land at different locations');
      previousTop = top;
    }
    assert(frame.contentWindow.innerWidth === width, 'Incorrect viewport width');
    const selected = () => doc().querySelector('#case-select')?.value;
    const checkCase = async (query, id) => {
      const previous = doc();
      frame.src = home + query;
      await wait(() => doc() !== previous && selected() === id, 'Wrong recording for ' + query);
      const files = [...doc().querySelectorAll('#reader audio')].map(a => a.getAttribute('src'));
      const expected = frame.contentWindow.JEV_CASES.find(c => c.id === id).audio;
      assert(files.join() === expected.map(a => 'audio/' + a.file).join(), 'Wrong audio for ' + id);
    };
    await checkCase('?case=N07#library', 'N07');
    assert(doc().querySelector('#scene-output [data-open]').dataset.open === 'N07', 'Lost cover scene');
    // The case picker can be ready before the deferred capability panel.
    await wait(() => doc().querySelectorAll('#cap-left button').length >= 4,
               'Missing capability buttons for N07');
    doc().querySelectorAll('#cap-left button')[3].click();
    const example = doc().querySelector('#cap-examples a');
    assert(new URL(example.href).searchParams.get('case') === 'N07', 'Topic link lost the recording');
    const speaker = doc().querySelector('#scene-output a');
    assert(new URL(speaker.href).searchParams.get('case') === 'N07', 'Cover link lost the recording');
    doc().querySelector('#filters [data-group=T]').click();
    const picker = doc().querySelector('#case-select');
    picker.value = 'T02';
    picker.dispatchEvent(new Event('change'));
    doc().querySelector('button[data-lang=zh]').click();
    const shared = new URL(doc().location.href);
    assert(shared.searchParams.get('lang') === 'zh', 'Share URL lost Chinese');
    assert(shared.searchParams.get('case') === 'T02' && shared.hash === '#library', 'Stale share URL');
    frame.contentWindow.history.back();
    await wait(() => selected() === 'T01', 'Back did not restore the previous recording');
    await checkCase(shared.search + shared.hash, 'T02');
    assert(doc().documentElement.lang === 'zh-CN', 'Shared case did not open in Chinese');
    doc().querySelector('button[data-lang=en]').click();
    await checkCase('?case=unknown#demos', 'C01');
    const checkLocale = (lang, label) => {
      assert(doc().documentElement.lang === (lang === 'en' ? 'en' : 'zh-CN'), 'Expected language ' + lang);
      assert(doc().querySelector('button[data-lang="' + lang + '"][aria-pressed="true"]'), 'Wrong active button');
      const paper = doc().querySelector('header a.paper');
      assert(paper && paper.textContent === label, 'Unexpected report label for ' + lang);
      assert(paper.href === 'https://arxiv.org/abs/2610.21614', 'Incorrect technical report destination');
      for (const study of ['confidence', 'banking-calls', 'speech-commands', 'fleurs', 'listener-votes', 'speech-quality']) {
        assert(doc().querySelector('a[href="' + study + '/?lang=' + lang + '"]'), 'Missing ' + lang + ' link for ' + study);
      }
      const local = doc().querySelector('.hero .actions a[href^="https://github.com/"]');
      const repo = 'https://github.com/QwenAudio/Qwen-Audio-Jev';
      const path = lang === 'en' ? '#try-tiny-on-cpu' : '/blob/main/README.zh-CN.md#在-cpu-上试用-tiny';
      assert(local && local.getAttribute('href') === repo + path, 'Wrong CPU example for ' + lang);
      assert(local.innerText.trim() === (lang === 'en' ? 'Run Tiny on CPU (GitHub)' : '用 CPU 运行 Tiny（GitHub）'),
             'Wrong CPU link label for ' + lang);
    };
    checkLocale('en', 'Read paper');
    const hero = doc().querySelector('.hero .actions');
    const links = [...hero.querySelectorAll('a')];
    const live = links.find(a => a.href === 'https://huggingface.co/spaces/FunAudioLLM/qwen-audio-jev');
    assert(live && links.some(a => a.getAttribute('href') === '#library'), 'Missing hero destination');
    for (const [language, label] of [['zh', '用自己的音频体验 Jev 或 Tiny'], ['en', 'Try Jev or Tiny with your audio'], ['zh', '用自己的音频体验 Jev 或 Tiny']]) {
      doc().querySelector('button[data-lang="' + language + '"]').click();
      checkLocale(language, language === 'en' ? 'Read paper' : '技术报告');
      assert(live.innerText.trim() === label, 'Unexpected live demo label for ' + language);
      const boxes = links.map(a => a.getBoundingClientRect());
      for (const [index, box] of boxes.entries()) {
        assert(box.width && box.height && box.left >= 0 && box.right <= doc().documentElement.clientWidth + 1,
               'Clipped hero link in ' + language);
        for (const other of boxes.slice(index + 1))
          assert(box.right <= other.left + 1 || other.right <= box.left + 1 ||
                 box.bottom <= other.top + 1 || other.bottom <= box.top + 1, 'Overlapping hero links');
      }
    }
    const openHome = async query => {
      const previous = doc();
      frame.src = home + query;
      await wait(() => doc() !== previous && ready(home, ''),
                 'Homepage did not initialize for ' + query);
    };
    await openHome('');
    checkLocale('zh', '技术报告');
    doc().querySelector('button[data-lang="en"]').click();
    await openHome('?lang=zh');
    checkLocale('zh', '技术报告');
    await openHome('');
    checkLocale('en', 'Read paper');
    doc().querySelector('button[data-lang="zh"]').click();
    const labLink = doc().querySelector('#library a[href="request-examples.html?lang=zh#full-clip-demos"]');
    assert(labLink, 'No workbench link in listening lab');
    labLink.click();
    await wait(() => workbenchReady('#full-clip-demos') &&
      doc().querySelector('#full-clip-demos .workbench audio'), 'Workbench did not open from the lab');
    assert(doc().documentElement.lang === 'zh-CN', 'Workbench lost Chinese');
    assert(doc().querySelector('a[href="./?lang=zh#library"]'), 'Workbench return link lost Chinese');
    assert(doc().querySelector('a[href="speech-regions/?lang=zh"]'), 'Missing speech regions from workbench');
    for (const hash of ['#full-clip-demos', '#streaming']) {
      const previousDocument = doc();
      frame.src = home + '?lang=en&saved=' + hash.slice(1) + hash;
      await wait(() => doc() !== previousDocument && workbenchReady(hash), 'Saved link did not open the workbench ' + hash);
      assert(doc().location.search === '?lang=en' && doc().documentElement.lang === 'en', 'Saved link lost English');
    }
    assert(localStorage.getItem('jev-language') === 'zh', 'Explicit language choice lost');
    frame.src = home + '?lang=en';
    await wait(() => ready(home, '') && doc().documentElement.lang === 'en', 'Shared English URL ignored');
    const votes = doc().querySelector('a[href="listener-votes/?lang=en"]');
    assert(votes, 'Missing English listening study');
    votes.click();
    await wait(() => doc().readyState !== 'loading' && doc().location.pathname.endsWith('/listener-votes/') && localized() && doc().querySelector('#clip-a details'),
               'Listener study did not open');
    const panel = doc().querySelector('#clip-a details');
    assert(!panel.open, 'Study should start with the votes hidden');
    assert(doc().documentElement.lang === 'en', 'Study should honor the language in the link');
    panel.querySelector('summary').click();
    assert(panel.open && [...panel.querySelectorAll('meter')].map(m => m.value).join() === '0,0,2,2,2,2',
           'First recording should reveal the four-way tie');
    for (const lang of ['zh', 'en']) {
      await openHome('?lang=' + lang);
      const turn = doc().querySelector('#library a[href="turn-completion/?lang=' + lang + '"]');
      assert(turn, 'Missing turn completion example');
      turn.click();
      await wait(() => ready('/qwen-audio-jev/turn-completion/', '') && doc().querySelectorAll('.pick').length === 2,
                 'Missing turn completion players');
      checkRecordingLinks('turn-completion', lang);
      assert(doc().querySelector('#result').hidden, 'The original link must keep the answer hidden');
      const otherLang = lang === 'zh' ? 'en' : 'zh';
      doc().querySelector('[data-lang=' + otherLang + ']').click();
      assert(doc().location.search === '?lang=' + otherLang, 'Language change left a stale link');
      doc().querySelector('.pick').click();
      assert(doc().location.hash === '#result', 'The result needs a shareable address');
      const beforeReload = doc();
      frame.contentWindow.location.reload();
      await wait(() => doc() !== beforeReload && ready('/qwen-audio-jev/turn-completion/', '#result') &&
        doc().querySelectorAll('.rating:not([hidden])').length === 2, 'Missing shared predictions');
      assert(doc().querySelector('#outcome').textContent ===
        (otherLang === 'zh' ? 'Jev-Tiny 的判断' : 'Jev-Tiny’s decision'), 'Shared link exposed a personal answer');
      const threshold = doc().querySelector('#threshold');
      const decisions = () => [...doc().querySelectorAll('.rating .decision')].map(e => e.textContent).join(',');
      const reply = otherLang === 'zh' ? '接话' : 'Reply';
      const hold = otherLang === 'zh' ? '继续听' : 'Wait';
      assert(threshold.value === '50' && decisions() === [hold, reply].join(), 'Wrong default threshold');
      doc().querySelector('[data-cut="15"]').click();
      assert(decisions() === [reply, reply].join(), 'Low threshold must interrupt A');
      assert(new URL(doc().location.href).searchParams.get('threshold') === '0.15', 'Missing shared threshold');
      const beforeShare = doc();
      frame.contentWindow.location.reload();
      await wait(() => doc() !== beforeShare && doc().querySelector('#threshold')?.value === '15' &&
        decisions() === [reply, reply].join(), 'Shared threshold did not replay');
      doc().querySelector('[data-cut="100"]').click();
      assert(decisions() === [hold, hold].join(), 'High threshold should miss B');
      doc().querySelector('#reset').click();
      assert(!doc().location.search.includes('threshold') && doc().querySelector('#threshold').value === '50',
             'Reset must clear the shared threshold');
      assert(!doc().location.hash && doc().querySelectorAll('.pick:not([hidden])').length === 2,
             'Reset should restore the listening exercise');
      await openHome('?lang=' + lang);
      const captions = doc().querySelector('#library a[href="caption-gaps/?lang=' + lang + '"]');
      assert(captions, 'Missing caption link');
      captions.click();
      await wait(() => ready('/qwen-audio-jev/caption-gaps/', '') && doc().querySelector('#replay button'),
                 'Caption check did not find the missing second reading');
      const readGaps = () => JSON.parse(decodeURIComponent(doc().querySelector('#json').href.split(',')[1]));
      assert(doc().documentElement.lang === (lang === 'en' ? 'en' : 'zh-CN'), 'Wrong caption language');
      assert(readGaps().caption_check.gaps[0].start_sample === 99840, 'Incorrect gap start');
      assert(readGaps().whisper_clip_timestamps === '6.08,9.51', 'Missing replay context');
      assert(doc().querySelector('#zip').getAttribute('href') === 'jev-caption-gaps.zip', 'Missing offline exercise');
      assert(doc().querySelector('#toggle').offsetWidth > 0, 'Cannot see the add-caption button');
      doc().querySelector('#toggle').click();
      assert(readGaps().whisper_clip_timestamps === null && !doc().querySelector('#replay button'), 'Stale replay');
      doc().querySelector('[data-lang=' + (lang === 'en' ? 'zh' : 'en') + ']').click();
      assert(!readGaps().caption_check.gaps.length, 'Translation changed captions');
      assert(doc().documentElement.scrollWidth <= width, 'Caption checker overflows');
      doc().querySelector('#toggle').click();
      assert(readGaps().caption_check.gaps.length === 1, 'Cannot remove second cue');
      const timing = doc().querySelector('#whole');
      assert(timing && timing.offsetWidth && !timing.checked, 'Missing full gap option');
      timing.click();
      const coverage = readGaps();
      assert(coverage.mode === 'timing_only' && coverage.gaps.length === 2 &&
        coverage.gaps[0].end_ms === 500 && coverage.gaps[1].start_ms === 4800 &&
        coverage.gaps[1].end_ms === 9510, 'Wrong uncovered times');
      assert(!('whisper_clip_timestamps' in coverage) && !('threshold' in coverage),
             'Unscored gaps must be separate from speech decisions');
      assert(doc().querySelector('#json').download === 'coverage.json', 'Wrong coverage download');
      assert(doc().querySelector('#kit').getAttribute('href') === 'jev-caption-checker.zip', 'Missing local checker');
      doc().querySelector('#toggle').click();
      assert(readGaps().gaps[1].end_ms === 6000 && readGaps().gaps.length === 2,
             'Do not hide an uncaptioned pause');
      timing.click();
      assert(!readGaps().caption_check.gaps.length, 'Speech view lost the second cue');
      assert(doc().documentElement.scrollWidth <= width, 'Coverage view overflows');
      const api = frame.contentWindow.CaptionFiles;
      const vtt = 'WEBVTT\\n\\n00:00.000 --> 00:03.000\\nfirst\\n\\n00:06.000 --> 00:09.000\\nthird';
      const cues = api.captions(vtt, 9000, 'vtt', 1);
      const full = api.coverage({count:9000, cues, units:1000, format:'vtt'}, 480);
      assert(full.gaps.length === 1 && full.gaps[0].start_ms === 3000 && full.gaps[0].end_ms === 6000,
             'A complete WebVTT gap should survive without inference');
      const exchange = frame.contentWindow.CaptionTranscript;
      assert(exchange && doc().querySelector('#srt').accept.includes('.json'), 'Missing ASR JSON input');
      const sentence = {start:3000, end:6000, text:'secret & text', spk:4};
      for (const input of [
        {sentence_info:[sentence]}, [{sentence_info:[sentence]}],
        {segments:[{start:3,end:6,text:sentence.text}]},
        {chunks:[{timestamp:[3,6],text:sentence.text}]},
        {transcription:[{offsets:{from:3000,to:6000},text:sentence.text}]}
      ]) {
        const parsed = exchange.parse(JSON.stringify(input));
        const safe = exchange.render(parsed, false), words = exchange.render(parsed, true);
        assert(safe.srt === '1\\n00:00:03,000 --> 00:00:06,000\\nCue 1\\n\\n', 'Timing leaked text or changed the clock');
        assert(words.vtt.endsWith('00:00:03.000 --> 00:00:06.000\\nsecret &amp; text\\n\\n'), 'Bad text WebVTT');
      }
      for (const invalid of ['{"chunks":[],"chunks":[]}', '{"chunks":[{"timestamp":[0,null],"text":"a"}]}',
                             '{"segments":[],"sentence_info":[]}']) {
        let failed = false;
        try { exchange.parse(invalid); } catch { failed = true; }
        assert(failed, 'Accepted an ambiguous or incomplete transcript');
      }
      doc().querySelector('#open-files').click();
      const panel = doc().querySelector('#local');
      await wait(() => panel.open, 'Cannot open local converter');
      doc().querySelector('#try-json').click();
      await wait(() => doc().querySelector('#asr-vtt').href, 'No subtitle links');
      const include = doc().querySelector('#include-text');
      assert(!include.checked && doc().querySelector('#asr-vtt').download === 'timing.vtt', 'Text should be opt-in');
      include.click();
      assert(doc().querySelector('#asr-srt').download === 'captions.srt', 'Words not enabled');
      doc().querySelector('#clear').click();
      assert(!include.checked && !doc().querySelector('#asr-vtt').hasAttribute('href'), 'Old download after clear');
      assert(doc().documentElement.scrollWidth <= width, 'ASR converter overflows');
      doc().querySelector('[data-lang=' + lang + ']').click();
      const mediaHelp = () => {
        const help = doc().querySelector('#media-help');
        const page = lang === 'en' ? 'realtime_demo_en.md' : 'realtime_demo.md';
        assert(help && help.getAttribute('href').includes('/' + page + '#') &&
          help.textContent.includes('FFmpeg'), 'Missing localized media workaround');
      };
      mediaHelp();
      const sync = doc().querySelector('#sync');
      assert(sync && sync.getAttribute('href') === 'sync.html?lang=' + lang, 'Missing subtitle sync');
      sync.click();
      await wait(() => ready('/qwen-audio-jev/caption-gaps/sync.html', '') &&
        doc().querySelector('#solution')?.textContent.trim(), 'No sync exercise');
      assert(doc().documentElement.lang === (lang === 'en' ? 'en' : 'zh-CN'), 'Sync lost language');
      const byId = id => doc().getElementById(id);
      mediaHelp();
      const shiftAPI = frame.contentWindow.CaptionShift;
      assert(shiftAPI && !byId('save-srt').hasAttribute('href'), 'Out-of-bounds export');
      byId('solution').click();
      assert(byId('delay').value === '-800' && byId('save-srt').download === 'synced.srt', 'Correction failed');
      assert(shiftAPI.shift([{start:200,end:400,text:'a'}],-250,500).clipped === 1, 'Negative start lost');
      assert(shiftAPI.shift([{start:500,end:600,text:'a'}],20,500).removed === 1, 'Outside cue retained');
      assert(doc().documentElement.scrollWidth <= width, 'Sync screen overflows');
      byId('slides').click();
      assert(byId('viewer').getAttribute('src') === 'slides.webm', 'Missing Fun-ASR video');
      byId('solution').click();
      assert(byId('delay').value === '-600' && byId('save-vtt').download === 'synced.vtt', 'Slide correction failed');
      byId('reset').click();
      assert(!byId('save-vtt').hasAttribute('href'), 'Stale download after reset');
      byId('own').click();
      const makeSrt = doc().querySelector('#inputs a[href*="sensevoice-web"]');
      const senseVoice = 'https://funaudiollm-sensevoice-web.static.hf.space/';
      assert(makeSrt?.offsetWidth && makeSrt.href === senseVoice + (lang === 'zh' ? '?lang=zh' : ''),
             'Missing localized SenseVoice transcription link');
      assert(makeSrt.target === '_blank' && makeSrt.relList.contains('noopener'),
             'Opening the transcription page must preserve file selection');
      const hint = makeSrt.parentElement.innerText;
      assert(hint.includes(lang === 'zh' ? '本机' : 'locally') && hint.includes('32 MB') && hint.includes('256 MB'),
             'Show file and download limits before leaving the editor');
      assert(doc().documentElement.scrollWidth <= width, 'File picker overflows');
      const checker = doc();
      frame.src = home + '?lang=' + lang + '#library';
      await wait(() => doc() !== checker && ready(home, '#library') &&
        doc().querySelector('#library a[href="speech-regions/?lang=' + lang + '"]'), 'Missing lab');
      const link = doc().querySelector('#library a[href="speech-regions/?lang=' + lang + '"]');
      assert(link, 'Missing speech region exercise');
      link.click();
      await wait(() => ready('/qwen-audio-jev/speech-regions/', '') && doc().querySelectorAll('#clips button').length === 2,
                 'Missing speech regions');
      const timestamps = () => doc().querySelector('#times').textContent;
      const adjust = value => {
        const slider = doc().querySelector('#threshold');
        slider.value = value;
        slider.dispatchEvent(new frame.contentWindow.Event('input'));
      };
      assert(doc().documentElement.lang === (lang === 'en' ? 'en' : 'zh-CN'), 'Wrong speech exercise language');
      assert(doc().querySelector('a[href="../caption-gaps/?lang=' + lang + '"]'), 'Missing speech-to-caption link');
      assert(timestamps() === '0.80,4.80,6.08,9.51', 'Incorrect default timestamps');
      assert(doc().querySelector('#offline').getAttribute('href') === 'jev-speech-regions.zip', 'Missing offline download');
      checkRecordingLinks('speech-activity', lang);
      adjust(80);
      doc().querySelector('#context').click();
      assert(timestamps() === '0.96,4.32,6.24,9.51', 'Incorrect tight timestamps');
      doc().querySelector('[data-lang=' + (lang === 'en' ? 'zh' : 'en') + ']').click();
      assert(timestamps() === '0.96,4.32,6.24,9.51', 'Switching language changed the regions');
      adjust(100);
      assert(!doc().querySelector('#clips button') && !doc().querySelector('#labels').hasAttribute('href'),
             'No speech must disable label export');
      assert(doc().documentElement.scrollWidth <= width, 'Speech exercise overflows');
      doc().querySelector('#reset').click();
      assert(timestamps() === '0.80,4.80,6.08,9.51', 'Speech reset failed');
      const previous = doc();
      frame.src = home + '?lang=' + lang + '#library';
      const path = '/qwen-audio-jev/speech-quality/';
      await wait(() => doc() !== previous && ready(home, '#library') &&
        doc().querySelector('#library a[href="speech-quality/?lang=' + lang + '"]'),
        'Missing localized quality comparison');
      doc().querySelector('#library a[href="speech-quality/?lang=' + lang + '"]').click();
      await wait(() => ready(path, '') && doc().querySelectorAll('.clip .pick').length === 3,
                 'Missing quality players');
      assert(doc().documentElement.lang === (lang === 'en' ? 'en' : 'zh-CN'), 'Wrong language');
      checkRecordingLinks('tiny-score', lang);
      const limit = doc().querySelector('#replay-count');
      const chapters = doc().querySelector('#chapters a[download]');
      const guide = doc().querySelector('#chapter-guide');
      assert(chapters && chapters.getAttribute('href') === 'jev-audio-chapters.zip', 'Missing chapter pack');
      assert(guide.getAttribute('href').endsWith(lang === 'zh'
        ? '#没有字幕时按秒复听' : '#review-a-recording-without-subtitles'), 'Missing guide for this language');
      assert(limit && doc().querySelector('#result').hidden && !limit.offsetWidth, 'Premature replay order');
      doc().querySelectorAll('.pick')[0].click();
      const order = () => doc().querySelector('#order').textContent;
      assert(order() === 'B → C → A', 'Unexpected listening order');
      limit.value = '2';
      limit.dispatchEvent(new Event('change'));
      assert(order() === 'B → C', 'Unexpected six-second order');
      const scores = () => [...doc().querySelectorAll('.score')].map(el => el.innerText.trim());
      assert(!doc().querySelector('#result').hidden && scores().join() === '4.50,2.12,3.77',
             'Unexpected quality scores');
      assert(doc().querySelector('#result').innerText.includes('B'), 'Missing first replay');
      doc().querySelector('[data-lang=' + (lang === 'en' ? 'zh' : 'en') + ']').click();
      assert(doc().querySelector('#result').innerText.includes('A') &&
             doc().querySelector('.clip').classList.contains('chosen'), 'Lost selection');
      assert(order() === 'B → C' && guide.getAttribute('href').endsWith(lang === 'en'
        ? '#没有字幕时按秒复听' : '#review-a-recording-without-subtitles'), 'Language change lost replay settings');
      assert(doc().documentElement.scrollWidth <= width, 'Quality page overflows');
      doc().querySelector('#reset').click();
      assert(doc().querySelector('#result').hidden && !doc().querySelector('.chosen'),
             'Stale selection after reset');
    }
    await fetch('/result', {method:'POST', body:'passed'});
  } catch (error) { await fetch('/result', {method:'POST', body:error.message}); }
})();
</script>"""


class ProbeHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split("?", 1)[0] != "/probe":
            return super().do_GET()
        page = PROBE.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(page)))
        self.end_headers()
        self.wfile.write(page)

    def do_POST(self):
        if self.path != "/result":
            return self.send_error(404)
        self.server.results.put(self.rfile.read(int(self.headers["Content-Length"])).decode())
        self.send_response(204)
        self.end_headers()

    def log_message(self, *_args):
        pass


def verify_quality_files(root):
    """Compare the players and saved scores with the actual downloadable recording."""
    import hashlib
    import io
    import json
    import wave
    import zipfile

    site = root / "qwen-audio-jev" / "speech-quality"
    with zipfile.ZipFile(site / "speech-quality.zip") as bundle:
        assert bundle.testzip() is None
        assert sorted(bundle.namelist()) == sorted([
            "clips/demo.wav", "clips/SOURCE.txt", "clips/demo.srt", "clips/demo.vtt",
            "clips/funasr.json", "clips/transformers.json", "clips/whisper.json",
            "clips/whisper_cpp.json", "clips-review/quality.vtt", "clips-review/review.json",
        ])
        source_id = b"6930-75918-0000"
        assert source_id in bundle.read("clips/SOURCE.txt"), "Credit the reference WAV, not the comparison"
        assert source_id in (site / "index.html").read_bytes()
        assert b"CC BY 4.0" in bundle.read("clips/SOURCE.txt")
        rows = json.loads(bundle.read("clips-review/review.json"))["segments"]
        assert [row["rank"] for row in rows] == [3, 1, 2]
        assert [round(row["quality"], 2) for row in rows] == [4.50, 2.12, 3.77]
        with wave.open(io.BytesIO(bundle.read("clips/demo.wav"))) as audio:
            assert audio.getparams()[:4] == (1, 2, 16000, 144000)
            for name, row in zip("abc", rows):
                assert row["start_frame"] == audio.tell()
                with wave.open(str(site / f"{name}.wav")) as clip:
                    assert clip.getparams()[:4] == (1, 2, 16000, 48000)
                    assert clip.readframes(48000) == audio.readframes(48000)
                assert row["end_frame"] == audio.tell()

        regions = site.parent / "speech-regions"
        pack = regions / "jev-speech-regions.zip"
        assert pack.is_file(), "Missing speech regions exercise"
        assert hashlib.sha256(pack.read_bytes()).hexdigest() == (
            "4c4bafe15440fb82bc675ab9f728a01186b10610d9efbb3ec52b9682479f8596"
        )
        with zipfile.ZipFile(pack) as files:
            assert files.testzip() is None
            assert (regions / "demo.wav").read_bytes() == files.read("demo.wav")
            assert json.loads(files.read("regions.json"))["whisper_clip_timestamps"] == "0.80,4.80,6.08,9.51"
            assert b"CC BY 4.0" in files.read("README.md")
        gaps = regions.parent / "caption-gaps" / "jev-caption-gaps.zip"
        assert gaps.is_file(), "Missing caption exercise"
        assert hashlib.sha256(gaps.read_bytes()).hexdigest() == (
            "7d4c5b5803c818d8ff88a08533ce3702540d98872198d7c04cfba0db463c8c37"
        )
        with zipfile.ZipFile(gaps) as files:
            assert files.testzip() is None
            assert files.read("demo.wav") == (regions / "demo.wav").read_bytes()
            assert b"00:00:06.240 --> 00:00:09.510" in files.read("gaps.vtt")
            assert files.read("both.srt").startswith(files.read("partial.srt"))
            assert json.loads(files.read("regions.json"))["whisper_clip_timestamps"] == "6.08,9.51"
        checker = gaps.with_name("jev-caption-checker.zip")
        assert checker.is_file(), "Missing offline caption checker"
        with zipfile.ZipFile(checker) as archive:
            assert "sync.html" in archive.namelist(), "Missing offline subtitle sync"
            for asset in ("sync.css", "slides.webm", "shift.js", "sync.js"):
                expected = (checker.parent / asset).read_bytes()
                if asset == "sync.js":
                    expected = expected.replace(b"../speech-regions/demo.wav", b"demo.wav")
                assert archive.read(asset) == expected
            assert b"00:00:00,500 --> 00:00:04,005" in archive.read("sync/reading.srt")
            assert len(json.loads(archive.read("sync/sample.json"))["sentence_info"]) == 3
            assert b"Apache License" in archive.read("sync/LICENSE-Fun-ASR")
            assert b"Timed captions" in archive.read("README.md")
            assert hashlib.sha256((checker.parent / "fun-asr-captions.zip").read_bytes()).hexdigest() == (
                "eb01f75f3e3e5adfa87bea2862900c319279f8985688285ff4169a80fe9e93d1"
            )
            assert archive.testzip() is None
            assert archive.read("demo.wav") == (regions / "demo.wav").read_bytes()
            assert "transcript.js" in archive.namelist(), "Missing offline ASR converter"
            assert archive.read("transcript.js") == (checker.parent / "transcript.js").read_bytes()
            for name in ("README.md", "review_transcript.py"):
                assert source_id in archive.read(name) and b"6930-76324-0000" not in archive.read(name)
            for name in ("index.html", "sync.html"):
                assert b"media_captions.py" in archive.read(name)
            assert hashlib.sha256(archive.read("media_captions.py")).hexdigest() == (
                "c51ba4bc2743d831efdfcb37022cd449302eb3774412992069a3e7dfab4c208c"
            )
            assert archive.read("noise/meeting.wav") == bundle.read("clips/demo.wav")
            assert b"def export_captions(" in archive.read("review_transcript.py")
            assert b"MIT License" in archive.read("LICENSE-Jev.txt")
            assert len(json.loads(archive.read("inputs/missing.json"))["sentence_info"]) == 2
            for name in ("whisper", "whisper_cpp", "transformers", "funasr"):
                assert json.loads(archive.read(f"inputs/{name}.json"))
            assert archive.read("files.js") == (checker.parent / "files.js").read_bytes()
            assert archive.read("check.js") == (checker.parent / "check.js").read_bytes().replace(
                b"../speech-regions/demo.wav", b"demo.wav"
            )
            assert b"coverage" in archive.read("index.html")
            assert b"03,000 --> 00:00:06,000" not in archive.read("noise/omitted.srt")
            assert b"03,000 --> 00:00:06,000" in archive.read("noise/meeting.srt")
            assert len(json.loads(archive.read("noise/vad.json"))["steps"]) == 57
            assert b"CC BY 4.0" in archive.read("README.md")
        archive = site / "jev-audio-chapters.zip"
        assert archive.is_file(), "Missing recording chapter download"
        assert hashlib.sha256(archive.read_bytes()).hexdigest() == (
            "81d2fdf5aedbe3a14be04667c4ab00c26914896af359e0aea9d126d53ac7a6ec"
        )
        with zipfile.ZipFile(archive) as chapters:
            assert chapters.testzip() is None
            assert chapters.read("chapter-clips/demo.wav") == bundle.read("clips/demo.wav")
            assert source_id in chapters.read("examples/review_transcript.py")
            ref = chapters.read("examples/audios/noul-reference.wav")
            assert hashlib.sha256(ref).hexdigest() == (
                "103c3f15eb3715ebc6243d142244128a3ac39b6bfae315baa6b8dc4a8be14aa8"
            )
            with wave.open(io.BytesIO(ref)) as original, wave.open(str(site / "a.wav")) as first:
                assert first.readframes(48000) == original.readframes(48000)
            assert chapters.read("chapter-clips/SOURCE.txt") == bundle.read("clips/SOURCE.txt")
            assert chapters.read("windows/quality.vtt") == bundle.read("clips-review/quality.vtt")
            assert chapters.read("rated.mka").startswith(bytes.fromhex("1a45dfa3"))
            assert b"--window-seconds" in chapters.read("examples/review_transcript.py")
            assert b"CC BY 4.0" in chapters.read("chapter-clips/SOURCE.txt")
            assert chapters.read("LICENSE") and chapters.read("windows/player.html")
            expected = [";FFMETADATA1"]
            for row in rows:
                title = f'Clip {row["index"]} | {row["quality"]:.2f}/5 | Replay {row["rank"]}'
                expected.extend(("[CHAPTER]", "TIMEBASE=1/16000", f'START={row["start_frame"]}',
                                 f'END={row["end_frame"]}', "title=" + title))
            assert chapters.read("windows/quality.ffmeta").decode().splitlines() == expected


def main():
    verify_quality_files(Path(__file__).resolve().parents[2])
    chrome = os.environ.get("CHROME_BIN") or shutil.which("google-chrome") or shutil.which("chromium")
    if not chrome:
        raise SystemExit("Chrome is required (set CHROME_BIN)")
    root = Path(__file__).resolve().parents[2]
    handler = partial(ProbeHandler, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        server.results = Queue()
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            for width in (390, 1280):
                url = f"http://127.0.0.1:{server.server_port}/probe?width={width}"
                browser_locale = "zh-CN,zh,en" if width == 390 else "en-US,en"
                # Chrome helpers can finish writing their disposable profile after the browser exits.
                with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp:
                    args = [chrome, "--headless", "--disable-gpu", "--disable-dev-shm-usage",
                            "--disable-background-networking", "--no-first-run", "--window-size=1400,1000",
                            "--force-prefers-reduced-motion", "--accept-lang=" + browser_locale, "--user-data-dir=" + temp,
                            "--remote-debugging-port=0", url]
                    if os.geteuid() == 0:
                        args.insert(1, "--no-sandbox")
                    with subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) as proc:
                        try:
                            report = server.results.get(timeout=45)
                        except Empty:
                            raise AssertionError(f"{width}px: Chrome did not return a result") from None
                        finally:
                            proc.terminate()
                assert report == "passed", f"{width}px: {report}"
                print(f"{width}px: subtitle sync, ASR JSON export, full caption timeline, caption gaps, speech regions, bilingual live demo, listening lab, workbench, ranked chapters, quality replay and saved links passed")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
