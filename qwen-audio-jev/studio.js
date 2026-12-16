'use strict';

function openRequestExamples() {
  if (location.hash === '#full-clip-demos' || location.hash === '#streaming') {
    location.replace('request-examples.html?lang=' + window.JevUI.text('zh', 'en') + location.hash);
  }
}
openRequestExamples();
window.addEventListener('hashchange', openRequestExamples);

const {text: tr, escape: esc} = window.JevUI;
const $ = id => document.getElementById(id);
const cases = window.JEV_CASES;
const groups = [
  {key:'C',label:'Choice', zh:'识别与选择', en:'Identify a sound', id:'C01', question:['是什么在发出这个声音？','What is making this sound?']},
  {key:'N',label:'Noul', zh:'验证一个判断', en:'Test a proposition', id:'N07', question:['两段录音里是同一个人在说话吗？','Is it the same speaker in both recordings?']},
  {key:'S',label:'Score', zh:'衡量声音质量', en:'Rate audio quality', id:'S05', question:['这段语音的整体音质如何？','How good is the speech quality?']},
  {key:'T',label:'Streaming', zh:'追踪声音变化', en:'Track changes', id:'T01', question:['此刻有人在说话吗？','Is anyone speaking now?']}
];
const pct = n => (100*n).toFixed(2)+'%';
const yesNo = v => v ? tr('是','Yes') : tr('否','No');
const nameOf = c => tr(c.title,c.en);
const byId = id => cases.find(c => c.id===id);
const choices = p => Object.entries(p).sort((a,b)=>b[1]-a[1]);
const sumLevel = p => p.reduce((sum,v,i)=>sum+i*v,0);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const initialCase=new URLSearchParams(location.search).get('case');
let active=byId(initialCase)?.id ?? 'C01', scene=Math.max(0,groups.findIndex(g=>g.id===initialCase)), running=!reduced.matches, elapsed=0, visible=true, lastTick=-2;
const totalScene=8600;

