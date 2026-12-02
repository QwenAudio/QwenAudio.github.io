(() => {
  const section = document.querySelector('#capabilities');
  const {text:t} = window.JevUI;
  const ns = 'http://www.w3.org/2000/svg';
  // Each link selects an existing, labeled recording in the listening lab.
  const directions = [
    {title:['环境与声源','Scenes & sound sources'], note:['声景、城市声与环境事件','Places, sources and events'], icon:'M3 19V11h4v8m2 0V5h5v14m3 0V9h4v10M2 20h20', cases:[['C02','声学场景','Acoustic scene'],['C04','环境声音','Sound events'],['C01','声源推理','Source reasoning']]},
    {title:['音乐与乐器','Music & instruments'], note:['辨认乐器，判断音乐线索','Instrument families and musical cues'], icon:'M8 17V6l12-3v12M8 9l12-3M8 17a3 2.5 0 1 1-3-2.5q3 0 3 2.5m12-2a3 2.5 0 1 1-3-2.5q3 0 3 2.5', cases:[['C13','乐器类别','Instrument family'],['N03','音乐问答','Music question']]},
    {title:['语言与内容','Language & content'], note:['识别语种、指令和意图','Languages, commands and intent'], icon:'M3 5h18v12H9l-5 4v-4H3zM7 9h10M7 13h6', cases:[['C05','语种识别','Language ID'],['C08','用户意图','Spoken intent'],['N05','语音与文本匹配','Speech–text match']]},
    {title:['说话人与声线','Speaker & voice'], note:['比较说话人，判断语音真伪','Speaker matching and voice authenticity'], icon:'M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 8q1-6 7-6t7 6m1-13q3 3 0 6m3-8q5 5 0 10', cases:[['N08','同一说话人','Speaker match'],['N04','合成语音','Synthetic speech']]},
    {title:['情绪与语气','Emotion & tone'], note:['听出情绪与讽刺语气','Emotion and sarcasm in speech'], icon:'M4 9q8-9 16 0v3q0 7-8 10-8-3-8-10zM7 10h2m6 0h2m-9 5q4 4 8 0', cases:[['C07','语音情绪','Speech emotion'],['N06','讽刺语气','Sarcasm']]},
    {title:['音质与发音','Quality & pronunciation'], note:['为听感、发音和韵律评分','Perceived quality, articulation and prosody'], icon:'M3 6h9m4 0h5M3 12h3m4 0h11M3 18h12m4 0h2M12 3v6M7 9v6m9 0v6', cases:[['S05','整体音质','Overall quality'],['S06','发音准确度','Pronunciation'],['S08','韵律','Prosody']]},
    {title:['对话与话轮','Conversation & turns'], note:['判断话轮结束和多人重叠','Turn completion and overlapping voices'], icon:'M2 4h14v9H8l-4 3v-3H2zM18 9h4v11h-3v2l-5-3h-4v-3', cases:[['N07','话轮结束','End of turn'],['N01','重叠说话','Speech overlap']]},
    {title:['流式感知','Streaming decisions'], note:['Jev-Tiny 随录音更新判断','Jev-Tiny updates as audio arrives'], icon:'M2 12h3l2-8 3 16 3-14 3 11 2-5h4', cases:[['T01','城市声音事件','Urban events'],['T02','语音活动','Voice activity'],['T03','滚动信噪比','Rolling SNR']]}
  ];
  const field=section.querySelector('.cap-field');
  const routes=field.querySelector('.cap-routes');
  const orbit=field.querySelector('.cap-orbits');
  const motion=section.querySelector('.cap-motion');
  const examples=section.querySelector('#cap-examples');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let current=0, running=!reduced.matches, visible=false, timer;
  function svg(tag, attrs) {
    const node=document.createElementNS(ns,tag);
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
    return node;
  }
  const globe=svg('g',{class:'cap-globe'});
  for(let i=0;i<56;i++){
    const angle=Math.PI*i/56;
    const points=[];
    for(let j=0;j<=160;j++){
      const a=2*Math.PI*j/160;
      const radius=110+10*Math.sin(3*a+2*angle)+6*Math.cos(2*a-angle);
      const x=radius*Math.cos(a)*Math.cos(angle)-radius*.42*Math.sin(a)*Math.sin(angle);
      const y=radius*Math.cos(a)*Math.sin(angle)+radius*.42*Math.sin(a)*Math.cos(angle);
      points.push(x.toFixed(2)+','+y.toFixed(2));
    }
    globe.append(svg('polygon',{points:points.join(' '),stroke:'hsl('+(246-i*.8)+' 77% 74%)'}));
  }
  orbit.append(globe);
  const buttons=directions.map((d,i)=>{
    const right=i>=4, row=i%4, y=50+row*100;
    const path=(right?'M575 200 C':'M425 200 C')+(right?'617 200 614 ':'383 200 386 ')+y+' '+(right?727:273)+' '+y;
    const wire=svg('g',{});wire.append(svg('path',{d:path}),svg('path',{d:path,class:'cap-pulse',pathLength:1}));routes.append(wire);
    const b=document.createElement('button');b.type='button';b.setAttribute('aria-controls','cap-examples');
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d.icon+'"/></svg><span><strong></strong><small></small></span>';
    b.onclick=()=>{current=i;running=false;render();schedule();};
    section.querySelector(right?'#cap-right':'#cap-left').append(b);
    return b;
  });
  function render(){
    directions.forEach((d,i)=>{
      buttons[i].querySelector('strong').textContent=t(...d.title);
      buttons[i].querySelector('small').textContent=t(...d.note);
      buttons[i].setAttribute('aria-pressed',String(i===current));
      routes.children[i].classList.toggle('selected',i===current);
    });
    const d=directions[current], id=d.cases[0][0];
    const record=window.JEV_CASES.find(c=>c.id===id);
    section.querySelector('#cap-direction').textContent=t(...d.title);
    section.querySelector('#cap-question').textContent=t(...(record.displayQuestion ?? displayQuestions[id]));
    examples.replaceChildren(...d.cases.map(([key,zh,en])=>{
      const link=document.createElement('a');link.href='#library';link.textContent='▷ '+t(zh,en);
      link.setAttribute('aria-label',t('试听','Listen to')+' · '+t(zh,en));
      link.onclick=()=>{running=false;selectCase(key);renderMotion();schedule();};return link;
    }));
    renderMotion();
  }
  function renderMotion(){
    motion.textContent=running?t('Ⅱ 暂停轮播','Ⅱ Pause tour'):t('▷ 自动轮播','▷ Auto tour');
    section.classList.toggle('cap-moving',running&&visible&&!document.hidden&&!reduced.matches);
  }
  function schedule(){
    clearTimeout(timer);renderMotion();
    if(running&&visible&&!document.hidden)timer=setTimeout(()=>{current=(current+1)%directions.length;render();schedule();},5600);
  }
  examples.addEventListener('focusin',()=>{running=false;schedule();});
  motion.onclick=()=>{running=!running;schedule();};
  reduced.addEventListener('change',()=>{running=!reduced.matches;schedule();});
  document.addEventListener('visibilitychange',schedule);
  document.addEventListener('jev-language',render);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule();},{threshold:.15}).observe(section);
  render();
})();
