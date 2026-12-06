(() => {
  const {text, escape} = window.JevUI;
  const byId = id => document.getElementById(id);
  const models = ['original', 'tuned'];
  const names = {original: ['原版 Tiny', 'Original Tiny'], tuned: ['微调 Tiny', 'Fine-tuned Tiny']};
  const labels = {
    chainsaw:'电锯', 'clock tick':'钟表声', 'crackling fire':'火焰噼啪声', 'crying baby':'婴儿哭声',
    dog:'狗叫', helicopter:'直升机', rain:'雨声', rooster:'公鸡啼鸣', 'sea waves':'海浪', sneezing:'喷嚏'
  };
  const classes = {correct: ['保留且正确','Kept and correct'], wrong: ['保留但误判','Kept and wrong'], review: ['送交复核','Sent for review']};
  const audioMirror = 'https://cdn.jsdelivr.net/gh/karolpiczak/ESC-50@33c8ce9eb2cf0b1c2f8bcf322eb349b6be34dbb6/audio/';
  const audioBase = 'https://raw.githubusercontent.com/karolpiczak/ESC-50/33c8ce9eb2cf0b1c2f8bcf322eb349b6be34dbb6/audio/';
  const player = byId('player');
  const query = new URLSearchParams(location.search);
  let rows;
  let clips = [];

  function translatedLabel(label) { return text(labels[label], label); }
  function contextCount(count) { return text('当前测试录音：' + count + ' 段', count + ' held-out recordings selected'); }
  function setQuery() {
    const url = new URL(location.href);
    for (const id of ['fold','cutoff','model']) url.searchParams.set(id, byId(id).value);
    url.searchParams.set('lang', document.documentElement.lang === 'en' ? 'en' : 'zh');
    const selectedClip = byId('recording').value;
    if (selectedClip) url.searchParams.set('clip', selectedClip);
    else url.searchParams.delete('clip');
    history.replaceState(null, '', url);
  }

  function comparison(subset, cutoff) {
    const legend = Object.entries(classes).map(([key, words]) =>
      '<span><i class="' + key + '" aria-hidden="true"></i>' + text(...words) + '</span>').join('');
    const cards = models.map(model => {
      const kept = subset.filter(row => row[model].confidence >= cutoff);
      const wrong = kept.filter(row => row[model].label !== row.reference).length;
      const counts = {correct: kept.length - wrong, wrong, review: subset.length - kept.length};
      const bar = Object.entries(counts).map(([key, count]) =>
        '<i class="' + key + '" style="width:' + 100 * count / subset.length + '%"></i>').join('');
      const metric = (label, value) => '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>';
      const metrics = metric(text('保留数','Kept'), kept.length) +
        Object.entries(counts).map(([key, value]) => metric(text(...classes[key]), value)).join('');
      return '<div class="result-card" data-model="' + model + '"><h3>' + text(...names[model]) +
        '</h3><div class="scoreline" aria-hidden="true">' + bar + '</div><dl class="counts">' + metrics + '</dl></div>';
    }).join('');
    byId('comparison-result').innerHTML = '<p class="context">' + contextCount(subset.length) +
      '</p><div class="legend" aria-hidden="true">' + legend + '</div>' + cards;
  }

  function showClip() {
    const row = clips.find(row => row.filename === byId('recording').value);
    if (!row) {
      byId('clip').textContent = text('当前条件下没有可试听的保留误判。可调低门槛或更换测试折。',
        'No retained errors are available to play for this selection. Lower the cutoff or choose another fold.');
      if (player.hasAttribute('src')) { player.removeAttribute('src'); delete player.dataset.filename; player.load(); }
      player.hidden = true;
      byId('media-message').textContent = '';
      return;
    }
    const tags = models.map(model => {
      const {label, confidence} = row[model];
      return '<div><dt>' + text(...names[model]) + '</dt><dd>' + translatedLabel(label) +
        ' <small>' + (confidence * 100).toFixed(2) + '%</small></dd></div>';
    }).join('');
    const audioUrl = audioBase + encodeURIComponent(row.filename);
    const sourceUrl = 'https://freesound.org/s/' + row.sourceId + '/';
    byId('clip').innerHTML = '<dl class="clip-labels"><div><dt>' + text('参考标签','Reference label') +
      '</dt><dd>' + translatedLabel(row.reference) + '</dd></div>' + tags + '</dl><p>' +
      text('录音来源','Recording') + ' · <a href="' + sourceUrl + '">' + escape(row.title) + '</a> · ' +
      escape(row.credit) + ' · ' + escape(row.license) + ' · <a href="' + audioUrl + '">' +
      text('打开原始 WAV','Open excerpt WAV') + '</a></p>';
    if (player.dataset.filename !== row.filename) {
      byId('media-message').textContent = '';
      player.dataset.filename = row.filename;
      player.src = audioMirror + encodeURIComponent(row.filename);
    }
    player.hidden = false;
    if (player.error) mediaError();
  }
  function mediaError() {
    if (!player.hasAttribute('src') || !player.error) return;
    if (player.src.startsWith(audioMirror)) {
      player.src = audioBase + encodeURIComponent(player.dataset.filename);
      player.play().catch(() => {});
      return;
    }
    byId('media-message').textContent = text(
      '播放器未能读取录音，可尝试上方的 WAV 或来源链接。',
      'The recording could not be loaded. Try the WAV or source link above.');
  }
  function render() {
    document.title = text('ESC-10 分类置信度实验','ESC-10 confidence and review') + ' · Qwen Audio';
    if (!rows) return;
    const fold = byId('fold').value;
    const subset = fold === 'all' ? rows : rows.filter(row => row.fold === Number(fold));
    const cutoff = Number(byId('cutoff').value);
    const selectedModel = byId('model').value;
    comparison(subset, cutoff);
    clips = subset.filter(row => ['CC0', 'CC-BY'].includes(row.license) && row[selectedModel].confidence >= cutoff &&
      row[selectedModel].label !== row.reference).sort((a, b) =>
      b[selectedModel].confidence - a[selectedModel].confidence ||
      a.filename.localeCompare(b.filename)).slice(0, 5);
    const picker = byId('recording');
    const previous = picker.value;
    picker.replaceChildren(...clips.map(row => new Option(row.filename, row.filename)));
    picker.disabled = !clips.length;
    if (!clips.length) picker.add(new Option(text('无匹配录音','No matching clips'), ''));
    if (clips.some(row => row.filename === previous)) picker.value = previous;
    showClip();
  }

  for (const id of ['fold','cutoff','model']) {
    const control = byId(id);
    const initial = query.get(id);
    if (Array.from(control.options).some(option => option.value === initial)) control.value = initial;
    control.addEventListener('change', () => { render(); setQuery(); });
  }
  if (['en','zh'].includes(query.get('lang'))) document.querySelector('[data-lang="' + query.get('lang') + '"]').click();
  document.addEventListener('jev-language', () => { render(); setQuery(); });
  byId('recording').addEventListener('change', () => { showClip(); setQuery(); });
  player.addEventListener('error', mediaError);
  render();
  fetch('predictions.json').then(response => {
    if (!response.ok) throw Error('Could not load predictions');
    return response.json();
  }).then(data => {
    rows = data;
    render();
    if (clips.some(row => row.filename === query.get('clip'))) {
      byId('recording').value = query.get('clip');
      showClip();
    }
  }).catch(() => {
    byId('comparison-result').replaceChildren(document.createTextNode(text(
      '未能读取预测，请刷新页面或打开下方的完整预测数据。',
      'Predictions could not be loaded. Refresh or open the full prediction data below.')));
  });
})();
