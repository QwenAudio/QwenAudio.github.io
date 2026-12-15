(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const text = window.JevUI.text, files = window.CaptionFiles;
  const first = '1\n00:00:00,500 --> 00:00:04,800\n[First reading]\n';
  const both = first + '\n2\n00:00:06,000 --> 00:00:09,510\n[Second reading]\n';
  const vad = JSON.stringify(window.CaptionDemo, null, 2);
  const demo = {count:152160, scores:files.probabilities(vad,152160)};
  const audio = get('audio');
  const fields = ['wav','vad','srt'].map(get);
  const seconds = n => (n/16000).toFixed(3);
  const interval = r => seconds(r.start_sample)+' – '+seconds(r.end_sample)+' s';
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
    ctx.fillStyle = '#4d4ec4';
    input.scores.forEach((p,i) => {
      const start = i*2560;
      const w = Math.min(2560,input.count-start)*x;
      ctx.fillRect(start*x,bottom,Math.max(1,w-1.5),-Math.max(1,p*(bottom-6)));
    });
    ctx.fillStyle = '#ab4735';
    ctx.fillRect(0,bottom-report.threshold*(bottom-6),width,2);
    ctx.fillStyle = '#178475';
    for (const [a,b] of input.cues) ctx.fillRect(a*x,bottom+8,Math.max(1,(b-a)*x),17);
    ctx.fillStyle = '#efa91c';
    for (const g of report.caption_check.gaps) {
      ctx.fillRect(g.start_sample*x,bottom+31,Math.max(1,(g.end_sample-g.start_sample)*x),18);
    }
    position();
  }

  function position() {
    get('cursor').style.left = Math.min(100, audio.currentTime*16000/input.count*100)+'%';
  }

  function clearActive() {
    if (active) active.button.setAttribute('aria-pressed','false');
    active = null;
  }

  function tick() {
    position();
    if (active && audio.currentTime >= active.end) audio.pause();
    if (!audio.paused) marker = requestAnimationFrame(tick);
  }
  audio.onplay = () => { cancelAnimationFrame(marker); tick(); };
  audio.onpause = () => {
    if (audio.paused) { cancelAnimationFrame(marker); clearActive(); }
  };
  audio.onseeked = () => { if (audio.paused) position(); };
  audio.ontimeupdate = () => { if (active && audio.currentTime >= active.end) audio.pause(); };

  function playButton(region) {
    const button = document.createElement('button');
    button.textContent = '▶ '+interval(region);
    button.setAttribute('aria-pressed','false');
    button.onclick = async () => {
      if (active && active.button === button) {
        audio.pause();
        clearActive();
        return;
      }
      clearActive();
      active = {button, end:region.end_sample/16000};
      button.setAttribute('aria-pressed','true');
      try {
        audio.currentTime = region.start_sample/16000;
        await audio.play();
      } catch {
        if (active && active.button === button) {
          clearActive();
          get('summary').textContent = text('无法复听，请检查 WAV 文件。','Playback failed. Check the WAV file.');
        }
      }
    };
    return button;
  }

  function describe() {
    document.title = text('检查字幕漏句','Find missing captions')+' · Qwen-Audio-Jev';
    get('source').textContent = localURL ? text('本机录音','Local recording') : text('练习录音','Practice recording');
    get('toggle').textContent = complete ? text('移除第二条字幕','Remove second cue') : text('补上第二条字幕','Add second cue');
    const check = report.caption_check;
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
    get('timeline').setAttribute('aria-label',text('人声、字幕与缺口时间轴','Speech, captions and gaps on the original timeline'));
    get('error').textContent = failure ? errors[failure]() : '';
  }

  function update() {
    audio.pause();
    clearActive();
    const threshold = get('threshold').valueAsNumber/100;
    get('level').value = threshold.toFixed(2);
    report = files.check(input, threshold, Number(get('minimum').value), get('context').checked ? 160 : 0);
    get('end').textContent = seconds(input.count)+' s';
    get('replay').replaceChildren(...report.regions.map(playButton));
    download('json','application/json',JSON.stringify(report,null,2)+'\n');
    download('track','text/vtt',files.vtt(report.caption_check.gaps));
    describe();
    paint();
  }

  const errors = {
    choose: () => text('请先选齐三个文件。','Choose all three files first.'),
    size: () => text('文件过大，请按上方限制选择短录音和对应文件。','Check the file size limits above. Use a shorter matching set.'),
    wav: () => text('请使用完整的单声道 16 kHz PCM16 WAV。','Use an intact mono 16 kHz PCM16 WAV.'),
    duration: () => text('预测与 WAV 的采样点数不一致，请核对录音。','The sample counts differ. Use predictions from this WAV.'),
    vad: () => text('请使用同一录音的完整 Tiny 流式 vad.json，问题 ID 为 vad。','Use one complete Tiny streaming JSON with question ID vad for this WAV.'),
    clock: () => text('字幕起止时间倒置或超出录音。','Check for reversed captions or times beyond the WAV.'),
    srt: () => text('请使用普通 UTF-8 SRT，带序号和毫秒时间，条目间空一行。','Use plain UTF-8 SRT with numbers, millisecond times and a blank line between cues.'),
    read: () => text('文件读取失败，请选择可在本机读取的文件。','Cannot read these files. Check local access.')
  };

  function changeSource(next, wav) {
    audio.pause();
    clearActive();
    const oldURL = localURL;
    localURL = wav ? URL.createObjectURL(wav) : null;
    input = next;
    audio.src = localURL || '../speech-regions/demo.wav';
    if (oldURL) URL.revokeObjectURL(oldURL);
    get('toggle').hidden = get('intro').hidden = Boolean(localURL);
    get('restore').hidden = !localURL;
    update();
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
    changeSource(example());
    get('toggle').focus();
  }
  for (const field of fields) field.onchange = invalidate;
  get('clear').onclick = get('restore').onclick = restore;
  get('apply').onclick = async () => {
    invalidate();
    const token = generation;
    const chosen = fields.map(f => f.files[0]);
    get('apply').disabled = true;
    try {
      if (chosen.some(f => !f)) throw new Error('choose');
      if (chosen.some((f,i) => f.size > [20,4,1][i]*1048576)) throw new Error('size');
      const [wav, json, srt] = await Promise.all(chosen.map(f => f.arrayBuffer()));
      if (token !== generation) return;
      const decode = (value, name) => {
        try { return new TextDecoder('utf-8',{fatal:true}).decode(value); }
        catch { throw new Error(name); }
      };
      const count = files.samples(wav);
      const scores = files.probabilities(decode(json,'vad'),count);
      const cues = files.captions(decode(srt,'srt'),count);
      changeSource({count, scores, cues}, chosen[0]);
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
  get('threshold').oninput = get('minimum').onchange = get('context').onchange = update;
  document.addEventListener('jev-language', describe);
  window.addEventListener('resize',paint);
  input = example();
  document.body.classList.add('interactive');
  get('toggle').hidden = false;
  update();
})();