const heroAudio=$('hero-audio');
let track=0, listening=false, playbackRequest=0;
let picked=null;
let needsSoundGesture=false;
let advanceTimer=0;
const enableSound=$('enable-sound');
async function playTrack(){
  const request=++playbackRequest;
  try{
    await heroAudio.play();
  }catch(error){
    if(request!==playbackRequest||error.name!=='NotAllowedError')return;
    needsSoundGesture=true;
    enableSound.hidden=false;
    if(!heroAudio.muted){
      heroAudio.muted=true;
      try{await heroAudio.play();return;}catch{}
    }
    if(request===playbackRequest)listening=false;
  }
}
enableSound.onclick=()=>{
  needsSoundGesture=false;heroAudio.muted=false;
  playTrack();
};
heroAudio.addEventListener('playing',()=>{enableSound.hidden=!heroAudio.muted;});
heroAudio.addEventListener('volumechange',()=>{enableSound.hidden=!heroAudio.muted;});
const seek=$('wave-position');
const timeLabel=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
function syncTransport(){
  const duration=byId(groups[scene].id).audio[track].duration;
  const time=Math.min(duration,heroAudio.currentTime||0);
  seek.max=duration;
  seek.value=time;
  const stamp=duration<2?s=>s.toFixed(2)+' s':timeLabel;
  const clock=stamp(time)+' / '+stamp(duration);
  $('wave-clock').textContent=clock;
  seek.setAttribute('aria-valuetext',clock);
  seek.setAttribute('aria-label',tr('录音进度','Recording position'));
  const playing=!heroAudio.paused;
  const playButton=$('wave-play');
  playButton.dataset.playing=String(playing);
  playButton.title=playing?tr('暂停录音','Pause recording'):tr('播放录音','Play recording');
  playButton.setAttribute('aria-label',playButton.title);
  $('wave-fill').setAttribute('width',360*time/duration);
  $('wave-mute').hidden=heroAudio.muted;
  $('wave-mute').title=tr('静音','Mute');
  $('wave-mute').setAttribute('aria-label',$('wave-mute').title);
}
$('wave-play').onclick=()=>{
  if(needsSoundGesture){needsSoundGesture=false;heroAudio.muted=false;playTrack();return;}
  if(heroAudio.paused)playTrack();
  else heroAudio.pause();
};
$('wave-mute').onclick=()=>{heroAudio.muted=true;};
seek.oninput=()=>{heroAudio.currentTime=Number(seek.value);syncTransport();};
for(const event of ['timeupdate','durationchange','play','pause','volumechange','seeked','ended']){
  heroAudio.addEventListener(event,syncTransport);
}
function setTrack(index, play=false){
  ++playbackRequest;
  track=index;
  const clip=byId(groups[scene].id).audio[index];
  const bars=72;
  const shape=Array.from({length:bars},(_,i)=>{
    const start=Math.floor(i*clip.peaks.length/bars);
    const end=Math.floor((i+1)*clip.peaks.length/bars);
    const height=2+24*Math.max(...clip.peaks.slice(start,end));
    return `M${5*i+2.5} ${14-height/2}v${height}`;
  });
  $('wave-shape').setAttribute('d',shape.join(' '));
  heroAudio.src='audio/'+clip.file;
  syncTransport();
  if(play)playTrack();
}
function showScene(index, play=false){
  clearTimeout(advanceTimer);scene=index;picked=null;
  elapsed=running?0:1800;
  listening=play;
  setTrack(0,play);
  renderStage();
  draw(phase);
}
function streamFrame(){
  const ms=listening?heroAudio.currentTime*1000:elapsed;
  return Math.min(byId('T01').p.length-1,Math.floor(ms/160+1e-7)-1);
}
function renderTrackLabel(){
  const c=byId(groups[scene].id);
  const names=[tr('参考录音','Reference'),tr('对比录音','Comparison')];
  heroAudio.setAttribute('aria-label',c.audio.length===2?names[track]:tr('本幕原始录音','Scene recording'));
  $('track-label').innerHTML=c.audio.length===2?names.map((name,i)=>`<button data-track="${i}" aria-pressed="${i===track}">${i+1} · ${name}</button>`).join(''):`<span>${tr('原始录音','Source recording')}</span>`;
}
$('track-label').onclick=e=>{
  const b=e.target.closest('[data-track]');
  if(!b)return;
  listening=true;
  setTrack(+b.dataset.track,true);renderTrackLabel();
};
heroAudio.addEventListener('play',()=>{listening=true;});
heroAudio.addEventListener('seeking',()=>{listening=true;});
for(const event of ['timeupdate','seeked','pause']){
  heroAudio.addEventListener(event,()=>{if(listening){updateHeroValue();draw(phase);}});
}
heroAudio.addEventListener('ended',()=>{
  const clips=byId(groups[scene].id).audio;
  if(track+1<clips.length){
    setTrack(track+1,true);renderTrackLabel();
  }else if(running&&visible&&!document.hidden){
    // Give a short recording enough time on screen to read the question and respond.
    const linger=Math.max(0,5500-heroAudio.duration*1000);
    advanceTimer=setTimeout(()=>{if(running&&visible&&!document.hidden&&heroAudio.ended)showScene((scene+1)%groups.length,true);},linger);
  }
});
function renderStage(){
  const g=groups[scene],c=byId(g.id);
  $('rail').innerHTML=groups.map((v,i)=>`<button data-scene="${i}" aria-pressed="${i===scene}"><strong>${v.label}</strong><em>${cases.filter(c=>c.id.startsWith(v.key)).length}</em><small>${tr(v.zh,v.en)}</small></button>`).join('');
  $('motion').textContent=running?tr('Ⅱ 暂停轮播','Ⅱ Pause tour'):tr('▷ 自动轮播','▷ Auto tour');
  $('motion').setAttribute('aria-pressed',String(running));
  $('scene-question').textContent=tr(...g.question);
  renderHeroAnswers(c);
  renderTrackLabel();
  syncTransport();
  updateHeroValue();
}
const soundIcons=[
  '<path d="M5 9 3 4l6 3q3-2 6 0l6-3-2 5v5a7 7 0 0 1-14 0z"/><circle cx="8.5" cy="12" r="2"/><circle cx="15.5" cy="12" r="2"/><path d="m11 16 1 2 1-2"/>',
  '<rect x="3" y="7" width="18" height="14" rx="4"/><path d="M12 7V3M8 16h8"/><circle cx="8" cy="12" r="1"/><circle cx="16" cy="12" r="1"/>',
  '<path d="M3 16q4 1 6-6l4-3 1-4 3 3 3-2v5l3 2-4 2q-2 7-10 6L3 21l2-4zM11 19l-1 3m5-5v4"/>',
  '<path d="M3 20q4-2 6-10 1-8 8-6 5 2 4 7l-4-2q0 8-9 9l-5 4zM7 16l6-5"/><circle cx="16.5" cy="6.5" r=".6"/>'
];
function renderHeroAnswers(c){
  const {caption,letter}=window.JevListening;
  const speakers=[tr('同一位说话人','Same speaker'),tr('不同说话人','Different speakers')];
  const rating=[tr('很差','Bad'),tr('较差','Poor'),tr('一般','Fair'),tr('良好','Good'),tr('优秀','Excellent')];
  const labels=[scene===0?Object.keys(c.p).map(caption):[],speakers,rating,[tr('有人说话','Speech'),tr('无人说话','No speech')]][scene];
  const keys=scene===0?Object.keys(c.p):[];
  const best=scene===0?keys.indexOf(c.result):scene===1?(c.result?0:1):scene===2?c.p.indexOf(Math.max(...c.p)):null;
  const compare=picked!==null;
  const probs=scene===0?Object.values(c.p):scene===1?[c.p,1-c.p]:c.p;
  const buttons=labels.map((label,i)=>{
    const mark=scene===2?String(i+1):letter(i);
    return `<button type="button" data-answer="${i}" aria-pressed="${picked===i}" class="${compare&&best===i?'model-choice':''}"><b>${mark}</b>${scene===0?`<svg class="option-icon" viewBox="0 0 24 24" aria-hidden="true">${soundIcons[i]}</svg>`:''}<span>${esc(label)}</span>${compare&&scene!==3?`<small>${pct(probs[i])}</small>`:''}</button>`;
  });
  $('hero-answers').innerHTML=`<div class="audition-answers" data-count="${labels.length}">${buttons.join('')}</div>`;
  const frame=scene===3?streamFrame():-1;
  const heading=scene===0?labels[best]:scene===1?(c.result?'True':'False')+' · '+speakers[best]:scene===2?c.mos[0].toFixed(3)+' / 5':'';
  const sub=scene===0?pct(probs[best]):scene===1?tr('模型概率 ','Model probability ')+pct(probs[best]):scene===2?tr('模型评分 · 1–5 分','Model rating · 1–5'):'';
  $('scene-output').innerHTML=`<strong id="hero-value">${esc(heading)}</strong><div class="signal-meta"><span id="hero-detail">${esc(sub)}</span><a href="${esc(caseLink(c.id))}" data-open="${c.id}">${tr('查看样例','View case')} ↗</a></div><span class="your-pick" role="status">${picked===null?'':esc(tr('你的选择','Your choice')+' · '+labels[picked])}</span>`;
  if(scene===3)updateHeroValue(frame);
}
function pinHero(){
  running=false;
  $('motion').textContent=tr('▷ 自动轮播','▷ Auto tour');
  $('motion').setAttribute('aria-pressed','false');
}
$('hero-answers').onclick=e=>{
  const b=e.target.closest('[data-answer]');if(!b)return;
  pinHero();
  if(scene===3){
    if(!listening&&heroAudio.readyState)heroAudio.currentTime=Math.min(elapsed/1000,heroAudio.duration);
    listening=true;heroAudio.pause();
  }
  picked=Number(b.dataset.answer);
  renderHeroAnswers(byId(groups[scene].id));
  $('hero-answers').querySelector('[aria-pressed=true]').focus({preventScroll:true});
};
function updateHeroValue(idx=streamFrame()){
  if(scene!==3)return;
  const value=$('hero-value'),detail=$('hero-detail');
  if(!value)return;
  const c=byId('T01'),probability=c.p[idx];
  value.textContent=idx<0?tr('等待首帧','Awaiting audio'):probability>=c.threshold?tr('True · 有人说话','True · Speech'):tr('False · 无人说话','False · No speech');
  detail.textContent=idx<0?'':((idx+1)*.16).toFixed(2)+' s · P(speech) '+pct(probability);
}
$('motion').onclick=()=>{running=!running;if(!running){++playbackRequest;heroAudio.pause();}else if(heroAudio.ended)showScene((scene+1)%groups.length,true);else playTrack();renderStage();};
$('rail').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(needsSoundGesture){needsSoundGesture=false;heroAudio.muted=false;}
  showScene(+b.dataset.scene,true);
};
$('scene-output').onclick=e=>{const a=e.target.closest('a');if(a)selectCase(a.dataset.open,e);};
const canvas=$('sculpt'), ctx=canvas.getContext('2d');
let width=0,height=0,phase=0,previous=0;
// Each decision type has its own view of the archived recording and output.
function drawDecision(c){
  const left=width*.08, span=width*.84, mid=height*.52;
  ctx.save();ctx.font='12px ui-monospace, monospace';
  ctx.lineWidth=2;
  if(scene===1){
    c.audio.forEach((clip,index)=>{
      const center=height*(index===0?.34:.74);
      const activeTrack=index===track;
      const progress=activeTrack?Math.min(1,heroAudio.currentTime/clip.duration):0;
      const color=index===0?'#bbacff':'#92e4d2';
      ctx.fillStyle=color;
      ctx.fillText(index===0?tr('参考录音','Reference'):tr('对比录音','Comparison'),left,center-height*.15);
      for(let i=0;i<clip.peaks.length;i++){
        const fraction=i/clip.peaks.length;
        const h=1.1+clip.peaks[i]*height*.105;
        ctx.globalAlpha=activeTrack?(fraction<progress?.98:.64):.36;
        ctx.fillRect(left+fraction*span,center-h,Math.max(1,span/clip.peaks.length*.71),2*h);
      }
      ctx.globalAlpha=1;
    });
  }else if(scene===2){
    const step=span/c.p.length, radius=Math.min(step*.38,height*.19);
    const best=c.p.indexOf(Math.max(...c.p));
    ctx.textAlign='center';
    ctx.fillStyle='#d9cfe9';ctx.fillText(tr('音质等级概率 · MOS 1–5','Quality distribution · MOS 1–5'),width/2,mid-radius-33);
    c.p.forEach((v,i)=>{
      const x=left+(i+.5)*step,start=Math.PI*.72,sweep=Math.PI*1.56;
      ctx.lineCap='round';ctx.lineWidth=Math.max(2,radius*.10);
      ctx.beginPath();ctx.strokeStyle='#bca9f52d';ctx.arc(x,mid,radius,start,start+sweep);ctx.stroke();
      ctx.beginPath();ctx.strokeStyle=i===best?'#a4ebdb':'#bba8ec';ctx.arc(x,mid,radius,start,start+sweep*v);ctx.stroke();
      ctx.fillStyle=i===best?'#b7f0e3':'#d6cae8';
      ctx.font='600 '+Math.round(radius*.74)+'px system-ui';ctx.fillText(String(i+1),x,mid+radius*.23);
      ctx.font='12px ui-monospace, monospace';ctx.fillText(pct(v),x,mid+radius+18);
    });
  }else{
    const i=streamFrame(), slots=listening?c.p.length:54;
    const base=height*.76,amp=height*.46;
    ctx.fillStyle='#d9cfe9';ctx.fillText('P(speech)',left,height*.18);
    ctx.setLineDash([4,5]);ctx.strokeStyle='#847098';ctx.beginPath();
    ctx.moveTo(left,base-.2*amp);ctx.lineTo(left+span,base-.2*amp);ctx.stroke();ctx.setLineDash([]);
    ctx.beginPath();ctx.strokeStyle='#9ee5d3';ctx.lineWidth=3;
    for(let n=0;n<=i;n++){
      const x=left+n*span/slots,y=base-c.p[n]*amp;
      if(n===0)ctx.moveTo(x,y);else{ctx.lineTo(x,base-c.p[n-1]*amp);ctx.lineTo(x,y);}
    }
    ctx.stroke();if(i<0){ctx.restore();return;}const x=left+i*span/slots,y=base-c.p[i]*amp;
    ctx.fillStyle='#bdf6e4';ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#d9cfe9';ctx.fillText(((i+1)*.16).toFixed(2)+' s',left,base+23);
  }
  ctx.restore();
}
function draw(t){
  if(!width||!height)return;
  ctx.clearRect(0,0,width,height);
  const scale=Math.min(width*.46,height*.50);
  const c=byId(groups[scene].id), peaks=c.audio[0].peaks;
  if(scene>0){drawDecision(c);return;}
  const colors=[[269,189],[176,243],[291,204],[203,265]][scene];
  ctx.save();ctx.translate(width*.5,height*.50);
  // Tilted loops use the recording's peak envelope to texture the acoustic sculpture.
  for(let band=0;band<66;band++){
    const u=band/65,phi=u*Math.PI*2;
    const hue=colors[0]+(colors[1]-colors[0])*u;
    ctx.beginPath();
    for(let i=0;i<=180;i++){
      const a=i/180*Math.PI*2;
      const wave=peaks[i%180]*.053;
      const ripple=.047*Math.sin(a*(3+scene)+t+phi)+.06*Math.cos(2*a-t*.41);
      const ring=.68+(.18+wave)*Math.cos(phi)+ripple;
      const x=ring*Math.cos(a),z=ring*Math.sin(a),y=.28*Math.sin(phi)+.135*Math.sin(3*a+t*.6);
      const px=x*.95+z*.13,py=y*.92-z*.61;
      const spin=-.31+.08*Math.sin(t*.31);
      const sx=(px*Math.cos(spin)-py*Math.sin(spin))*scale*1.08;
      const sy=(px*Math.sin(spin)+py*Math.cos(spin))*scale*1.08;
      if(i===0)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);
    }
    ctx.strokeStyle=`hsla(${hue},95%,${64+14*Math.cos(phi)}%,${.27+.39*(1+Math.sin(phi))/2})`;
    ctx.lineWidth=1.02;ctx.stroke();
  }
  ctx.restore();
}
new ResizeObserver(entries=>{
  const r=entries[0].contentRect,dpr=Math.min(devicePixelRatio||1,2);
  width=r.width;height=r.height;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);draw(phase);
}).observe(canvas);
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;}).observe($('overview'));
function animate(now){
  if(now-previous>=32){
    const dt=Math.min(80,now-previous);previous=now;
    if(visible&&!document.hidden&&(listening?!heroAudio.paused:running)){
      if(!listening)elapsed+=dt;
      phase=listening?heroAudio.currentTime*.65:phase+dt*.00065;
      if(!listening&&elapsed>=totalScene)showScene((scene+1)%groups.length,true);
      draw(phase);updateHeroValue();
    }
  }
  requestAnimationFrame(animate);
}
reduced.addEventListener('change',()=>{running=!reduced.matches;renderStage();});

