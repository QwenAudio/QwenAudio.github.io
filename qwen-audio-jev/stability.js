(() => {
  'use strict';
  // The six 64-position series trace the vector coordinates in report Figure 3.
  const benchmarks = [{"name":"MMAU-mini","native":[76.49,71.01],"scores":[[75.9,72.8,77.0,76.3,75.8,76.1,76.2,75.7,75.7,76.1,75.8,76.5,75.9,76.7,76.4,76.5,77.1,75.5,77.3,77.9,76.2,75.5,75.1,78.3,77.9,76.4,76.2,76.5,76.1,77.8,77.1,77.6,77.7,78.3,77.7,75.4,76.5,77.1,76.9,76.1,77.8,78.2,77.0,76.2,77.0,78.5,78.8,77.4,78.1,74.8,75.3,75.6,77.3,76.6,78.6,75.9,77.1,78.4,78.0,78.0,79.5,76.3,75.3,76.2],[75.2,70.0,71.7,74.8,72.7,72.0,76.4,74.6,69.6,77.1,75.8,68.6,71.6,78.7,73.7,70.5,75.8,70.2,79.2,71.6,68.0,70.5,68.8,75.5,73.1,74.0,68.9,71.1,69.3,71.1,64.3,63.4,64.0,64.7,63.6,63.0,64.6,66.1,59.7,68.1,67.9,64.3,58.8,60.3,55.8,51.0,48.8,51.3,48.7,43.4,56.4,54.6,55.8,69.2,43.1,65.0,55.6,53.5,46.9,44.7,38.7,33.1,50.9,57.4]]},{"name":"MMSU","native":[82.23,65.99],"scores":[[82.2,80.82,82.74,82.42,82.3,82.32,82.12,82.16,82.62,82.54,82.44,82.62,82.78,82.6,82.4,82.46,82.72,82.26,82.96,83.22,82.1,82.22,82.16,83.06,82.92,82.16,82.18,82.22,81.82,82.86,82.38,82.38,82.54,83.38,82.82,82.24,82.68,82.86,82.38,82.16,83.2,83.16,82.4,81.88,82.06,82.04,82.68,81.32,81.72,80.38,81.02,81.42,81.32,80.56,82.3,79.9,81.16,80.38,81.7,81.22,82.58,79.24,79.6,81.24],[70.88,67.44,65.82,67.98,66.14,66.26,69.2,69.1,66.58,70.44,67.24,62.5,63.72,67.68,65.54,61.64,68.2,59.84,68.96,62.96,58.58,65.66,64.9,67.98,64.26,66.56,59.72,57.66,59.62,64.76,57.0,57.64,58.64,57.66,54.76,55.56,56.04,59.7,51.88,61.98,60.78,56.2,50.38,55.32,50.12,47.7,43.5,45.42,43.76,38.78,47.16,47.36,51.58,63.12,40.66,56.96,49.98,46.4,44.36,41.28,36.74,32.12,48.26,51.58]]},{"name":"MMAR","native":[68.04,53.75],"scores":[[67.5,67.0,68.1,67.8,67.6,68.6,68.1,67.4,69.1,68.5,68.9,68.4,68.1,68.3,68.4,68.6,69.4,66.9,69.3,69.2,66.8,66.3,66.2,68.9,69.8,67.8,67.7,69.0,67.2,68.9,67.7,68.7,68.8,69.0,69.0,65.3,68.3,68.6,67.4,67.6,69.4,70.5,66.7,68.7,68.2,70.5,69.9,67.2,68.6,65.5,67.1,65.5,67.2,68.0,68.9,64.8,67.9,68.8,69.3,69.0,70.1,68.2,66.4,66.8],[61.8,54.5,56.7,59.5,54.1,55.3,59.1,55.9,50.3,57.5,57.9,47.4,50.4,60.4,55.4,49.6,58.2,48.4,66.5,54.6,48.5,54.2,51.5,60.5,59.3,57.6,50.0,53.5,52.7,59.3,47.2,47.4,47.0,47.8,47.4,45.4,50.1,50.9,43.8,52.5,51.7,45.8,42.7,47.6,44.4,38.5,39.2,38.6,34.4,27.7,39.2,35.7,39.7,59.2,32.7,44.6,33.8,32.9,36.1,37.7,29.2,22.6,32.1,37.7]]}];
  const t = window.JevUI.text;
  const host = document.getElementById('slot-player');
  host.innerHTML = `
    <div class="slot-datasets" role="group">${benchmarks.map((b,i)=>`<button type="button" data-series="${i}">${b.name}</button>`).join('')}</div>
    <div class="slot-readings"><div><span class="slot-axis"></span><strong class="slot-count"></strong></div>
      <div class="slot-jev"><span>Jev</span><strong></strong></div>
      <div class="slot-tiny"><span>Jev-Tiny</span><strong></strong></div></div>
    <svg class="slot-chart" role="img"></svg>
    <div class="slot-transport"><button type="button" class="slot-play"></button><input type="range" min="1" max="64" value="1" step="1"></div><div class="slot-comparison"></div>`;
  const find = selector => host.querySelector(selector);
  const svg = find('svg'), slider = find('input'), play = find('.slot-play');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let dataset = 0, slot = reduced.matches ? 64 : 1, timer = 0, started = false, visible = false;
  let width, x, y;
  const point = (v,i) => x(i).toFixed(2)+','+y(v).toFixed(2);
  function drawSummary(){
    const data=benchmarks[dataset];
    const table=document.querySelector('#bench-position table');
    const rows=Array.from(table.tBodies[0].rows).filter(r=>r.cells[0].textContent===data.name);
    find('.slot-comparison').innerHTML=rows.map(row=>{
      const cells=Array.from(row.cells,cell=>cell.textContent);
      return `<article class="metric-card"><h5>${cells[1]}</h5>${cells.slice(2).map((v,i)=>`<div class="metric-reading"><span>${table.tHead.rows[0].cells[i+2].textContent}</span><strong>${v}%</strong><div><i class="series-${i%2}" style="width:${v}%"></i></div></div>`).join('')}</article>`;
    }).join('');
  }
  function buildChart() {
    width = Math.max(250, Math.floor(svg.getBoundingClientRect().width));
    const height = width < 520 ? 216 : 266;
    x = i => 40+i*(width-56)/63;
    y = v => 12+(100-v)*(height-44)/100;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const data = benchmarks[dataset];
    svg.innerHTML = [0,25,50,75,100].map(v=>`<line class="slot-grid" x1="40" x2="${x(63)}" y1="${y(v)}" y2="${y(v)}"/><text x="32" y="${y(v)+4}" text-anchor="end">${v}%</text>`).join('') +
      [1,16,32,48,64].map(v=>`<text x="${x(v-1)}" y="${height-8}" text-anchor="middle">${v}</text>`).join('')+
      data.scores.map((values,i)=>`<g class="${i?'slot-tiny':'slot-jev'}">
        <line class="slot-mean" x1="40" x2="${x(63)}" y1="${y(data.native[i])}" y2="${y(data.native[i])}"/>
        <polyline class="slot-faint" points="${values.map(point).join(' ')}"/>
        <polyline class="slot-line"/><circle r="4.5"/></g>`).join('')+
      `<line class="slot-cursor" y1="${y(100)}" y2="${y(0)}"/>`;
    drawSummary();render();
  }
  function render() {
    const data = benchmarks[dataset];
    slider.value = slot;
    const label = t('正确答案位置','Correct-answer position');
    find('.slot-axis').textContent = label;
    find('.slot-count').textContent = slot+' / 64';
    svg.setAttribute('aria-label', data.name+' · '+t('逐位置准确率','Accuracy by answer position'));
    slider.setAttribute('aria-label',label);
    slider.setAttribute('aria-valuetext',slot+' / 64');
    const cursor = find('.slot-cursor');
    cursor.setAttribute('x1',x(slot-1)); cursor.setAttribute('x2',x(slot-1));
    data.scores.forEach((series,i)=>{
      const cls = i?'.slot-tiny':'.slot-jev';
      const val = series[slot-1];
      find(cls+' strong').textContent = val.toFixed(2)+'%';
      find(cls+' .slot-line').setAttribute('points',series.slice(0,slot).map(point).join(' '));
      const dot = find(cls+' circle');dot.setAttribute('cx',x(slot-1));dot.setAttribute('cy',y(val));
    });
    find('.slot-datasets').setAttribute('aria-label',t('选择评测集','Select benchmark'));
    host.querySelectorAll('[data-series]').forEach((b,i)=>b.setAttribute('aria-pressed',String(dataset===i)));
    play.textContent = timer?t('Ⅱ 暂停','Ⅱ Pause'):slot===64?t('↻ 重播','↻ Replay'):t('▷ 播放','▷ Play');
  }
  function stop() {clearInterval(timer);timer=0;render();}
  function start() {
    if(timer)return;
    started=true;
    if(slot===64)slot=1;
    timer=setInterval(()=>{
      slot++;
      if(slot===64)stop();else render();
    },135);
    render();
  }
  function syncVisibility(){
    if(document.hidden || !visible){if(timer)stop();return;}
    if(!started&&!reduced.matches)start();
  }
  play.onclick=()=>{if(timer)stop();else start();};
  slider.oninput=()=>{started=true;slot=Number(slider.value);stop();};
  find('.slot-datasets').onclick=e=>{
    const button=e.target.closest('[data-series]');if(!button)return;
    dataset=Number(button.dataset.series);buildChart();
  };
  buildChart();
  new ResizeObserver(()=>{if(svg.clientWidth && Math.floor(svg.getBoundingClientRect().width)!==width)buildChart();}).observe(svg);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;syncVisibility();},{threshold:.15}).observe(host);
  reduced.addEventListener('change',()=>{if(reduced.matches){started=true;slot=64;stop();}});
  document.addEventListener('visibilitychange',syncVisibility);
  document.addEventListener('jev-language', ()=>{drawSummary();render();});
  function openPositionLink(){
    if(location.hash!=='#bench-position')return;
    document.querySelector('[data-benchmark="position"]').click();
    document.getElementById('benchmarks').scrollIntoView({behavior:'instant'});
  }
  window.addEventListener('hashchange',openPositionLink);
  openPositionLink();
})();
