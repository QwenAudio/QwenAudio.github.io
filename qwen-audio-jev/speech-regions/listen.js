// Jev-Tiny CPU scores from Qwen-Audio-Jev e01f44cb, examples/speech_regions_demo.json.
(() => {
  const scores = [
    0.027571899816393852, 0.007898487150669098, 0.00004298152998671867, 0.031129099428653717, 0.021621329709887505,
    0.00763425137847662, 0.9803915023803711, 0.9981904625892639, 0.8771772384643555, 0.9708088636398315,
    0.9990524649620056, 0.9920255541801453, 0.9991557598114014, 0.9924214482307434, 0.9784225821495056,
    0.99729984998703, 0.9993933439254761, 0.9991301894187927, 0.9999583959579468, 0.999881386756897,
    0.9998338222503662, 0.9999774694442749, 0.9998261332511902, 0.9996782541275024, 0.998422384262085,
    0.8159441947937012, 0.8450384736061096, 0.3475912809371948, 0.5117722153663635, 0.41841357946395874,
    0.1083507314324379, 0.016637876629829407, 0.0017042153049260378, 0.00018169092072639614, 0.00004004791844636202,
    0.000016563237295486033, 0.000010142277460545301, 0.3020692765712738, 0.07841849327087402, 0.9226176738739014,
    0.9625641703605652, 0.9765491485595703, 0.9865538477897644, 0.9938949942588806, 0.9992944002151489,
    0.9986696243286133, 0.9848138689994812, 0.9900330901145935, 0.9998165965080261, 0.9980588555335999,
    0.9998058676719666, 0.9984394907951355, 0.999563992023468, 0.9998995065689087, 0.9999793767929077,
    0.999995231628418, 0.996502161026001, 0.9999840259552002, 0.9881595373153687, 0.9964573979377747
  ];
  const count = 152160;
  const rate = 16000;
  const step = 2560;
  const text = window.JevUI.text;
  const get = id => document.getElementById(id);
  const player = get('player');
  let regions = [], active = null, frame;

  // Both context choices and the recording end lie on Whisper's 10 ms grid.
  function select(threshold, pad) {
    const spans = [];
    scores.forEach((score, i) => {
      if (score < threshold) return;
      const start = Math.max(0, i * step - pad);
      const end = Math.min(count, (i + 1) * step + pad);
      const last = spans[spans.length - 1];
      if (last && start <= last.end_sample) last.end_sample = end;
      else spans.push({start_sample: start, end_sample: end});
    });
    return spans;
  }

  function draw() {
    const canvas = get('chart');
    const w = canvas.width = 2 * canvas.clientWidth;
    const h = canvas.height = 2 * canvas.clientHeight;
    const ctx = canvas.getContext('2d');
    const scale = w / count;
    const threshold = get('threshold').valueAsNumber / 100;
    ctx.fillStyle = '#cbf4e7';
    for (const r of regions) {
      ctx.fillRect(r.start_sample * scale, 0, (r.end_sample - r.start_sample) * scale, h);
    }
    scores.forEach((score, i) => {
      ctx.fillStyle = score >= threshold ? '#4a48c6' : '#8794b2';
      ctx.fillRect(i * step * scale, h, step * scale - 2, -Math.max(2, score * h));
    });
    ctx.fillStyle = '#c84118';
    ctx.fillRect(0, (1 - threshold) * (h - 3), w, 3);
  }

  function clearSelection() {
    if (active) active.button.setAttribute('aria-pressed', 'false');
    active = null;
  }

  function move() {
    get('cursor').style.left = (100 * player.currentTime * rate / count) + '%';
    if (active && player.currentTime >= active.end) player.pause();
    if (!player.paused) frame = requestAnimationFrame(move);
  }
  player.addEventListener('play', () => {
    cancelAnimationFrame(frame);
    move();
  });
  player.addEventListener('pause', () => {
    cancelAnimationFrame(frame);
    clearSelection();
  });
  player.addEventListener('seeked', () => {
    if (player.paused) move();
  });

  function clipButton(r, index) {
    const start = r.start_sample / rate, end = r.end_sample / rate;
    const button = document.createElement('button');
    button.textContent = '▶ ' + (index + 1) + ' · ' + start.toFixed(2) + ' – ' + end.toFixed(2) + ' s';
    button.setAttribute('aria-pressed', 'false');
    button.onclick = async () => {
      if (active && active.button === button) {
        player.pause();
        return;
      }
      clearSelection();
      active = {button, end};
      button.setAttribute('aria-pressed', 'true');
      player.currentTime = start;
      try {
        await player.play();
      } catch (e) {
        if (active && active.button === button) {
          clearSelection();
          get('message').textContent = text('无法播放，请下载 WAV。', 'Playback failed. Try downloading the WAV.');
        }
      }
    };
    return button;
  }

  function describe() {
    document.title = text('人声区间', 'Speech regions') + ' · Qwen-Audio-Jev';
    get('message').textContent = regions.length ? '' :
      text('没有选中语音，请跳过转写。不要把空列表交给 Whisper。',
           'No speech selected. Skip transcription. Do not pass an empty list to Whisper.');
  }

  function update() {
    clearSelection();
    player.pause();
    const threshold = get('threshold').valueAsNumber / 100;
    const pad = get('context').checked ? step : 0;
    regions = select(threshold, pad);
    get('value').value = threshold.toFixed(2);
    get('clips').replaceChildren(...regions.map(clipButton));
    const pairs = regions.map(r => [r.start_sample / rate, r.end_sample / rate]);
    const stamps = pairs.flat().map(t => t.toFixed(2)).join(',') || null;
    get('times').textContent = stamps || 'null';
    const json = {sample_rate: rate, audio_samples: count, threshold, pad_ms: pad / 16,
                  regions, whisper_clip_timestamps: stamps};
    get('json').href = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(json, null, 2));
    const labels = pairs.map(([a,b],i) => a.toFixed(7) + '\t' + b.toFixed(7) + '\tSpeech ' + (i+1) + '\n').join('');
    get('labels').setAttribute('aria-disabled', String(!labels));
    if (labels) get('labels').href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(labels);
    else get('labels').removeAttribute('href');
    draw();
    describe();
  }
  get('threshold').oninput = get('context').onchange = update;
  get('reset').onclick = () => {
    get('threshold').value = 50;
    get('context').checked = true;
    update();
  };
  document.addEventListener('jev-language', describe);
  window.addEventListener('resize', draw);
  update();
})();
