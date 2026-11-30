(function(){
  const {words, text} = window.JevUI;
  const el = id => document.getElementById(id);
  const tour = el('tour');
  const scenes = [
    {sample:'qa-sound', durationMs:5000, waveRate:1, windowSeconds:6, name:['选择','Choice'], type:['音频问答','Audio question answering'], question:['歌里的她，还会回来吗？','Would the singer go back?']},
    {sample:'speaker', durationMs:4000, name:['判断','Noul'], type:['说话人验证','Speaker verification'], question:['两段录音是同一个人吗？','Do both voices belong to one person?']},
    {sample:'quality', durationMs:4000, name:['评分','Score'], type:['整体音质','Sound quality'], question:['这段语音的音质能打几分？','How clear is this recording?']},
    {stream:'vad', durationMs:6400, name:['流式决策','Streaming decisions'], type:['流式语音活动检测','Streaming speech activity detection'], question:['这一刻，还有人在说话吗？','Is anyone speaking right now?']}
  ];
  const vad = window.JEV_STREAMS.find(d => d.id === 'vad');
  const clipStart = 12.8, clipEnd = 19.2;
  const frames = vad.frames.filter(f => f.time >= clipStart && f.time <= clipEnd);
  const waveData = window.JEV_TOUR_WAVES;
  const binSeconds = 0.04;
  const windowBins = 48;
  let waveViews = [];
  const preview = document.createElement('audio');
  preview.preload = 'none';
  tour.append(preview);
  let previewIndex = -1;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0, elapsed = 0, lastTick = null, request = 0, visible = true;
  let playing = !reduced.matches;
  let lastFrame = null;

  function waveform(path) {
    const bins = Uint8Array.from(atob(waveData[path].envelope), c => c.charCodeAt(0));
    const bars = Array.from(bins, (amplitude, i) => {
      const height = Math.max(1, amplitude / 255 * 44);
      return 'M' + i + ',' + (24-height/2).toFixed(1) + 'v' + height.toFixed(1);
    });
    return `<svg viewBox="-0.5 0 ${windowBins} 48" preserveAspectRatio="none" aria-hidden="true"><path d="${bars.join('')}" stroke="currentColor" stroke-width=".62"/></svg>`;
  }
  function positionWave(view, seconds) {
    const pos = Math.min(view.data.duration, Math.max(0, seconds));
    const fraction = pos / view.data.duration;
    const width = Math.min(view.visibleBins, view.data.duration / binSeconds);
    const left = fraction * (view.data.duration / binSeconds - width);
    view.position = pos;
    view.svg.setAttribute('viewBox', `${(left - 0.5).toFixed(3)} 0 ${width} 48`);
    view.cursor.style.left = `clamp(0px, ${fraction * 100}%, calc(100% - 2px))`;
    const time = (view.data.start + pos).toFixed(1);
    if (view.clock.dataset.time !== time) {
      view.clock.dataset.time = time;
      view.clock.textContent = '0:' + time.padStart(4, '0');
    }
  }
  function timeline() {
    const points = frames.map((f,i) => `${i * 180 / (frames.length-1)},${45 - f.noul * 41}`).join(' ');
    return `<svg viewBox="0 0 180 48" preserveAspectRatio="none" aria-hidden="true"><polygon fill="currentColor" opacity=".18" points="0,48 ${points} 180,48"/><polyline points="${points}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
  }
  function input(demo) {
    const tracks = demo?.audio || [vad.audio];
    return tracks.map((audio,i) => {
      const label = tracks.length === 2 ? (i ? ['对比录音','Comparison'] : ['参考录音','Reference']) : ['试听样本','Listen'];
      return `<button class="wave-button" type="button" data-track="${i}" data-path="${audio.path}" aria-pressed="false"><span class="wave-lane">${waveform(audio.path)}<i class="scanner"></i></span><small><i class="sound-icon" aria-hidden="true">▶</i> ${words(...label)} <time class="wave-clock"></time></small></button>`;
    }).join('');
  }
  function result(demo) {
    if (!demo) return `<div class="decision-label" id="tour-voice"></div><strong class="tour-value" id="tour-prob"></strong><div class="wave-lane trace">${timeline()}<i id="tour-cursor"></i></div><small>${words('语音活动概率','Speech probability')} · <span id="tour-clock"></span></small>`;
    const r = demo.result;
    if (demo.task === 'choice') {
      return `<strong class="decision-label">${words('她已决定不再回来','She has decided not to return')}</strong><small>${words('所选答案概率','Answer probability')} · ${(r.probabilities[r.choice]*100).toFixed(3)}%</small>`;
    }
    if (demo.task === 'noul') return `<div class="match-result"><span class="match-symbol">✓</span><strong>${words('同一人','Same speaker')}</strong></div>
      <div class="odds"><i style="width:${r.noul*100}%"></i></div><small>${words('同一说话人概率','Match probability')} · ${(r.noul*100).toFixed(2)}%</small>`;
    return `<div class="rating-result"><strong>${r.mapped_score.toFixed(2)}</strong><span>/ 5</span></div>
      <div class="rating-bars">${Object.values(r.probabilities).map((p,i) => `<span><i style="height:${Math.max(1,p*32)}px"></i><b>${i+1}</b></span>`).join('')}</div>`;
  }
  function updateFrame() {
    if (!scenes[index].stream) return;
    const f = frames[Math.min(frames.length-1, Math.floor(elapsed / (1000 * vad.interval)))];
    if (f === lastFrame) return;
    lastFrame = f;
    el('tour-voice').textContent = f.noul >= 0.5 ? text('有人说话','Speech detected') : text('无人说话','No speech');
    el('tour-prob').textContent = (f.noul * 100).toFixed(1) + '%';
    el('tour-clock').textContent = f.time.toFixed(2) + text(' 秒',' s');
    el('tour-cursor').style.left = `${(f.time - clipStart)/(clipEnd-clipStart)*100}%`;
  }
  function renderScene() {
    preview.pause();
    previewIndex = -1;
    const scene = scenes[index];
    const demo = window.JEV_DEMOS.find(d => d.id === scene.sample);
    lastFrame = null;
    tour.dataset.scene = index;
    el('tour-index').textContent = `${String(index + 1).padStart(2,'0')} / 04`;
    el('tour-type').innerHTML = words(...scene.type);
    el('scene-content').innerHTML = `<p class="model-name tour-model">${scene.stream ? 'Qwen-Audio-3.1-Jev-Tiny' : 'Qwen-Audio-3.1-Jev'}</p><h3>${words(...scene.question)}</h3>
      <div class="signal-flow">
        <div class="signal-input"><div class="channel-label">${words('音频输入','Audio input')}</div>${input(demo)}</div>
        <div class="jev-node"><span class="node-halo"></span><img src="assets/logo.svg" alt=""></div>
        <div class="signal-output"><div class="channel-label">${words('预测结果','Prediction')}</div>${result(demo)}</div>
      </div>
      <div class="scene-foot"><a id="tour-open" href="${demo?'#demos':'#streaming'}">${words('查看此样本','Inspect sample')}</a></div>`;
    waveViews = Array.from(tour.querySelectorAll('.wave-button'), button => {
      const data = waveData[button.dataset.path];
      return {
        data, svg: button.querySelector('svg'), cursor: button.querySelector('.scanner'),
        clock: button.querySelector('.wave-clock'), position: 0,
        visibleBins: scene.windowSeconds ? scene.windowSeconds / binSeconds : windowBins,
        waveRate: scene.waveRate ?? (data.duration * 1000 / scene.durationMs)
      };
    });
    el('tour-scenes').querySelectorAll('button').forEach((b,i) => b.setAttribute('aria-pressed', i === index));
    updateFrame();
  }
  function paint() {
    const duration = scenes[index].durationMs;
    if (previewIndex >= 0) {
      const view = waveViews[previewIndex];
      positionWave(view, preview.currentTime - view.data.start);
      elapsed = Math.min(duration, view.position * 1000 / view.waveRate);
    } else {
      for (const view of waveViews) {
        const seconds = elapsed / 1000 * view.waveRate;
        positionWave(view, seconds);
      }
    }
    el('tour-progress').style.transform = `scaleX(${elapsed / duration})`;
    updateFrame();
  }
  function animate(now) {
    request = 0;
    if (playing && lastTick !== null) elapsed += Math.max(0, now-lastTick);
    lastTick = now;
    if (playing && elapsed >= scenes[index].durationMs) { index = (index+1) % scenes.length; elapsed = 0; renderScene(); }
    paint();
    request = requestAnimationFrame(animate);
  }
  function schedule() {
    const active = (playing || !preview.paused) && visible && !document.hidden;
    tour.classList.toggle('frozen', !active);
    el('tour-toggle').innerHTML = playing ? words('暂停','Pause') : words('播放','Play');
    cancelAnimationFrame(request);
    lastTick = null;
    if (active) request = requestAnimationFrame(animate);
  }
  function go(i, autoplay) {
    index = i; elapsed = 0; playing = autoplay;
    tour.classList.toggle('settled', !autoplay);
    renderScene(); paint(); schedule();
  }
  el('tour-scenes').innerHTML = scenes.map((scene,i) => `<button type="button" data-scene-index="${i}">${words(...scene.name)}</button>`).join('');
  el('tour-scenes').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) go(Number(b.dataset.sceneIndex), playing);
  });
  el('tour-toggle').addEventListener('click', () => { preview.pause(); previewIndex = -1; playing = !playing; schedule(); });
  el('tour-replay').addEventListener('click', () => go(index, true));
  el('scene-content').addEventListener('click', e => {
    if (!e.target.closest('#tour-open')) return;
    preview.pause();
    playing = false; schedule();
    document.dispatchEvent(new CustomEvent('jev-example', {detail:scenes[index]}));
  });
  function syncTrackButtons() {
    tour.querySelectorAll('[data-track]').forEach(b => {
      const active = !preview.paused && Number(b.dataset.track) === previewIndex;
      b.setAttribute('aria-pressed',active);
      b.querySelector('.sound-icon').textContent = active ? 'Ⅱ' : '▶';
    });
  }
  el('scene-content').addEventListener('click', async event => {
    const button = event.target.closest('[data-track]');
    if (!button) return;
    const track = Number(button.dataset.track);
    if (track === previewIndex && !preview.paused) {
      preview.pause();
      paint();
      schedule();
      return;
    }
    const path = button.dataset.path;
    const view = waveViews[track];
    const position = view.position >= view.data.duration - 0.02 ? 0 : view.position;
    playing = false;
    tour.classList.add('settled');
    schedule();
    if (preview.getAttribute('src') !== path) preview.src = path;
    preview.currentTime = view.data.start + position;
    previewIndex = track;
    try { await preview.play(); } catch { syncTrackButtons(); }
  });
  for (const event of ['play','pause']) {
    preview.addEventListener(event, () => { syncTrackButtons(); schedule(); });
  }
  preview.addEventListener('timeupdate', () => {
    if (previewIndex < 0 || playing) return;
    paint();
    if (scenes[index].stream && preview.currentTime >= clipEnd) preview.pause();
  });
  document.addEventListener('jev-language', () => { lastFrame = null; updateFrame(); });
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', () => { if(reduced.matches) go(index,false); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(tour);
  go(0, playing);
})();
