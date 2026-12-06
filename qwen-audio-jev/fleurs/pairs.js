(async () => {
  const pairSelect = document.getElementById('pair');
  const errors = document.getElementById('only-errors');
  const next = document.getElementById('next');
  const reveal = document.getElementById('reveal');
  const answers = document.getElementById('answers');
  const players = [...document.querySelectorAll('audio')];
  const links = [...document.querySelectorAll('.wav-link')];
  const text = window.JevUI.text;
  const locale = () => document.documentElement.lang === 'en' ? 'en' : 'zh';
  const langName = key => key === 'cmn' ? text('普通话', 'Mandarin') : text('粤语', 'Cantonese');
  const percent = value => new Intl.NumberFormat(locale(), {
    style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2
  }).format(value);
  const query = () => new URL(location.href);
  let restoring = false;
  let study;
  let pair;

  function updateText() {
    document.title = text('普通话还是粤语？', 'Mandarin or Cantonese?') + ' · Qwen-Audio Jev';
    reveal.textContent = answers.hidden ? text('揭晓标签与判断', 'Reveal labels and predictions')
      : text('隐藏标签与判断', 'Hide labels and predictions');
    reveal.setAttribute('aria-expanded', String(!answers.hidden));
    if (!pair || answers.hidden) return;
    answers.replaceChildren();
    pair.recordings.forEach((clip, index) => {
      const card = document.createElement('article');
      const append = (tag, content) => {
        const node = document.createElement(tag);
        node.textContent = content;
        card.append(node);
        return node;
      };
      const letter = index === 0 ? 'A' : 'B';
      append('h3', text('录音 ', 'Recording ') + letter + ' · ' + langName(clip.reference));
      append('p', 'Jev-Tiny' + text(' 选择了', ' chose ') + langName(clip.prediction)
        + (clip.prediction === clip.reference ? text('（正确）', ' (correct)') : text('（错分）', ' (error)')));
      append('p', langName('cmn') + ' ' + percent(clip.p_cmn) + ' · ' + langName('yue') + ' ' + percent(clip.p_yue));
      append('blockquote', clip.transcript).lang = clip.reference === 'cmn' ? 'zh-Hans' : 'yue-Hant';
      if (clip.reference !== clip.prediction) card.classList.add('error');
      answers.append(card);
    });
  }

  function save(method) {
    const url = query();
    url.searchParams.set('pair', String(pair.id));
    url.searchParams.set('lang', locale());
    if (errors.checked) url.searchParams.set('errors', '1');
    else url.searchParams.delete('errors');
    if (url.href !== location.href) history[method](null, '', url);
  }

  function show() {
    pair = study.pairs.find(item => String(item.id) === pairSelect.value);
    answers.hidden = true;
    answers.replaceChildren();
    pair.recordings.forEach((clip, i) => {
      const url = study.audioBase + clip.file;
      players[i].pause();
      players[i].src = url;
      links[i].href = url;
    });
    updateText();
  }

  function choices(preferred) {
    const visible = study.pairs.filter(item => !errors.checked || item.recordings.some(r => r.prediction !== r.reference));
    pairSelect.replaceChildren(...visible.map(item => new Option(String(item.id), String(item.id))));
    if (visible.some(item => String(item.id) === preferred)) pairSelect.value = preferred;
    show();
  }

  function restore() {
    restoring = true;
    try {
      const params = query().searchParams;
      const lang = params.get('lang');
      if (lang === 'en' || lang === 'zh') document.querySelector('[data-lang="' + lang + '"]').click();
      errors.checked = params.get('errors') === '1';
      choices(params.get('pair') || '1728');
      save('replaceState');
    } finally {
      restoring = false;
    }
  }

  const initialLang = query().searchParams.get('lang');
  if (initialLang === 'en' || initialLang === 'zh') {
    document.querySelector('[data-lang="' + initialLang + '"]').click();
  }
  updateText();
  try {
    const response = await fetch('pairs.json');
    if (!response.ok) throw new Error('Study unavailable');
    study = await response.json();
  } catch {
    const status = document.getElementById('load-status');
    status.hidden = false;
    pairSelect.disabled = errors.disabled = next.disabled = reveal.disabled = true;
    return;
  }
  document.addEventListener('jev-language', () => {
    updateText();
    if (!restoring && pair) save('pushState');
  });
  pairSelect.addEventListener('change', () => { show(); save('pushState'); });
  errors.addEventListener('change', () => { choices(pairSelect.value); save('pushState'); });
  next.addEventListener('click', () => {
    pairSelect.selectedIndex = (pairSelect.selectedIndex + 1) % pairSelect.options.length;
    show();
    save('pushState');
  });
  reveal.addEventListener('click', () => { answers.hidden = !answers.hidden; updateText(); });
  players.forEach((player, i) => player.addEventListener('play', () => players[1 - i].pause()));
  window.addEventListener('popstate', restore);
  restore();
})();
