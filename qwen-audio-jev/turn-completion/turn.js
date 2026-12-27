(() => {
  const {text, words, aria} = window.JevUI;
  const get = id => document.getElementById(id);
  // compare_pauses.py on CPU. Scores are [original, padded]. Peaks use the padded PCM.
  const clips = [
    {label: 'A', seconds: 5.952, scores: [0.018087, 0.185794],
     peaks: [12,62,77,62,25,45,48,51,32,85,75,10,56,37,67,55,12,55,42,46,37,89,51,75,80,61,44,37,10,9,7,19,27,29,31,7,66,80,51,7,31,24,9,70,72,85,79,42,34,3,49,55,32,65,54,53,96,40,56,51,65,57,54,68,70,63,63,65,32,15,72,48,19,49,6,38,38,68,76,54,8,50,62,37,59,71,48,27,2,2,2,2,2,2,2,2]},
    {label: 'B', seconds: 6.192, scores: [0.997322, 0.997534],
     peaks: [2,2,2,2,2,96,60,18,50,50,64,40,53,7,44,32,38,43,55,36,2,52,38,33,65,65,44,60,63,25,59,42,12,26,35,26,43,52,59,51,9,6,3,2,9,19,89,59,56,62,74,7,22,42,61,49,36,42,10,84,83,52,55,33,39,37,42,34,12,5,44,56,39,36,9,39,39,52,37,22,28,20,6,30,34,20,5,2,2,2,2,2,2,2,2,2]},
  ];
  const replay = get('pipecat').querySelector('video');
  let choice = null;

  function updateText() {
    document.title = text('该接话，还是继续听？', 'Reply or wait?') + ' · Qwen-Audio-Jev';
    get('status').textContent = get('result-status').textContent = '';
    get('copy-link').hidden = get('result-link').hidden = true;
    get('prompt').hidden = !get('result').hidden;
    if (choice) {
      get('reset').textContent = text('重新选择', 'Try again');
      get('outcome').textContent = choice === 'B'
        ? text('你和 Tiny 都选了 B', 'You and Tiny both picked B')
        : text('你选了 A，Tiny 选了 B', 'You picked A. Tiny picked B.');
    } else {
      get('outcome').textContent = text('Jev-Tiny 的判断', 'Jev-Tiny’s decision');
      get('reset').textContent = text('自己选一次', 'Pick a speaker');
    }
  }

  // Only share the public predictions. The listener's choice stays in memory.
  function updateAddress(hash = location.hash) {
    if (location.protocol === 'file:') return;
    const url = new URL(location.href);
    url.searchParams.set('lang', text('zh', 'en'));
    url.hash = hash;
    history.replaceState(history.state, '', url);
  }

  function reveal(label) {
    choice = label;
    players.forEach(({pick, rating}) => {
      pick.hidden = true;
      rating.hidden = false;
    });
    get('result').hidden = false;
    updateText();
    if (label) {
      updateAddress('#result');
      get('outcome').focus();
    }
  }

  const players = clips.map(({label, seconds, scores, peaks}) => {
    const row = document.createElement('div');
    const width = peaks.length * 4;
    const tail = width * 0.512 / seconds;
    const path = peaks.map((h, i) => 'M' + (4 * i + 2) + ' ' + (50 - h / 2) + 'v' + h).join('');
    const file = label.toLowerCase() + '.wav';
    row.className = 'clip';
    row.innerHTML = `
      <strong class="letter">${label}</strong>
      <audio preload="none" src="${file}"></audio>
      <button type="button" class="play" aria-pressed="false" ${aria('播放或暂停 ' + label, 'Play or pause ' + label)}>
        <span class="icon" aria-hidden="true"></span>
        <svg aria-hidden="true" viewBox="0 0 ${width} 100" preserveAspectRatio="none">
          <rect x="${width - tail}" width="${tail}" height="100" rx="4"/>
          <path d="${path}"/>
          <line y1="2" y2="98"/>
        </svg>
        <span class="time">${seconds.toFixed(2)} s</span>
      </button>
      <button type="button" class="pick">${words('选 ' + label, 'Pick ' + label)}</button>
      <div class="rating" hidden>
        <strong class="score">${(scores[1] * 100).toFixed(1)}%</strong><br>
        ${scores[1] >= 0.5 ? words('接话', 'Reply') : words('继续听', 'Wait')}
      </div>`;
    get('clips').append(row);
    get('scores').insertAdjacentHTML('beforeend', `
      <tr><th scope="row"><a href="${file}" download>${label} ↓</a></th>
      <td>${scores[0].toFixed(6)}</td><td>${scores[1].toFixed(6)}</td></tr>`);

    const audio = row.querySelector('audio');
    const play = row.querySelector('.play');
    const cursor = row.querySelector('line');
    const pick = row.querySelector('.pick');
    pick.addEventListener('click', () => reveal(label));
    play.addEventListener('click', async () => {
      if (!audio.paused) {
        audio.pause();
        return;
      }
      replay.pause();
      players.forEach(other => { if (other.audio !== audio) other.audio.pause(); });
      get('error').hidden = true;
      try {
        await audio.play();
      } catch (error) {
        if (error.name !== 'AbortError') get('error').hidden = false;
      }
    });
    audio.addEventListener('play', () => play.setAttribute('aria-pressed', 'true'));
    audio.addEventListener('pause', () => play.setAttribute('aria-pressed', 'false'));
    audio.addEventListener('timeupdate', () => {
      cursor.setAttribute('transform', 'translate(' + width * audio.currentTime / seconds + ')');
    });
    return {audio, pick, rating: row.querySelector('.rating')};
  });

  replay.addEventListener('play', () => {
    players.forEach(({audio}) => audio.pause());
  });

  function reset() {
    choice = null;
    get('result').hidden = true;
    players.forEach(({audio, pick, rating}) => {
      audio.pause();
      audio.currentTime = 0;
      pick.hidden = false;
      rating.hidden = true;
    });
    updateText();
  }

  get('reset').addEventListener('click', () => {
    reset();
    updateAddress('');
    players[0].pick.focus();
  });

  async function copyLink(hash, status, field) {
    const url = new URL(document.querySelector('link[rel=canonical]').href);
    url.searchParams.set('lang', text('zh', 'en'));
    url.hash = hash;
    try {
      await navigator.clipboard.writeText(url.href);
      field.hidden = true;
      status.textContent = text('链接已复制', 'Link copied');
    } catch {
      status.textContent = '';
      field.value = url.href;
      field.hidden = false;
      field.select();
    }
  }
  get('share').addEventListener('click', () => copyLink('', get('status'), get('copy-link')));
  get('share-result').addEventListener('click', () => copyLink('#result', get('result-status'), get('result-link')));
  document.addEventListener('jev-language', () => {
    updateAddress();
    updateText();
  });
  window.addEventListener('hashchange', () => {
    if (location.hash === '#result') reveal(null);
    else if (!get('result').hidden) reset();
  });
  if (location.hash === '#result') reveal(null);
  else updateText();
})();
