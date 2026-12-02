(() => {
  const {text: t, escape: html} = window.JevUI;
  const find = id => document.getElementById(id);
  let timing = 'clip';
  function renderTiming(){
    const streaming = timing === 'stream';
    const chunk = '<span class="chunk" aria-hidden="true">' +
      [5,12,8,19,13,24,16,8,14,5].map(h=>`<i style="height:${h}px"></i>`).join('') + '</span>';
    const mark = token => '<code>&lt;'+token+'&gt;</code>';
    const unit = streaming ? chunk + mark('decide_streaming') : chunk.repeat(3) + mark('decide');
    find('token-diagram').innerHTML = (streaming ? [unit,unit] : [unit]).map((u,i)=>
      `<div class="token-step" style="--delay:${i*320}ms">${u}</div>`).join('');
    find('timing-note').textContent = streaming ?
      t('Jev-Tiny 每接收 160 ms 音频就读出一次结果。每次判断只使用当前及之前的声音。','Jev-Tiny reads a decision every 160 ms, using the current audio chunk and the preceding audio.') :
      t('Jev 和 Jev-Tiny 都能处理完整录音。音频结束后追加一个决策标记，由问题指定的读出头计算结果。','Both models can process a complete recording. A decision token follows the audio and its state feeds the readout selected by the question.');
    document.querySelectorAll('[data-timing]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.timing===timing)));
  }
  document.querySelector('.mode-tabs').addEventListener('click',e=>{
    const b=e.target.closest('[data-timing]');if(!b)return;
    timing=b.dataset.timing;renderTiming();
  });

  const selected = {choice:0,noul:0,score:2};
  function pairedChart(host,key){
    const table=host.parentElement.querySelector('table');
    const metrics=[...table.querySelectorAll('thead tr:first-child th[colspan]')].map(th=>th.textContent.trim());
    const index=selected[key];
    const isPercent=key==='choice'||(key==='noul'&&index<3);
    const rows=[...table.tBodies[0].rows].map(row=>({
      name:row.cells[0].textContent,values:[row.cells[1+index*2].textContent,row.cells[2+index*2].textContent]
    })).filter(row=>row.values.every(v=>Number.isFinite(parseFloat(v))));
    // Keep zero as the common origin; correlations in these reported rows are all positive.
    const limit=isPercent?100:(key==='score'&&index<2||key==='noul'?0.3:1);
    const max=Math.max(limit,...rows.flatMap(r=>r.values.map(Number)));
    const unit=isPercent?'%':'';
    const options=metrics.map((m,i)=>`<option value="${i}" ${i===index?'selected':''}>${html(m)}</option>`).join('');
    const cards=rows.map(r=>`<article class="metric-card"><h5>${html(r.name)}</h5>${r.values.map((v,i)=>`<div class="metric-reading"><span>${i?'Jev-Tiny':'Jev'}</span><strong>${v}${unit}</strong><div><i class="series-${i}" style="width:${Number(v)/max*100}%"></i></div></div>`).join('')}</article>`).join('');
    host.innerHTML=`<div class="chart-controls"><label>${t('比较指标','Compare metric')} <select data-metric="${key}">${options}</select></label><small>${t('统一刻度','Shared scale')} · 0–${max}${unit}</small></div>
      <div class="metric-grid">${cards}</div>`;
  }
  function streamingChart(host){
    const table=host.parentElement.querySelector('table');
    const vad=[...table.tBodies[0].rows].map(row=>[row.cells[row.cells.length-2].textContent,parseFloat(row.lastElementChild.textContent)]);
    const snr=[...table.tBodies[1].rows].map(row=>parseFloat(row.lastElementChild.textContent));
    const distribution=[snr[1],snr[2]-snr[1],100-snr[2]];
    const labels=[t('完全一致','Exact level'),t('相差一级','One level apart'),t('相差两级及以上','Two or more apart')];
    host.innerHTML=`<div class="stream-results"><article><small>AISHELL-4 · NOUL</small><h4>${t('逐帧检测语音活动','Detecting speech frame by frame')}</h4><p>${t('1,441 段音频，286,310 次计分判断。测试阈值为 0.20。','1,441 clips and 286,310 scored decisions. The test threshold is 0.20.')}</p>${vad.map(([label,v])=>`<div class="vad-row"><span>${html(label)}</span><i><b style="width:${v}%"></b></i><strong>${v.toFixed(2)}%</strong></div>`).join('')}</article>
      <article><small>ROLLING SNR · SCORE</small><h4>${t('预测档位离参考值有多远？','How far is the predicted level from the reference?')}</h4><p>${t('360 段音频，29,736 次计分判断。依据过去 1.28 秒的声音，从 10 档中选择信噪比。','360 clips and 29,736 scored decisions. Each estimate selects one of ten SNR levels from the previous 1.28 seconds.')}</p>
      <div class="segments">${distribution.map((v,i)=>`<i class="seg-${i}" style="width:${v}%"></i>`).join('')}</div>
      ${distribution.map((v,i)=>`<div class="segment-key"><i class="seg-${i}"></i>${labels[i]}<strong>${v.toFixed(2)}%</strong></div>`).join('')}
      <p>${t('平均绝对误差','Mean absolute error')} <b>${snr[0]} ${t('级','levels')}</b> · ${t('相差一级以内','Within one level')} <b>${snr[2]}%</b></p></article></div><p class="finding">${t('160 ms 是评测的决策间隔。测试使用录音回放，未测量端到端推理延迟。','160 ms is the interval between evaluated decisions. This recording-replay test does not measure end-to-end inference latency.')}</p>`;
  }
  const results=find('benchmarks');
  results.addEventListener('change',event=>{
    const key=event.target.dataset.metric;
    if(!key)return; selected[key]=Number(event.target.value);
    const host=event.target.closest('[data-chart]'); pairedChart(host,key);
    host.querySelector('select').focus({preventScroll:true});
  });
  const dialog=find('fig-dialog');
  document.querySelectorAll('.report-figure a').forEach(a=>a.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||typeof dialog.showModal!=='function')return;
    event.preventDefault();
    const img=a.closest('figure').querySelector('img');
    find('figure-large').src=img.src;find('figure-large').alt=img.alt;
    find('figure-file').href=a.href;dialog.showModal();
  }));
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
  function renderResearch(){
    renderTiming();
    document.querySelectorAll('[data-chart]').forEach(host=>{
      const key=host.dataset.chart;if(key==='stream')streamingChart(host);else pairedChart(host,key);
    });
    document.querySelectorAll('[data-alt-en]').forEach(img=>{img.dataset.altZh??=img.alt;img.alt=t(img.dataset.altZh,img.dataset.altEn);});
  }
  document.addEventListener('jev-language',renderResearch);
  renderResearch();
})();

const route = document.querySelector('.road-grid');
new IntersectionObserver(([entry])=>{
  route.classList.toggle('arrived',entry.isIntersecting);
},{threshold:.12}).observe(route);
