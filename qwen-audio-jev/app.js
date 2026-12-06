(function(){
  'use strict';
  const byId = id => document.getElementById(id);
  const demos = window.JEV_DEMOS;
  const streams = window.JEV_STREAMS;
  const {words, aria, escape:html} = window.JevUI;
  const names = {choice:['选择','Choice'], noul:['判断','Noul'], score:['评分','Score']};
  const streamNames = {vad:['语音活动检测','Speech activity'], snr:['滚动信噪比','Rolling SNR']};
  const titles = {'qa-sound':'Audio question answering','qa-music':'Spoken-language understanding',intent:'Intent recognition',dialect:'Dialect identification',speaker:'Speaker verification',clotho:'Clotho audio questions',turn:'Turn completion',quality:'Overall sound quality',noise:'Noise quality',discontinuity:'Discontinuity quality'};
  const percent = probability => (probability * 100).toFixed(3) + '%';

  function probabilities(record, primitive) {
    return primitive === 'noul' ? {true: record.noul, false: 1 - record.noul} : record.probabilities;
  }
  const {questions, labels, englishQuestions, englishLabels} = window.JevSampleLanguage;
  function question(d) {
    return words(questions[d.id] ?? d.question, englishQuestions[d.id] ?? d.question);
  }
  const withoutOptionLetter = value => String(value).replace(/^\s*[（(][A-Z][）)]\s*/u, '');
  function displayLabel(criteria, key) {
    const original = criteria[key] ?? key;
    const zh = labels[original] ?? String(original).replace(/^SNR level (\d+)$/, '信噪比等级 $1');
    return words(withoutOptionLetter(zh), withoutOptionLetter(englishLabels[original] ?? original));
  }
  function bars(values, criteria) {
    const highest = Math.max(...Object.values(values));
    return Object.entries(values).map(([key, value]) => `
      <div class="${value === highest ? 'peak' : ''}">
        <div class="prob-title"><span>${displayLabel(criteria, key)}</span><b>${percent(value)}</b></div>
        <div class="track"><i style="width:${value * 100}%"></i></div>
      </div>`).join('');
  }
  function player(audio, label) {
    return `<audio controls preload="metadata" ${aria(...label)} src="${html(audio.path)}"></audio>`;
  }
  function requestFiles(demo) {
    const names = demo.audio.map(a => a.path.split('/').pop());
    const request = {
      task: demo.task, question_id: demo.questionId, question: demo.question,
      criteria: demo.criteria, audio: names,
      audio_roles: demo.audio.map(a => a.role === 'audio_0' ? 'input' : a.role),
    };
    if (demo.scoreValues) request.score_values = demo.scoreValues;
    const uri = 'data:application/json;charset=utf-8,' +
      encodeURIComponent(JSON.stringify(request, null, 2) + '\n');
    const files = demo.audio.map((a, i) => {
      const label = demo.audio.length === 1 ? 'WAV' : `WAV ${i + 1}`;
      return `<a href="${html(a.path)}" download="${html(names[i])}">${label}</a>`;
    });
    files.unshift(`<a href="${html(uri)}" download="${html(demo.id)}.json">${words('请求 JSON','Request JSON')}</a>`);
    const repo = 'https://github.com/QwenAudio/QwenAudio.github.io/blob/main/';
    const zh = repo + 'qwen-audio-jev/README.md#run-funasr', en = repo + 'README.md#run-funasr';
    const guide = `<a href="${window.JevUI.text(zh,en)}" data-href-zh="${zh}" data-href-en="${en}">${words('用 FunASR 运行','Run with FunASR')}</a>`;
    return `<div class="request-files">${words('保存到同一文件夹：','Save together:')} ${files.join(' · ')} · ${guide}</div>`;
  }
  function stopInside(element) {
    element.querySelectorAll('audio').forEach(audio => audio.pause());
  }
  document.addEventListener('play', event => {
    if (event.target instanceof HTMLAudioElement) {
      document.querySelectorAll('audio').forEach(audio => { if (audio !== event.target && !audio.paused) audio.pause(); });
    }
  }, true);

  byId('tasks').innerHTML = Object.entries(names).map(([key, name]) =>
    `<button type="button" data-task="${key}">${words(...name)}<small>${demos.filter(d => d.task === key).length}</small></button>`).join('');
  function showCase(demo) {
    const {task, result, criteria} = demo;
    const values = probabilities(result, task);
    const audio = demo.audio.map((a, i) => {
      const label = demo.audio.length > 1 ? [['参考录音','Reference recording'], ['对比录音','Comparison recording']][i] : ['样本音频','Sample audio'];
      return `<figure>${demo.audio.length > 1 ? `<figcaption>${words(...label)}</figcaption>` : ''}${player(a, label)}</figure>`;
    }).join('');
    let prediction;
    let note = words('候选项概率','Candidate probabilities');
    if (task === 'choice') {
      prediction = displayLabel(criteria, result.choice);
    } else if (task === 'noul') {
      prediction = displayLabel(criteria, result.noul >= 0.5);
      note = words('判断概率','Probabilities');
    } else if (task === 'score') {
      prediction = `${result.mapped_score.toFixed(3)} / ${Math.max(...demo.scoreValues)}`;
      note = words('评分分布','Rating distribution');
    }
    const view = byId('case-view');
    stopInside(view);
    view.innerHTML = `<div class="case-head"><p class="model-name">Qwen-Audio-3.1-Jev</p><h3>${words(demo.title,titles[demo.id])}</h3></div>
      <div class="case-body"><div class="case-input"><p class="field-label">${words('音频输入','Audio input')}</p>
      <div class="audio-group">${audio || '<p class="audio-unavailable">' + words('此样本暂未附音频。','Audio unavailable for this sample.') + '</p>'}</div>
      <p class="field-label">${words('问题','Question')}</p><p class="question">${question(demo)}</p>
      ${requestFiles(demo)}</div>
      <div class="case-output"><p class="field-label">${words(names[task][0] + '结果',names[task][1] + ' output')}</p>
      <p class="prediction">${prediction}</p><p class="field-label">${note}</p>
      <div class="distribution">${bars(values, criteria)}</div></div></div>`;
    byId('samples').querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', button.dataset.id === demo.id));
  }
  function selectTask(task) {
    const cases = demos.filter(demo => demo.task === task);
    byId('tasks').querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', button.dataset.task === task));
    byId('samples').innerHTML = cases.map(demo =>
      `<button class="sample" data-id="${html(demo.id)}"><span>${words(demo.title,titles[demo.id])}</span></button>`).join('');
    showCase(cases[0]);
  }
  byId('tasks').addEventListener('click', e => {
    const button = e.target.closest('button');
    if (button) selectTask(button.dataset.task);
  });
  byId('samples').addEventListener('click', e => {
    const button = e.target.closest('button');
    if (button) showCase(demos.find(demo => demo.id === button.dataset.id));
  });
  document.querySelectorAll('[data-jump]').forEach(link => link.addEventListener('click', () => selectTask(link.dataset.jump)));
  selectTask('choice');

  byId('stream-tasks').innerHTML = streams.map(d =>
    `<button data-stream="${html(d.id)}">${words(...streamNames[d.id])}</button>`).join('');
  const chartLabels = {vad:['语音活动概率','Speech probability'], snr:['期望信噪比等级（0–9）','Expected SNR level (0–9)']};
  function drawChart(canvas, d) {
    const w = canvas.clientWidth, h = canvas.clientHeight, scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    const palette = getComputedStyle(canvas);
    ctx.strokeStyle = palette.getPropertyValue('--line').trim();
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(0, 3 + i * (h - 6) / 4); ctx.lineTo(w, 3 + i * (h - 6) / 4); ctx.stroke();
    }
    ctx.beginPath();
    for (const frame of d.frames) {
      const value = d.primitive === 'score' ? frame.score / 9 : frame.noul;
      const x = frame.time / d.frames.at(-1).time * w;
      const y = 3 + (1 - value) * (h - 6);
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = palette.getPropertyValue('--violet').trim(); ctx.lineWidth = 2; ctx.stroke();
    ctx.lineTo(w,h); ctx.lineTo(w * d.frames[0].time / d.frames.at(-1).time,h);
    ctx.fillStyle = '#a37ae52e'; ctx.fill();
  }

  let chartObserver;
  function selectStream(d) {
    const view = byId('stream-view');
    stopInside(view);
    chartObserver?.disconnect();
    byId('stream-tasks').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.stream === d.id));
    view.innerHTML = `<div class="case-head"><p class="model-name">Qwen-Audio-3.1-Jev-Tiny</p><h3>${words(...streamNames[d.id])}</h3></div>
      <div class="stream-body"><div class="stream-input"><p class="field-label">${words('音频时间轴','Audio timeline')}</p>
      ${player(d.audio, streamNames[d.id])}<p class="question">${question(d)}</p>
      <p class="field-label">${words(...chartLabels[d.id])}</p><div class="chart"><canvas id="timeline" ${aria(...chartLabels[d.id])}></canvas><i id="cursor"></i></div>
      <label for="frame-seek" class="meta">${words('定位决策时刻','Seek to a decision')}</label><input id="frame-seek" type="range" min="0" max="${d.frames.length}" step="1" value="0">
      <div class="case-meta meta"><span>0.00 ${words('秒','s')}</span><span>${d.frames.at(-1).time.toFixed(2)} ${words('秒','s')}</span></div></div>
      <div class="stream-output"><div class="frame-head"><p class="field-label">${words('逐帧输出','Frame output')}</p><output id="frame-time"></output></div><div id="reading"></div></div></div>`;
    const audio = view.querySelector('audio');
    const seek = byId('frame-seek');
    let previous = -1;
    function renderTime(seconds) {
      const frameNumber = d.frames.findLastIndex(f => f.time <= seconds + 0.0001) + 1;
      byId('cursor').style.left = `${Math.min(seconds / d.frames.at(-1).time * 100, 100)}%`;
      if (frameNumber === previous) return;
      previous = frameNumber;
      seek.value = frameNumber;
      const frame = d.frames[frameNumber - 1];
      byId('frame-time').innerHTML = `${(frame?.time ?? 0).toFixed(2)} ${words('秒','s')}`;
      if (!frame) {
        byId('reading').innerHTML = `<p class="note">${words('播放或拖动时间轴查看结果。','Play or scrub to see the result.')}</p>`;
        return;
      }
      const values = probabilities(frame, d.primitive);
      const winner = Object.keys(values).reduce((a,b) => values[a] >= values[b] ? a : b);
      const label = d.primitive === 'score' ? `${frame.score.toFixed(3)} / 9` : displayLabel(d.criteria, winner);
      byId('reading').innerHTML = `<p class="prediction">${label}</p><div class="distribution">${bars(values, d.criteria)}</div>`;
    }
    seek.addEventListener('input', () => {
      const target = d.frames[Number(seek.value) - 1]?.time ?? 0;
      audio.currentTime = target;
      renderTime(target);
    });
    audio.addEventListener('timeupdate', () => { if (audio.isConnected) renderTime(audio.currentTime); });
    renderTime(0);
    const canvas = byId('timeline');
    chartObserver = new ResizeObserver(() => drawChart(canvas, d));
    chartObserver.observe(canvas);
  }
  byId('stream-tasks').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) selectStream(streams.find(d => d.id === button.dataset.stream));
  });
  document.addEventListener('jev-example', ({detail}) => {
    if (detail.stream) selectStream(streams.find(d => d.id === detail.stream));
    else {
      const demo = demos.find(d => d.id === detail.sample);
      selectTask(demo.task);
      showCase(demo);
    }
  });
  selectStream(streams[0]);

  const benchmarkSwitches = document.querySelector('.bench-switches');
  benchmarkSwitches?.addEventListener('click', event => {
    const selected = event.target.closest('button[data-benchmark]');
    if (!selected) return;
    for (const button of benchmarkSwitches.querySelectorAll('button')) {
      const active = button === selected;
      button.setAttribute('aria-pressed', active);
      byId(button.getAttribute('aria-controls')).hidden = !active;
    }
  });

  const navLinks = [...document.querySelectorAll('header nav a')];
  const chapters = navLinks.map(link => document.querySelector(link.hash));
  let currentChapter, pendingFrame;
  function updateChapter() {
    pendingFrame = 0;
    const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    const next = atBottom ? chapters.at(-1) :
      chapters.findLast(section => section.getBoundingClientRect().top <= 180) || chapters[0];
    if (next === currentChapter) return;
    const previous = currentChapter;
    currentChapter = next;
    previous?.classList.remove('is-current');
    next.classList.add('is-current');
    for (const link of navLinks) {
      if (link.hash === '#' + next.id) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
    if (next.id === 'demos' || previous?.id === 'demos') {
      const selected = byId('stream-tasks').querySelector('[aria-pressed=true]').dataset.stream;
      drawChart(byId('timeline'), streams.find(d => d.id === selected));
    }
  }
  function scheduleChapter() {
    if (!pendingFrame) pendingFrame = requestAnimationFrame(updateChapter);
  }
  window.addEventListener('scroll',scheduleChapter,{passive:true});
  window.addEventListener('resize',scheduleChapter);
  const chapterObserver = new ResizeObserver(scheduleChapter);
  chapters.forEach(section => chapterObserver.observe(section));
  updateChapter();
})();