function caseLink(id){
  // The downloadable page can change its fragment but not its file URL query.
  if(location.protocol==='file:')return '#library';
  const url=new URL(location.href);
  url.searchParams.set('case',id);
  url.searchParams.set('lang',tr('zh','en'));
  url.hash='library';
  return url.href;
}
function selectCase(id,event){
  if(!byId(id))return;
  if(event&&(event.button||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey))return;
  if(location.protocol!=='file:'){
    event?.preventDefault();
    const href=caseLink(id);
    if(href!==location.href)history.pushState(null,'',href);
  }
  active=id;renderList();renderReader();
  if(event)$('library').scrollIntoView();
}
window.addEventListener('popstate',()=>{
  if(location.protocol==='file:')return;
  const id=byId(new URLSearchParams(location.search).get('case'))?.id ?? 'C01';
  if(id!==active){active=id;renderList();renderReader();}
});
function renderList(){
  const group=active[0],list=cases.filter(c=>c.id[0]===group);
  const guides={
    C:['从给定的候选项中选出一个答案。选项按题目顺序排列，紫色标出模型的选择。','The model selects one of the supplied answers. Options follow the question order. The highlighted card shows the model’s choice.'],
    N:['给定一个命题，模型返回它成立的概率。说话人验证需要依次听两段录音，再判断是否为同一人。','The model estimates the probability that a statement is true. Speaker verification uses a reference and a comparison recording.'],
    S:['评分保留各档位的概率。模型分数与人工评分在相同尺度上对照。','The model returns a rating distribution and a predicted score. Compare the estimate with a human rating on the same scale.'],
    T:['播放录音或拖动进度条。游标对应已听到的位置，可以对照该帧的输出、概率与参考标签。','Play or seek through a recording. The cursor marks how much audio the model has heard. Inspect its output, probabilities and reference at that frame.']
  };
  $('guide').textContent=tr(...guides[group]);
  $('filters').innerHTML=groups.map(g=>`<button aria-pressed="${g.key===group}" data-group="${g.key}">${g.label} · ${cases.filter(c=>c.id[0]===g.key).length}</button>`).join('');
  $('case-list').innerHTML=list.map(c=>`<button data-id="${c.id}" aria-pressed="${c.id===active}"><small>${c.id}</small>${esc(nameOf(c))}</button>`).join('');
  $('case-select').innerHTML=list.map(c=>`<option value="${c.id}" ${c.id===active?'selected':''}>${c.id} · ${esc(nameOf(c))}</option>`).join('');
}
$('filters').onclick=e=>{const b=e.target.closest('[data-group]');if(b)selectCase(b.dataset.group+'01');};
$('case-list').onclick=e=>{const b=e.target.closest('[data-id]');if(b){selectCase(b.dataset.id);$('case-list').querySelector('[aria-pressed=true]').focus({preventScroll:true});}};
$('case-select').onchange=e=>selectCase(e.target.value);
function bars(rows){
  return '<div class="bars">'+rows.map(([key,val])=>`<div class="bar"><span>${esc(key)}</span><i><b style="width:${100*val}%"></b></i><code>${pct(val)}</code></div>`).join('')+'</div>';
}
function streamValue(c,p,i){
  if(c.kind==='choice')return choices(p)[0][0];
  if(c.kind==='noul')return yesNo(p>=c.threshold)+' · '+pct(p);
  if(!c.levels)return 'E = '+sumLevel(p).toFixed(2);
  return tr('档位 ','Level ')+c.levels[i]+' · E = '+sumLevel(p).toFixed(2);
}
function traceValue(c,p){
  if(c.kind==='noul')return p;
  if(c.kind==='score')return sumLevel(p)/(p.length-1);
  return Math.max(...Object.values(p));
}
function updateStream(c, audio){
  const i=Math.min(c.p.length-1,Math.floor(audio.currentTime/.16+1e-7)-1);
  if(lastTick===i)return;lastTick=i;
  const cursor=$('cursor'),x=Math.max(0,(i+1)/c.p.length)*1000;
  cursor.setAttribute('x1',x);cursor.setAttribute('x2',x);
  $('now').textContent=i<0?tr('等待首帧','Awaiting first frame'):`${((i+1)*.16).toFixed(2)} s · ${streamValue(c,c.p[i],i)}`;
  $('gold').textContent=i<0?'—':c.gold.decision_mask[i]?String(c.gold.decision_labels[i]):tr('该帧不计分','Frame excluded');
  const frame=$('frame-data');
  if(i<0){frame.textContent='—';return;}
  const {options,caption}=window.JevListening;
  const p=c.p[i];
  if(c.kind==='choice')frame.innerHTML=options(Object.keys(c.criteria ?? p).map(k=>[k,caption(k),p[k]]),choices(p)[0][0]);
  else if(c.kind==='noul')frame.innerHTML=options([[true,yesNo(true),p],[false,yesNo(false),1-p]],p>=c.threshold);
  else frame.innerHTML=options(p.map((v,n)=>[n,tr('档位 ','Level ')+n,v]));
}
const displayQuestions = {
  C01:['是什么在发出这个声音？','What is making this sound?'],
  C02:['这段声音最可能录自哪里？','Where was this sound recorded?'],
  C03:['录音中的说话人属于哪个性别类别？','Which gender category fits the speaker?'],
  C04:['你听到了哪种环境声？','Which environmental sound can you hear?'],
  C05:['说话人用的是哪种语言？','Which language is being spoken?'],
  C06:['录音中的说话人属于哪个性别类别？','Which gender category fits the speaker?'],
  C07:['说话人的语气流露出什么情绪？','What emotion can you hear in the speaker’s voice?'],
  C08:['说话人想办理哪项银行业务？','Which banking service does the speaker need?'],
  C09:['录音里的说话声来自谁？','Who or what is speaking in the recording?'],
  C10:['说话人最可能是哪种口音？','Which accent best matches the speaker’s voice?'],
  C11:['你听到了人体发出的哪种非语言声音？','Which non-speech human sound can you hear?'],
  C12:['录音中的乐器属于哪一类？','Which instrument family is playing?'],
  C13:['说话人属于哪个年龄段？','Which age group does the speaker belong to?'],
  C14:['录音中说了哪个指令词？','Which command word was spoken?'],
  C15:['这是城市里的哪种声音？','Which urban sound can you hear?'],
  C16:['说话人使用的是哪一类方言？','Which Chinese dialect family is being spoken?'],
  N01:['录音中有至少 0.2 秒的多人同时说话吗？','Do two or more people speak at once for at least 0.2 seconds?'],
  N02:['录音中有至少 0.2 秒的人声说话吗？','Does the clip contain at least 0.2 seconds of spoken words?'],
  N03:['录音里的人正在听音乐吗？','Are the people in the recording listening to music?'],
  N04:['这段语音经过人工合成或处理吗？','Has this speech been synthesized or manipulated?'],
  N05:['说话人的语气带有讽刺意味吗？','Is the speaker being sarcastic?'],
  N06:['录音结束时，说话人说完这一轮了吗？','Has the speaker finished their turn by the end of the clip?'],
  N07:['两段录音来自同一位说话人吗？','Do both recordings feature the same speaker?'],
  N08:['说话人使用的是方言吗？','Is the speaker using a Chinese dialect?'],
  S01:['音色失真对这段语音的听感影响有多大？','How does coloration affect the quality of this speech?'],
  S02:['语音中的断续有多影响听感？','How much do interruptions affect speech quality?'],
  S03:['这段语音的响度听起来合适吗？','How appropriate is the loudness of this recording?'],
  S04:['噪声对这段语音的音质影响有多大？','How much does noise affect the speech quality?'],
  S05:['这段语音的整体音质如何？','How would you rate the overall speech quality?'],
  S06:['这句英语读得有多准确？','How accurately is this English sentence pronounced?'],
  S07:['这句英语读得有多流畅？','How fluently is this English sentence spoken?'],
  S08:['这句英语的重音、节奏和语调有多自然？','How natural are the stress, rhythm and intonation?'],
  S09:['这段普通话里，十个字能听清几个？','How many of the ten Mandarin characters are intelligible?'],
  S10:['你会给这段语音的整体音质打几分？','How would you rate the overall quality of this recording?'],
  T01:['此刻有人在说话吗？','Is speech active at this decision time?'],
  T02:['刚过去的 1.28 秒内，信噪比处于哪个等级？','Estimate the SNR level over the preceding 1.28-second window.'],
  T03:['过去 1.28 秒的语音信噪比属于哪一档？','Which SNR level fits the past 1.28 seconds of speech?'],
  T04:['此刻能听到哪些家庭环境声音？','Which domestic sound events are active now?'],
  T05:['对方已经说完，现在可以接话了吗？','Has the speaker finished, so the system can reply now?'],
  T06:['此刻对话中发生了哪种事件？','Which dialogue event is happening now?'],
  T07:['此刻有两人或更多人同时说话吗？','Are two or more people speaking at the same time?']
};
function questionHeading(c){
  const reference=c.question.match(/(?:Reference text: |Text: )(.+?)(?: Return the equivalent|$)/);
  const refText=reference?`<blockquote lang="en">${esc(reference[1])}</blockquote>`:'';
  const source=c.title.match(/（(.+)）$/)?.[1];
  const context=document.documentElement.lang==='en'&&source&&!/[\u3400-\u9fff]/.test(source)?c.en+' · '+source:nameOf(c);
  return `<div class="question-heading"><div><div class="question-context"><span>${c.id}</span>${esc(context)}</div><h3>${esc(tr(...(c.displayQuestion ?? displayQuestions[c.id])))}</h3>${refText}</div>${window.JevListening.scene(c)}</div>`;
}
function renderReader(){
  const c=byId(active),stream=c.id[0]==='T',out=tr('模型输出','Model output'),ref=tr('参考标签','Reference label');
  const tracks=c.audio.map((track,i)=>window.JevSamplePlayer.markup(track,i,c.audio.length>1)).join('');
  let result;
  if(stream){
    const d=c.p.map((p,i)=>`${i?'L':'M'}${((i+1)/c.p.length*1000).toFixed(2)} ${(60-56*traceValue(c,p)).toFixed(2)}`).join(' ');
    const scale=c.kind==='choice'?tr('最高候选概率','Top candidate probability'):c.kind==='score'?tr('期望档位 · 0–9','Expected level · 0–9'):'P(true) · '+tr('展示阈值 ','display threshold ')+c.threshold.toFixed(2);
    result=`<header><h4>${tr('每 160 ms 的决策','Decisions every 160 ms')}</h4><strong id="now"></strong></header><div class="trace"><svg viewBox="0 0 1000 64" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/><line id="cursor" y1="0" y2="64"/></svg></div><small>${scale}</small><p class="ref">${ref} · <b id="gold"></b></p><details><summary>${tr('当前帧概率','Current frame probabilities')}</summary><div id="frame-data"></div></details>`;
  }else{
    const {caption,letter,options}=window.JevListening;
    let answer, reference, cards;
    if(c.kind==='choice'){
      const keys=Object.keys(c.criteria ?? c.p);
      const show=k=>keys.includes(k)?letter(keys.indexOf(k))+' · '+caption(k):tr('隐藏标签','Hidden label');
      answer=show(c.result);reference=show(c.gold.gold_choice);
      cards=options(keys.map(k=>[k,caption(k),c.p[k]]),c.result);
    }else if(c.kind==='noul'){
      answer=yesNo(c.result);reference=yesNo(c.gold.gold_yes);
      cards=options([[true,yesNo(true),c.p],[false,yesNo(false),1-c.p]],c.result);
    }else{
      answer=c.mos?c.mos[0].toFixed(3):c.result.toFixed(4);
      reference=c.mos?c.mos[1].toFixed(3):c.gold.gold_score_normalized.toFixed(4);
      cards=options(c.p.map((value,i)=>[i,tr('评分档 ','Rating level ')+(i+1),value]));
    }
    const label=c.mos?tr('预测评分 · 1–5 分','Predicted rating · 1–5'):c.kind==='score'?tr('归一化预测 · 0–1','Normalized prediction · 0–1'):out;
    result=`<header><h4>${label}</h4><strong>${esc(answer)}</strong></header>${cards}<div class="ref">${ref}${c.mos?' (1–5)':c.kind==='score'?tr('（归一化）',' (normalized)'):''} · <b>${esc(reference)}</b></div>`;
  }
  $('reader').querySelectorAll('audio').forEach(a=>a.pause());
  const modelLabel=stream?'Qwen-Audio-3.1-Jev-Tiny':'Qwen-Audio-3.1-Jev';
  $('reader').innerHTML=`${questionHeading(c)}<p class="case-model">${modelLabel}</p>${tracks}<section class="results">${result}</section>`;
  $('reader').querySelectorAll('.sample-player').forEach(window.JevSamplePlayer.bind);
  if(stream){
    lastTick=-2;const audio=$('clip0');const update=()=>updateStream(c,audio);
    for(const event of ['timeupdate','seeked','ended'])audio.addEventListener(event,update);
    audio.addEventListener('play',()=>{function step(){if(!audio.isConnected||audio.paused)return;update();requestAnimationFrame(step);}step();});update();
  }
}
document.addEventListener('play',e=>{if(e.target.tagName==='AUDIO')document.querySelectorAll('audio').forEach(a=>{if(a!==e.target)a.pause();});},true);
document.querySelectorAll('[data-benchmark]').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('[data-benchmark]').forEach(other=>{
    const selected=other===b;other.setAttribute('aria-pressed',String(selected));$('bench-'+other.dataset.benchmark).hidden=!selected;
  });
});
function render(){renderStage();renderList();renderReader();}
document.addEventListener('jev-language',render);
setTrack(0);render();if((!location.hash||['#overview','#top'].includes(location.hash))&&!document.hidden)playTrack();requestAnimationFrame(animate);
