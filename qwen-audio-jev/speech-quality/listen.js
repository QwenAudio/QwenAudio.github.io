(() => {
  const {text, words, aria} = window.JevUI;
  const byId = id => document.getElementById(id);
  const clips = byId('clips');
  const result = byId('result');
  const outcome = byId('outcome');
  const error = byId('error');
  let choice = null;

  const formats = [
    ['transformers.json · chunks[1]', '"timestamp": [3, 6]'],
    ['whisper_cpp.json · transcription[1]', '"offsets": {"from": 3000, "to": 6000}'],
    ['whisper.json · segments[1]', '"start": 3, "end": 6'],
    ['funasr.json · sentence_info[1]', '"start": 3000, "end": 6000'],
    ['demo.srt · 2', '00:00:03,000 --> 00:00:06,000'],
    ['demo.vtt · 2', '00:00:03.000 --> 00:00:06.000']
  ];
  function showFormat() {
    const [field, snippet] = formats[byId('format').selectedIndex];
    byId('field').textContent = field;
    byId('snippet').textContent = snippet;
  }
  byId('format').disabled = false;
  byId('format').addEventListener('change', showFormat);
  showFormat();

  function updateText() {
    document.title = text('哪段最需要复听？', 'Which clip needs a second listen?') + ' · Qwen-Audio-Jev';
    updateReplay();
    if (!choice) {
      outcome.textContent = '';
      return;
    }
    outcome.textContent = choice === 'B'
      ? text('你和 Tiny 都选了 B', 'You and Tiny both picked B')
      : text('你选了 ' + choice + '，Tiny 给 B 的评分最低', 'You picked ' + choice + '. Tiny rated B lowest.');
  }

  const players = qualitySamples.map(({label, score, levels}, index) => {
    const row = document.createElement('div');
    row.className = 'clip';
    const bars = levels.map((v, i) => {
      const h = Math.max(2, v);
      return 'M' + (4 * i + 2) + ' ' + (50 - h / 2) + 'v' + h;
    }).join('');
    row.innerHTML = `
      <audio preload="none" src="${label.toLowerCase()}.wav"></audio>
      <strong class="letter">${label}</strong>
      <button type="button" class="play" aria-pressed="false" ${aria('播放或暂停 ' + label, 'Play or pause ' + label)}>
        <span class="icon" aria-hidden="true"></span>
        <svg aria-hidden="true" viewBox="0 0 384 100" preserveAspectRatio="none">
          <path stroke="currentColor" stroke-width="2.4" d="${bars}"/>
        </svg>
        <span class="time">0:0${index * 3} – 0:0${index * 3 + 3}</span>
      </button>
      <button type="button" class="pick">${words('选 ' + label, 'Pick ' + label)}</button>
      <div class="rating" hidden>
        <span class="mine" hidden>${words('我的选择', 'My pick')}</span>
        <strong class="score">${score.toFixed(2)}</strong><span>/5</span>
      </div>`;
    clips.append(row);
    const audio = row.querySelector('audio');
    const play = row.querySelector('.play');
    const pick = row.querySelector('.pick');
    function stop() {
      audio.pause();
      if (audio.currentTime) audio.currentTime = 0;
      play.setAttribute('aria-pressed', 'false');
    }
    play.addEventListener('click', async () => {
      if (queue) {
        const current = queue.audio === audio;
        cancelReplay();
        if (current) return;
      }
      if (!audio.paused) {
        audio.pause();
        return;
      }
      players.forEach(other => { if (other.audio !== audio) other.stop(); });
      error.hidden = true;
      try {
        await audio.play();
      } catch (e) {
        if (e.name !== 'AbortError') error.hidden = false;
      }
    });
    function sync() {
      play.setAttribute('aria-pressed', String(!audio.paused));
    }
    audio.addEventListener('playing', sync);
    audio.addEventListener('pause', sync);
    audio.addEventListener('ended', sync);
    audio.addEventListener('error', () => { sync(); error.hidden = false; });
    pick.addEventListener('click', () => reveal(label));
    audio.addEventListener('ended', () => {
      if (audio.ended && queue?.audio === audio) playNext(queue);
    });
    audio.addEventListener('pause', () => {
      if (audio.paused && !audio.ended && queue?.audio === audio) cancelReplay();
    });
    return {label, row, audio, stop, pick, score};
  });

  const ranked = [...players].sort((a, b) => a.score - b.score);
  const count = byId('replay-count');
  const replay = byId('replay');
  let queue = null;

  function updateReplay() {
    const order = ranked.slice(0, Number(count.value)).map(player => player.label);
    byId('order').textContent = choice ? order.join(' → ') : '';
    byId('progress').textContent = queue
      ? text('正在播放 ', 'Playing ') + order[queue.index - 1]
      : text('低分优先', 'Lowest first');
    replay.toggleAttribute('data-playing', Boolean(queue));
    replay.textContent = queue ? text('停止', 'Stop') : text('按序播放', 'Play in order');
  }

  function cancelReplay() {
    const running = queue;
    queue = null;
    if (running) players.forEach(player => player.stop());
    updateReplay();
  }

  async function playNext(run) {
    if (run.index >= Number(count.value)) return cancelReplay();
    const {audio} = ranked[run.index++];
    run.audio = audio;
    updateReplay();
    try {
      await audio.play();
    } catch (e) {
      if (queue !== run || run.audio !== audio) return;
      cancelReplay();
      if (e.name !== 'AbortError') error.hidden = false;
    }
  }
  replay.addEventListener('click', () => {
    if (queue) return cancelReplay();
    players.forEach(player => player.stop());
    error.hidden = true;
    queue = {index: 0};
    playNext(queue);
  });
  count.addEventListener('change', cancelReplay);

  function reveal(label) {
    choice = label;
    cancelReplay();
    for (const player of players) {
      const mine = player.label === label;
      player.row.classList.toggle('chosen', mine);
      player.row.querySelector('.mine').hidden = !mine;
      player.row.querySelector('.rating').hidden = !label;
      player.pick.hidden = Boolean(label);
      player.stop();
    }
    result.hidden = !label;
    updateText();
    if (label) outcome.focus({preventScroll: true});
    else players[0].pick.focus();
  }
  byId('reset').addEventListener('click', () => reveal(null));
  document.addEventListener('jev-language', updateText);
  window.addEventListener('pagehide', () => {
    cancelReplay();
    players.forEach(player => player.stop());
  });
  updateText();
})();
