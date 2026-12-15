(() => {
  const english = document.documentElement.lang === 'en';
  const switcher = document.getElementById('language');
  // Each article URL has a fixed language. Carry it back to the homepage.
  try { localStorage.setItem('qwen-audio-language', english ? 'en' : 'zh'); } catch {}
  const filters = [...document.querySelectorAll('[data-filter]')];
  if (filters.length) {
    const rows = [...document.querySelectorAll('.post-row')];
    function select() {
      const current = filters.find(button => '#' + button.dataset.filter === location.hash) || filters[0];
      const key = current.dataset.filter;
      switcher.hash = location.hash;
      for (const button of filters) button.setAttribute('aria-pressed', String(button === current));
      for (const row of rows) row.hidden = key !== 'all' && key !== row.dataset.group;
      document.querySelector('#total').textContent = rows.filter(row => !row.hidden).length;
    }
    for (const button of filters) button.addEventListener('click', () => {
      const key = button.dataset.filter;
      if (button.getAttribute('aria-pressed') === 'true') return;
      history.pushState(null, '', key === 'all' ? location.pathname : '#' + key);
      select();
    });
    window.addEventListener('popstate', select);
    window.addEventListener('hashchange', select);
    select();
  }
  const players = [...document.querySelectorAll('audio, video')];
  for (const item of players) {
    item.addEventListener('play', () => {
      for (const other of players) if (other !== item && !other.paused) other.pause();
    });
  }
  const clock = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
  for (const box of document.querySelectorAll('.player')) {
    const audio = box.querySelector('audio');
    const ui = box.querySelector('.audio-ui');
    const button = ui.querySelector('.play');
    const slider = ui.querySelector('input');
    const time = ui.querySelector('output');
    const rate = ui.querySelector('.speed');
    const wave = ui.querySelector('.scrub svg');
    wave.after(wave.cloneNode(true));
    const sync = () => {
      const playing = !audio.paused && !audio.ended;
      box.classList.toggle('is-playing', playing);
      const action = english ? (playing ? 'Pause ' : 'Play ') : (playing ? '暂停' : '播放');
      button.setAttribute('aria-label', action + audio.getAttribute('aria-label'));
      if (Number.isFinite(audio.duration)) slider.max = audio.duration;
      slider.value = audio.currentTime;
      time.textContent = clock(audio.currentTime);
      slider.setAttribute('aria-valuetext', time.textContent);
      ui.style.setProperty('--played', (audio.currentTime / Number(slider.max) * 100) + '%');
    };
    const fallback = () => {
      ui.hidden = true;
      audio.controls = true;
    };
    for (const event of ['timeupdate', 'play', 'pause', 'ended', 'loadedmetadata']) audio.addEventListener(event, sync);
    audio.addEventListener('error', fallback);
    button.addEventListener('click', () => {
      if (audio.paused) audio.play().catch(e => { if (e.name !== 'AbortError') fallback(); });
      else audio.pause();
    });
    slider.addEventListener('input', () => {
      const requested = Number(slider.value);
      if (!audio.readyState && !audio.networkState) audio.load();
      audio.currentTime = requested;
      ui.style.setProperty('--played', (requested / Number(slider.max) * 100) + '%');
      time.textContent = clock(requested);
    });
    rate.addEventListener('click', () => {
      const speeds = [1, 1.25, 1.5, 2, 0.75];
      audio.playbackRate = speeds[(speeds.indexOf(audio.playbackRate) + 1) % speeds.length];
      rate.textContent = audio.playbackRate + '×';
    });
    audio.controls = false;
    ui.hidden = false;
    sync();
  }
})();
