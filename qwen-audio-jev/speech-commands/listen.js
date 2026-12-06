(() => {
  const samples = JSON.parse(document.getElementById('examples').textContent);
  const selector = document.getElementById('sample');
  const player = document.getElementById('player');
  const query = new URLSearchParams(location.search);
  const text = window.JevUI.text;
  const label = word => word === 'unknown' ? text('其他词', 'Unknown word')
    : word === 'silence' ? text('无语音', 'No speech') : word;
  const percent = number => new Intl.NumberFormat(document.documentElement.lang, {
    style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2
  }).format(number);

  function show(share) {
    const reference = selector.value;
    const sample = samples[reference];
    if (!sample) return;
    document.getElementById('reference').textContent = label(reference);
    document.getElementById('prediction').textContent = label(sample.prediction);
    document.getElementById('probability').textContent = percent(sample.probabilities[sample.prediction]);
    const adapted = sample.adapted;
    document.getElementById('adapted-prediction').textContent = label(adapted.prediction);
    document.getElementById('adapted-probability').textContent = percent(adapted.probabilities[adapted.prediction]);
    document.getElementById('filename').textContent = sample.id;
    const demo = ['unknown', 'silence'].includes(reference) ? reference : 'yes';
    document.getElementById('compare-live').href = 'https://funaudiollm-qwen-audio-jev.hf.space/?demo=command-' + demo;
    const url = 'audio/' + reference + '.wav';
    if (player.getAttribute('src') !== url) {
      player.pause();
      player.src = url;
      player.load();
      document.getElementById('media-status').textContent = '';
    }
    document.getElementById('original').href = url;
    const list = document.getElementById('distribution');
    list.replaceChildren();
    Object.entries(sample.probabilities).sort((a, b) => b[1] - a[1]).forEach(([name, value]) => {
      const item = document.createElement('tr');
      const word = document.createElement('th');
      word.scope = 'row';
      const score = document.createElement('td');
      word.textContent = label(name);
      score.textContent = percent(value);
      const tunedScore = document.createElement('td');
      tunedScore.textContent = percent(adapted.probabilities[name]);
      item.append(word, score, tunedScore);
      list.append(item);
    });
    document.title = text('短语音命令识别', 'Recognizing short spoken commands') + ' · Qwen Audio';
    if (share) {
      const locationUrl = new URL(location.href);
      locationUrl.searchParams.set('sample', reference);
      locationUrl.searchParams.set('lang', document.documentElement.lang === 'en' ? 'en' : 'zh');
      history.replaceState(null, '', locationUrl);
    }
  }
  const fromLink = query.get('sample');
  if (Object.hasOwn(samples, fromLink)) selector.value = fromLink;
  const lang = query.get('lang');
  if (lang === 'en' || lang === 'zh') document.querySelector('[data-lang="' + lang + '"]').click();
  selector.addEventListener('change', () => show(true));
  document.addEventListener('jev-language', () => show(true));
  player.addEventListener('error', () => {
    document.getElementById('media-status').textContent = text(
      '浏览器未能播放这段音频，可打开下方 WAV 文件。',
      'This browser could not play the recording. Open the WAV file below.'
    );
  });
  const review = document.getElementById('review-film');
  const film = review.querySelector('video');
  const subtitles = document.getElementById('film-subtitles');
  const tracks = Array.from(film.textTracks).filter(track => track.kind === 'subtitles');
  subtitles.addEventListener('change', () => {
    tracks.forEach(track => { track.mode = track.language === subtitles.value ? 'showing' : 'disabled'; });
  });
  film.textTracks.addEventListener('change', () => {
    subtitles.value = tracks.find(track => track.mode === 'showing')?.language || '';
  });
  review.addEventListener('toggle', () => { if (!review.open) film.pause(); });
  film.addEventListener('play', () => player.pause());
  player.addEventListener('play', () => film.pause());
  show(false);
})();
