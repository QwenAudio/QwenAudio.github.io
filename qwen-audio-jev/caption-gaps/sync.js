(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const t = window.JevUI.text, files = window.CaptionFiles, api = window.CaptionShift;
  const fields = ['trackFile','mediaFile','vadFile'].map($);
  const players = [$('sound'),$('viewer')];
  const sec = ms => (ms/1000).toFixed(3)+' s';
  const reading = [
    {start:500, end:4005, text:'[First reading]'},
    {start:6005, end:9510, text:'[Second reading]'}
  ];
  const slides = [
    {start:0, end:2400, text:'欢迎参加今天的会议。'},
    {start:2600, end:5300, text:'Can we start with the demo?'},
    {start:5500, end:8000, text:'可以，先看字幕时间。'}
  ];
  const modes = ['reading','slides','own'];
  const save = ['save-srt','save-vtt','raw'];
  let input, player, mode, preview, width, revision = 0;
  let mediaURL, cancel, animation, failure;
  let endTimes = [];

  function drop(id) {
    if ($(id).hasAttribute('href')) URL.revokeObjectURL($(id).href);
    $(id).removeAttribute('href');
  }

  function offer(id, name, type, data) {
    $(id).download = name;
    $(id).href = URL.createObjectURL(new Blob([data], {type:type+';charset=utf-8'}));
  }

  function paint() {
    if (!input || !preview) return;
    const canvas = $('bars'), w = canvas.width = canvas.clientWidth*2, h = canvas.height = canvas.clientHeight*2;
    const ctx = canvas.getContext('2d');
    const x = n => n*w/width;
    if (input.scores) {
      ctx.fillStyle = '#5051c8';
      input.scores.forEach((p,i) => ctx.fillRect(x(i*160), h*.46*(1-p),
        x(Math.min(160,width-i*160)),h*.46*p));
    }
    function band(cues, y, color) {
      ctx.fillStyle = color;
      const height = input.scores ? h*.17 : h*.31;
      for (const c of cues) ctx.fillRect(x(c.start),y,Math.max(1,x(c.end-c.start)),height);
    }
    band(input.cues, h*(input.scores ? .53 : .12), '#9da5c5');
    band(preview.cues, h*(input.scores ? .77 : .57), '#06836f');
  }

  // Binary search the last started cue, then include any earlier overlaps.
  function position() {
    if (!input || !player || !preview) return;
    const ms = Math.floor(player.currentTime*1000);
    $('clock').textContent = files.time(ms);
    $('playhead').style.left = Math.min(100,100*ms/width)+'%';
    const cues = preview.cues;
    let lo = 0, hi = cues.length;
    while (lo < hi) {
      const i = Math.floor((lo+hi)/2);
      if (cues[i].start <= ms) lo = i+1;
      else hi = i;
    }
    const lines = [];
    for (let i=lo-1; i>=0 && endTimes[i]>ms; i--) {
      if (ms < cues[i].end) lines.push($('words').checked ? cues[i].text : 'Cue '+(i+1));
    }
    const line = lines.reverse().join('\n');
    if ($('line').textContent !== line) $('line').textContent = line;
  }

  function tick() {
    position();
    if (player && !player.paused) animation = requestAnimationFrame(tick);
  }
  for (const media of players) {
    media.onplay = () => {
      if (media !== player) return;
      cancelAnimationFrame(animation);
      tick();
    };
    media.onseeked = media.onpause = media.ontimeupdate = position;
  }

  function selected() {
    const i = $('cue').valueAsNumber;
    return Number.isSafeInteger(i) && input.cues[i-1];
  }

  function update() {
    if (!input) return;
    for (const id of save.slice(0,2)) drop(id);
    const offset = $('delay').valueAsNumber;
    const original = input.cues;
    const row = selected();
    const d = input.duration;
    $('warning').textContent = $('compare').textContent = '';
    $('report').className = 'warn';
    $('pin').disabled = !row;
    $('jump').disabled = true;
    $('trimRow').hidden = true;
    try {
      preview = api.shift(original,offset,d);
    } catch {
      preview = null;
      $('report').textContent = t('请输入整数毫秒。','Enter a whole number of milliseconds.');
      $('line').textContent = '';
      $('bars').width = $('bars').width;
      $('clock').textContent = $('limit').textContent = '';
      $('playhead').hidden = true;
      return;
    }
    const {cues, clipped, removed} = preview;
    $('jump').disabled = !row || row.start+offset >= d || row.end+offset <= 0;
    let end = 0;
    endTimes = cues.map(c => end = Math.max(end,c.end));
    width = Number.isFinite(d) ? d : original.reduce((n,c) => Math.max(n,c.end),end);
    $('limit').textContent = files.time(width);
    $('clock').textContent = player ? files.time(0) : t('未检查媒体时长','Media duration unknown');
    $('playhead').hidden = !player;
    const loss = clipped+removed;
    $('trimRow').hidden = !loss || !cues.length;
    const count = t('共 '+original.length+' 条 · 可输出 '+cues.length+' 条',
      original.length+' input · '+cues.length+' output');
    $('report').textContent = count + (loss ?
      t(' · 裁短 '+clipped+' 条 · 移除 '+removed+' 条',' · Trimmed '+clipped+' · Removed '+removed) :
      Number.isFinite(d) ? t(' · 无越界',' · All in range') : t(' · 未检查终点',' · End not checked'));
    if (!loss) $('report').className = '';
    if (input.scores) {
      const {total, covered} = api.speech(cues,input.scores,d);
      $('compare').textContent = t('Tiny 估计的人声中，字幕覆盖了 ','Captions cover ')+
        sec(covered)+' / '+sec(total)+t('。这只比较时间，不能证明文字正确。',
          ' of estimated speech. This checks timing only.');
    }
    paint();
    position();
    if (!cues.length) {
      $('warning').textContent = t('没有可导出的字幕。请调整偏移量。','No cues remain. Try a different offset.');
      return;
    }
    if (loss && !$('trim').checked) {
      $('warning').textContent = t('先调整时间或确认裁剪，再下载。','Adjust the offset or confirm trimming to download.');
      return;
    }
    const words = $('words').checked;
    let tracks;
    try { tracks = window.CaptionTranscript.render(preview,words); }
    catch {
      $('warning').textContent = t('请移除标记、控制字符或时间箭头，或取消保留原文。',
        'Remove markup, control characters and timing arrows, or turn off words.');
      return;
    }
    for (const ext of ['srt','vtt']) {
      offer('save-'+ext,(words ? 'synced.' : 'timing.')+ext,ext === 'vtt' ? 'text/vtt' : 'text/plain',tracks[ext]);
    }
  }

  function move(value) {
    if (value !== undefined) $('delay').value = value;
    $('trim').checked = false;
    update();
  }
  $('delay').oninput = () => move();
  $('earlier').onclick = () => move($('delay').valueAsNumber-100);
  $('later').onclick = () => move($('delay').valueAsNumber+100);
  $('solution').onclick = () => move(-input.late);
  $('reset').onclick = () => move(0);
  $('cue').oninput = $('words').onchange = $('trim').onchange = update;
  $('pin').onclick = () => move(Math.round(player.currentTime*1000)-selected().start);
  $('jump').onclick = () => {
    player.pause();
    player.currentTime = Math.max(0,selected().start+$('delay').valueAsNumber)/1000;
  };

  const errors = {
    track: () => t('请使用非空的 UTF-8 SRT、WebVTT 或带时间的转写 JSON。','Choose nonempty UTF-8 SRT, WebVTT or timed ASR JSON.'),
    size: () => t('文件过大，请查看上方限制。','File too large. Check the limits above.'),
    media: () => t('无法读取时长。请换用支持的媒体格式，或只选字幕。','Cannot read duration. Change the media format or choose only captions.'),
    vad: () => t('请使用同一录音的单声道 16 kHz PCM16 WAV 和完整的 Jev-Tiny 人声预测。','Use matching mono 16 kHz PCM16 WAV and complete Jev-Tiny speech predictions.')
  };

  function describe() {
    document.title = t('校准字幕时间','Fix early or late captions')+' · Qwen-Audio-Jev';
    $('error').textContent = failure ? errors[failure]() : '';
    if (!input) return;
    $('prompt').textContent = mode === 'own' ?
      t('直接输入偏移量，或暂停到一句话开头后对齐。','Enter an offset or pause at the start of a line to align it.') :
      mode === 'slides' ?
        t('这段无声视频的字幕晚了 600 ms。让问句在第 2.6 秒切换画面时出现。','These captions are 600 ms late. Match the question to the slide change at 2.6 s.') :
        t('两遍朗读的标签都晚了 800 ms。试着把第一条移回录音剪辑的起点 0.5 秒。','Both reading labels are 800 ms late. Move the first one back to the edit at 0.5 s.');
    $('solution').textContent = t('提前 ','Move ')+input.late+t(' ms',' ms earlier');
    update();
  }

  function clear() {
    revision++;
    if (cancel) cancel();
    cancelAnimationFrame(animation);
    if (player) {
      player.pause();
      player.removeAttribute('src');
      player.load();
      player.hidden = true;
    }
    if (mediaURL) URL.revokeObjectURL(mediaURL);
    input = preview = player = mediaURL = failure = null;
    endTimes = [];
    save.forEach(drop);
    $('desk').hidden = true;
    $('apply').disabled = $('words').checked = $('trim').checked = false;
    $('error').textContent = $('line').textContent = '';
    $('cue').value = '1';
    $('delay').value = '0';
  }

  function show(data) {
    input = data;
    $('desk').hidden = false;
    $('solution').hidden = !data.late;
    $('words').checked = mode !== 'own';
    $('cue').max = data.cues.length;
    $('speech').hidden = !data.scores;
    $('line').hidden = $('seek').hidden = !data.src;
    if (data.src) {
      player = data.video ? $('viewer') : $('sound');
      player.hidden = false;
      player.src = data.src;
    }
    describe();
  }

  function select(name) {
    clear();
    for (const f of fields) f.value = '';
    mode = name;
    for (const key of modes) $(key).setAttribute('aria-pressed',key === name);
    $('inputs').hidden = name !== 'own';
    if (name === 'own') return;
    const video = name === 'slides';
    const late = video ? 600 : 800;
    const cues = (video ? slides : reading).map(c => ({...c, start:c.start+late, end:c.end+late}));
    $('raw').textContent = 'late.srt';
    offer('raw','late.srt','text/plain',window.CaptionTranscript.render({cues},true).srt);
    show({video, cues, late, duration:video ? 8000 : 9510,
      src:video ? 'slides.webm' : '../speech-regions/demo.wav',
      scores:video ? null : files.probabilities(JSON.stringify(window.CaptionDemo),152160)});
  }
  for (const name of modes) $(name).onclick = () => select(name);
  $('clear').onclick = () => select('own');
  for (const field of fields) field.onchange = clear;

  function metadata(src) {
    return new Promise((resolve,reject) => {
      const probe = document.createElement('video');
      const timer = setTimeout(() => finish(),15000);
      function finish(value) {
        clearTimeout(timer);
        cancel = probe.onloadedmetadata = probe.onerror = null;
        probe.removeAttribute('src');
        probe.load();
        if (value) resolve(value);
        else reject(Error('media'));
      }
      probe.onloadedmetadata = () => {
        const duration = Math.round(probe.duration*1000);
        finish(Number.isSafeInteger(duration) && duration>0 && {duration,video:probe.videoWidth>0});
      };
      cancel = probe.onerror = () => finish();
      probe.preload = 'metadata';
      probe.src = src;
    });
  }

  $('apply').onclick = async () => {
    clear();
    const version = revision;
    const [track,media,vad] = fields.map(el => el.files[0]);
    $('apply').disabled = true;
    const decode = data => new TextDecoder('utf-8',{fatal:true}).decode(data);
    let problem = 'track';
    try {
      if (!track || !/\.(srt|vtt|json)$/i.test(track.name)) throw Error();
      if (track.size > 1048576 || (vad && (vad.size > 4194304 || media?.size > 20971520))) {
        problem = 'size'; throw Error();
      }
      const cues = api.read(decode(await track.arrayBuffer()),track.name.split('.').pop().toLowerCase());
      if (version !== revision) return;
      if (!cues.length) throw Error();
      const data = {cues, duration:Infinity, late:0};
      if (vad) {
        problem = 'vad';
        if (!media || !/\.wav$/i.test(media.name)) throw Error();
        const [audio,predictions] = await Promise.all([media.arrayBuffer(),vad.arrayBuffer()]);
        if (version !== revision) return;
        const count = files.samples(audio);
        data.scores = files.probabilities(decode(predictions),count);
        data.duration = Math.ceil(count/16);
      }
      if (media) {
        problem = 'media';
        if (!/\.(mp4|webm|wav|m4a|mp3)$/i.test(media.name)) throw Error();
        data.src = mediaURL = URL.createObjectURL(media);
        const info = await metadata(data.src);
        if (version !== revision) return;
        if (!vad) Object.assign(data,info);
      }
      show(data);
      $('desk').scrollIntoView({block:'start'});
    } catch {
      if (version !== revision) return;
      clear();
      failure = problem;
      describe();
    } finally {
      if (version === revision) $('apply').disabled = false;
    }
  };

  window.addEventListener('resize',paint);
  window.addEventListener('pagehide',() => select('own'));
  document.addEventListener('jev-language',describe);
  document.body.classList.add('interactive');
  select(location.hash === '#video' ? 'slides' : location.hash === '#files' ? 'own' : 'reading');
})();
