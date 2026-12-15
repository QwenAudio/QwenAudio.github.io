(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const text = window.JevUI.text, files = window.CaptionFiles;
  const first = '1\n00:00:00,500 --> 00:00:04,800\n[First reading]\n';
  const both = first + '\n2\n00:00:06,000 --> 00:00:09,510\n[Second reading]\n';
  const vad = JSON.stringify(window.CaptionDemo, null, 2);
  const demo = {units:16000, format:'srt', count:152160, scores:files.probabilities(vad,152160)};
  let player = get('audio');
  const fields = ['wav','vad','srt'].map(get);
  const seconds = n => (n/16000).toFixed(3);
  const interval = r => 'start_ms' in r ? (r.start_ms/1000).toFixed(3)+' – '+(r.end_ms/1000).toFixed(3)+' s' :
    seconds(r.start_sample)+' – '+seconds(r.end_sample)+' s';
  const download = (id, type, value) => {
    get(id).href = 'data:'+type+';charset=utf-8,'+encodeURIComponent(value);
  };
  download('predictions','application/json',vad+'\n');
  download('first','text/plain',first);
  download('both','text/plain',both);

  let input, report, localURL, active, marker, failure, generation = 0;
  let complete = false;
  function paint() {
    const canvas = get('timeline');
    const width = canvas.width = canvas.clientWidth * 2, height = canvas.height = canvas.clientHeight * 2;
    const ctx = canvas.getContext('2d'), x = width/input.count;
    const bottom = height-56;
    if (report.caption_check) {
      ctx.fillStyle = '#4d4ec4';
      input.scores.forEach((p,i) => {
        const start = i*2560;
        const w = Math.min(2560,input.count-start)*x;
        ctx.fillRect(start*x,bottom,Math.max(1,w-1.5),-Math.max(1,p*(bottom-6)));
      });
      ctx.fillStyle = '#ab4735';
      ctx.fillRect(0,bottom-report.threshold*(bottom-6),width,2);
    }
    const top = report.caption_check ? bottom : (height-56)/2;
    ctx.fillStyle = '#178475';
    for (const [a,b] of input.cues) ctx.fillRect(a*x,top+8,Math.max(1,(b-a)*x),17);
    ctx.fillStyle = '#efa91c';
    for (const g of (report.caption_check || report).gaps) {
      const a = report.caption_check ? g.start_sample : g.start_ms*input.units/1000;
      const b = report.caption_check ? g.end_sample : g.end_ms*input.units/1000;
      ctx.fillRect(a*x,top+31,Math.max(1,(b-a)*x),18);
    }
    position();
  }

  function position() {
    get('cursor').style.left = Math.min(100, player.currentTime*input.units/input.count*100)+'%';
  }

  function clearActive() {
    if (active) active.button.setAttribute('aria-pressed','false');
    active = null;
  }

  function tick() {
    position();
    if (active && player.currentTime >= active.end) player.pause();
    if (!player.paused) marker = requestAnimationFrame(tick);
  }
  for (const el of [get('audio'),get('video')]) {
    el.onplay = () => {
      if (el === player) { cancelAnimationFrame(marker); tick(); }
    };
    el.onpause = () => {
      if (el === player && el.paused) { cancelAnimationFrame(marker); clearActive(); }
    };
    el.onseeked = () => { if (el === player && el.paused) position(); };
    el.ontimeupdate = () => { if (el === player && active && el.currentTime >= active.end) el.pause(); };
  }

  function playButton(region) {
    const button = document.createElement('button');
    button.textContent = '▶ '+interval(region);
    button.setAttribute('aria-pressed','false');
    button.onclick = async () => {
      if (active && active.button === button) {
        player.pause();
        clearActive();
        return;
      }
      clearActive();
      active = {button, end:'end_ms' in region ? region.end_ms/1000 : region.end_sample/16000};
      button.setAttribute('aria-pressed','true');
      try {
        player.currentTime = 'start_ms' in region ? region.start_ms/1000 : region.start_sample/16000;
        await player.play();
      } catch {
        if (active && active.button === button) {
          clearActive();
          get('summary').textContent = text('无法复听，请检查媒体文件。','Playback failed. Check the media file.');
        }
      }
    };
    return button;
  }

  function describe() {
    document.title = text('检查字幕漏句','Find missing captions')+' · Qwen-Audio-Jev';
    get('source').textContent = localURL ? text('本机文件','Local media') : text('练习录音','Practice recording');
    get('toggle').textContent = complete ? text('移除第二条字幕','Remove second cue') : text('补上第二条字幕','Add second cue');
    const timing = !report.caption_check;
    const check = report.caption_check || report;
    get('hint').textContent = timing ?
      text('按字幕时间列出完整空档，可能包含静音或音乐。这里只检查时间。','These gaps come from caption times alone. They may contain silence or music.') :
      text('黄色标记可能漏掉轻声，也可能标出噪声。请切换到全部空档，听完字幕之间的停顿。','Quiet words can be missed and noise can trigger a marker. Switch to all gaps to hear the full pause.');
    const n = check.gaps.length;
    const detail = n === 1 ? ' ('+interval(check.gaps[0])+')' : '';
    const limit = check.min_gap_ms;
    const summary = get('summary');
    summary.classList.toggle('clear', n === 0);
    const cues = check.cues_used ? text('字幕 '+check.cues_used+' 条','Cues used · '+check.cues_used) :
      text('没有可用字幕','No usable cues');
    const result = n ? text('待核对 '+n+' 处','Gaps to check · '+n)+detail :
      text('没有至少 '+limit+' 毫秒的缺口。','No gaps of '+limit+' ms or longer.');
    summary.textContent = cues+' · '+result;
    get('timeline').setAttribute('aria-label',timing ? text('字幕与空档时间轴','Captions and uncovered time') :
      text('人声、字幕与缺口时间轴','Speech, captions and gaps on the original timeline'));
    get('error').textContent = failure ? errors[failure]() : '';
  }

  function update() {
    player.pause();
    clearActive();
    const threshold = get('threshold').valueAsNumber/100;
    get('level').value = threshold.toFixed(2);
    const timing = get('whole').checked;
    const minimum = Number(get('minimum').value);
    for (const id of ['threshold-control','context-control','speech-key']) get(id).hidden = timing;
    get('plot').classList.toggle('timing',timing);
    report = timing ? files.coverage(input, minimum) :
      files.check(input, threshold, minimum, get('context').checked ? 160 : 0);
    get('end').textContent = (input.count/input.units).toFixed(3)+' s';
    get('replay').replaceChildren(...(timing ? report.gaps : report.regions).map(playButton));
    get('json').download = timing ? 'coverage.json' : 'regions.json';
    get('track').download = timing ? 'uncovered.vtt' : 'gaps.vtt';
    download('json','application/json',JSON.stringify(report,null,2)+'\n');
    download('track','text/vtt',files.vtt((report.caption_check || report).gaps, timing));
    describe();
    paint();
  }

  const errors = {
    asr: () => text('请使用一份带时间戳的 UTF-8 转写 JSON。Tiny 的 vad.json 请放在第 3 项。','Choose one UTF-8 timed ASR result. Use the third field for Tiny vad.json.'),
    duplicate: () => text('JSON 有重复字段，请核对原始导出。','Duplicate JSON fields. Check the original export.'),
    asrtime: () => text('请核对起止时间。Whisper 和 Transformers 用秒，whisper.cpp 和 FunASR 用整数毫秒。','Check start and end times. Whisper and Transformers use seconds. whisper.cpp and FunASR use whole milliseconds.'),
    markup: () => text('请先移除样式、控制字符或时间箭头。取消勾选仍可下载时间轨。','Remove markup, controls or timing arrows. Uncheck the box to download times only.'),
    choose: () => text('请先选择媒体文件和字幕。','Choose local media and captions first.'),
    media: () => text('浏览器无法确定媒体时长。请换用能在本机播放的文件。','Cannot read a finite duration. Choose a file this browser can play.'),
    size: () => text('文件过大，请按上方限制选择短录音和对应文件。','Check the file size limits above. Use a shorter matching set.'),
    wav: () => text('请使用完整的单声道 16 kHz PCM16 WAV。','Use an intact mono 16 kHz PCM16 WAV.'),
    duration: () => text('预测与 WAV 的采样点数不一致，请核对录音。','The sample counts differ. Use predictions from this WAV.'),
    vad: () => text('请使用同一录音的完整 Tiny 流式 vad.json，问题 ID 为 vad。','Use one complete Tiny streaming JSON with question ID vad for this WAV.'),
    clock: () => text('字幕起止时间倒置或超出媒体时长。','Check for reversed captions or times beyond the media duration.'),
    srt: () => text('请使用普通 UTF-8 SRT 或 WebVTT，条目间空一行。','Use plain UTF-8 SRT or WebVTT with a blank line between cues.'),
    read: () => text('文件读取失败，请选择可在本机读取的文件。','Cannot read these files. Check local access.')
  };

  function changeSource(next, file) {
    player.pause();
    cancelAnimationFrame(marker);
    clearActive();
    const oldURL = localURL;
    localURL = file ? URL.createObjectURL(file) : null;
    input = next;
    const target = get(input.video ? 'video' : 'audio');
    if (player !== target) {
      player.hidden = true;
      player.removeAttribute('src');
      player.load();
      player = target;
    }
    player.hidden = false;
    player.src = localURL || '../speech-regions/demo.wav';
    if (oldURL) URL.revokeObjectURL(oldURL);
    get('toggle').hidden = get('intro').hidden = Boolean(localURL);
    get('restore').hidden = !localURL;
    get('whole').checked = get('whole').disabled = !input.scores;
    update();
  }

  let cancelProbe;
  // Media stays in a local object URL. Avoid reading a whole video into JS memory.
  function metadata(file) {
    return new Promise((resolve,reject) => {
      const probe = document.createElement('video');
      const url = URL.createObjectURL(file);
      const timeout = setTimeout(() => finish(), 12000);
      function finish(result) {
        clearTimeout(timeout);
        cancelProbe = probe.onloadedmetadata = probe.onerror = null;
        probe.removeAttribute('src');
        probe.load();
        URL.revokeObjectURL(url);
        if (result) resolve(result);
        else reject(new Error('media'));
      }
      cancelProbe = () => finish();
      probe.onloadedmetadata = () => {
        const count = Math.round(probe.duration*1000);
        finish(Number.isSafeInteger(count) && count > 0 && {count, units:1000, video:probe.videoWidth>0});
      };
      probe.onerror = cancelProbe;
      probe.preload = 'metadata';
      probe.src = url;
    });
  }

  function example() {
    return {...demo, cues:files.captions(complete ? both : first, demo.count)};
  }
  function resetSettings() {
    get('threshold').value = 50;
    get('minimum').value = '480';
    get('context').checked = true;
  }
  function invalidate() {
    generation++;
    if (cancelProbe) cancelProbe();
    get('remove-vad').hidden = !get('vad').files.length;
    get('apply').disabled = false;
    failure = null;
    get('error').textContent = '';
    // A changed or invalid selection must not leave the previous recording active.
    if (localURL) changeSource(example());
  }
  function restore() {
    complete = false;
    resetSettings();
    invalidate();
    fields.forEach(field => { field.value = ''; });
    pending = prepare();
    get('remove-vad').hidden = true;
    changeSource(example());
    get('toggle').focus();
  }
  for (const field of fields) field.onchange = invalidate;
  const sample = {sentence_info:[
    {start:0, end:3000, text:'Original reading'},
    {start:6000, end:9000, text:'Same reading with less noise'}
  ]};
  download('sample-json','application/json',JSON.stringify(sample,null,2)+'\n');
  const transcript = window.CaptionTranscript;
  const include = get('include-text');
  const names = {funasr:'FunASR', whisper:'Whisper', whisper_cpp:'whisper.cpp', transformers:'Transformers'};
  const choices = ['srt','vtt'];
  let selected, converted, problem, request = 0;
  const describeConversion = () => {
    get('asr-error').textContent = problem ? errors[problem]() : '';
    if (!converted) return;
    const {format, cues, skipped} = converted;
    get('asr-status').textContent = names[format]+' · '+text('已保留 '+cues.length+' 条 · 已跳过 '+skipped+' 条',
      cues.length+' cues · '+skipped+' skipped');
    get('asr-info').textContent = include.checked ?
      text('字幕将包含原文，连续空白合并。请先核对再分享。','Downloads include words with spaces normalized. Check before sharing.') :
      text('只导出编号和时间，跳过空白及取整后时长为零的条目。','Cue numbers and times only. Blank or zero-length cues after rounding are skipped.');
  };

  function dropTracks() {
    for (const ext of choices) {
      const a = get('asr-'+ext);
      if (a.hasAttribute('href')) URL.revokeObjectURL(a.href);
      a.removeAttribute('href');
      a.removeAttribute('download');
      a.textContent = '';
    }
  }
  function writeTracks() {
    dropTracks();
    problem = null;
    if (converted) {
      try {
        const contents = transcript.render(converted,include.checked);
        for (const ext of choices) {
          const a = get('asr-'+ext);
          const type = ext === 'srt' ? 'application/x-subrip' : 'text/vtt';
          a.textContent = a.download = (include.checked ? 'captions.' : 'timing.')+ext;
          a.href = URL.createObjectURL(new Blob([contents[ext]],{type:type+';charset=utf-8'}));
        }
      } catch (e) {
        dropTracks();
        problem = e.message === 'markup' ? 'markup' : 'read';
      }
    }
    describeConversion();
  }
  async function decode(file, name) {
    const bytes = await file.arrayBuffer();
    try { return new TextDecoder('utf-8',{fatal:true}).decode(bytes); }
    catch { throw new Error(name); }
  }
  async function prepare(useSample=false) {
    const id = ++request;
    converted = problem = null;
    include.checked = false;
    get('conversion').hidden = true;
    get('sample-info').hidden = !useSample;
    get('try-json').hidden = Boolean(get('srt').files.length);
    dropTracks();
    describeConversion();
    selected = useSample ? new File([JSON.stringify(sample)],'missing.json') : get('srt').files[0];
    if (!selected || !/\.json$/i.test(selected.name)) return;
    try {
      if (selected.size > 1048576) throw new Error('size');
      const raw = await decode(selected,'asr');
      if (id !== request) return;
      converted = transcript.parse(raw);
      get('conversion').hidden = false;
      writeTracks();
    } catch (e) {
      if (id !== request) return;
      problem = Object.hasOwn(errors,e.message) ? e.message : 'read';
      describeConversion();
    }
  }
  let pending;
  get('srt').onchange = () => { invalidate(); pending = prepare(); };
  get('try-json').onclick = () => { invalidate(); pending = prepare(true); };
  include.onchange = writeTracks;
  document.addEventListener('jev-language',describeConversion);
  function openFiles() {
    get('local').open = true;
    get('local').scrollIntoView({block:'start'});
  }
  get('open-files').onclick = openFiles;
  window.addEventListener('hashchange',() => { if (location.hash === '#local') openFiles(); });

  get('remove-vad').onclick = () => { get('vad').value = ''; invalidate(); };
  get('clear').onclick = get('restore').onclick = restore;
  get('apply').onclick = async () => {
    invalidate();
    const token = generation;
    const chosen = fields.map(f => f.files[0]);
    get('apply').disabled = true;
    try {
      const [media, predictions] = chosen;
      const subtitles = selected;
      if (!media || !subtitles) throw new Error('choose');
      if (subtitles.size > 1048576 || (predictions &&
          (media.size > 20*1048576 || predictions.size > 4*1048576))) throw new Error('size');
      const json = /\.json$/i.test(subtitles.name);
      if (json) await pending;
      if (token !== generation) return;
      if (json && !converted) return;
      const raw = json ? null : await decode(subtitles,'srt');
      if (token !== generation) return;
      const format = json ? converted.format : /\.vtt$/i.test(subtitles.name) ? 'vtt' : 'srt';
      let next;
      if (predictions) {
        const count = files.samples(await media.arrayBuffer());
        const scores = files.probabilities(await decode(predictions,'vad'),count);
        next = {count, scores, units:16000};
      } else {
        if (!/\.(?:wav|mp3|webm|m4a|mp4)$/i.test(media.name)) throw new Error('media');
        next = await metadata(media);
      }
      if (token !== generation) return;
      const units = next.units/1000;
      const cues = json ? converted.cues.map(({start,end}) => {
        if (end > Math.ceil(next.count/units)) throw new Error('clock');
        return [Math.min(start*units,next.count), Math.min(end*units,next.count)];
      }) : files.captions(raw, next.count, format, units);
      changeSource({...next, cues, format}, media);
      get('local').open = false;
      get('restore').focus();
    } catch (e) {
      if (token !== generation) return;
      failure = Object.hasOwn(errors,e.message) ? e.message : 'read';
      describe();
    } finally {
      if (token === generation) get('apply').disabled = false;
    }
  };
  get('toggle').onclick = () => { complete = !complete; input = example(); update(); };
  get('reset').onclick = () => { resetSettings(); update(); };
  get('threshold').oninput = get('minimum').onchange = get('context').onchange = get('whole').onchange = update;
  document.addEventListener('jev-language', describe);
  window.addEventListener('resize',paint);
  input = example();
  document.body.classList.add('interactive');
  get('toggle').hidden = false;
  pending = prepare();
  update();
  if (location.hash === '#local') openFiles();
})();
