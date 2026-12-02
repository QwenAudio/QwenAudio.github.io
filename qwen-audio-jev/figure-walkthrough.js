(() => {
  const {text:t}=window.JevUI;
  const heads=['Choice','Noul','Score'];
  // Coordinates use the viewBox of each report figure. Each branch terminates at
  // the selected head or objective, just as it does in the original drawing.
  function architecture(branch){
    const target=[153,450,747][branch];
    const readouts=[
      ['在允许的候选项中归一化，得到每个选项的概率。','Normalize across the supplied candidates to obtain their probabilities.'],
      ['用 sigmoid 把决策状态映射为命题成立的概率。','Apply a sigmoid to obtain the probability that the proposition is true.'],
      ['用有序等级的概率计算加权平均分。','Weight each ordered rating level by its probability to obtain the score.']
    ];
    return [
      {name:['输入','Inputs'],note:['问题定义任务，答案规范给出可选结果，录音提供声音证据。','The question defines the task, the answer specification defines valid outputs, and the recording supplies the evidence.'],box:[13,302,874,178],paths:['M160 304V294H312V285','M463 304V294H312V285','M754 304V285']},
      {name:['共享主干','Backbone'],note:['音频经编码与适配后，和问题、答案规范一起进入语言主干。','The backbone processes the encoded and adapted audio together with the question and answer specification.'],box:[13,240,875,47],paths:['M450 242V224']},
      {name:['决策标记','Decision token'],note:['读取决策标记处的隐藏状态，并送入当前任务指定的决策头。','Read the hidden state at the decision token and pass it to the head specified by the task.'],box:[243,192,414,35],paths:[`M450 194V175H${target}V163`]},
      {name:['输出','Readout'],note:readouts[branch],box:[13+297*branch,49,280,117],paths:[`M450 194V175H${target}V163`]}
    ];
  }
  function training(branch){
    const y=[156,304,452][branch];
    const losses=[
      ['Choice 用交叉熵学习在候选项之间分配概率。','Choice learns the candidate distribution with a cross-entropy objective.'],
      ['Noul 用二元交叉熵学习判断命题是否成立。','Noul uses binary cross-entropy to learn whether a proposition is true.'],
      ['Score 同时学习等级分布、等级间距离和平均分误差。','Score learns from the level distribution, distances between levels and mean-score error.']
    ];
    return [
      {name:['编码','Encode'],note:['录音经过编码器和适配器，主干结合问题得到决策状态。','The encoder and adaptor process the recording. The backbone uses the question to compute the decision state.'],box:[58,83,330,352],paths:['M307 41H350V129','M232 187V205','M232 263V281','M232 339V357']},
      {name:['任务分支','Select head'],note:[`本题选择 ${heads[branch]}，训练信号沿高亮分支传递。`,`This question selects ${heads[branch]}. Follow the highlighted branch to its training target.`],box:[486,y-66,482,128],paths:[`M369 386H453V${y}H489`]},
      {name:['监督目标','Objective'],note:losses[branch],box:[975,y-51,250,102],paths:[`M955 ${y}H978`,`M1222 ${y}C1262 ${y} 1272 304 1300 304`]},
      {name:['梯度回传','Backpropagate'],note:['从该任务的损失反向传播，更新决策头、主干、适配器和音频编码器。','Gradients from this objective update the decision head, backbone, adaptor and audio encoder.'],box:[1297,244,257,119],paths:['M1425 360V559H398V407H382','M232 357V339','M232 281V263','M232 205V187']}
    ];
  }
  function attach(figure,makeSteps,width,height,id){
    const link=figure.querySelector('.figure-link');
    link.insertAdjacentHTML('beforeend',`<svg class="fig-overlay" viewBox="0 0 ${width} ${height}" aria-hidden="true"><g class="flow-arrows"></g><rect class="focus-box" rx="6"/></svg>`);
    const panel=document.createElement('div');panel.className='fig-console';
    panel.innerHTML=`<div class="fig-controls"><div class="head-select" role="group">${heads.map((name,i)=>`<button type="button" data-head="${i}">${name}</button>`).join('')}</div><button class="walk-play" type="button"></button></div><div class="walk-steps" role="group">${Array.from({length:4},(_,i)=>`<button type="button" data-step="${i}"></button>`).join('')}</div><p class="walk-caption"></p>`;
    figure.append(panel);
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    let step=0,branch=0,playing=!media.matches,inView=false,timer;
    function render(){
      const steps=makeSteps(branch),current=steps[step];
      const outline=link.querySelector('.focus-box');
      ['x','y','width','height'].forEach((attr,i)=>outline.setAttribute(attr,current.box[i]));
      link.querySelector('.flow-arrows').innerHTML=current.paths.map(d=>`<path class="flow-track" d="${d}"/><path class="flow-signal" pathLength="1" d="${d}"/>`).join('');
      figure.classList.toggle('flow-running',playing&&inView&&!document.hidden);
      panel.querySelector('.walk-caption').textContent=t(...current.note);
      panel.querySelector('.walk-play').textContent=playing?t('Ⅱ 暂停','Ⅱ Pause'):t('▷ 播放','▷ Play');
      panel.querySelector('.head-select').setAttribute('aria-label',t('任务类型','Task type'));
      panel.querySelector('.walk-steps').setAttribute('aria-label',t('演示步骤','Walkthrough steps'));
      panel.querySelectorAll('[data-step]').forEach((b,i)=>{b.textContent=(i+1)+' · '+t(...steps[i].name);b.setAttribute('aria-pressed',String(step===i));});
      panel.querySelectorAll('[data-head]').forEach((b,i)=>b.setAttribute('aria-pressed',String(branch===i)));
    }
    function sync(){
      clearTimeout(timer);render();
      if(playing&&inView&&!document.hidden)timer=setTimeout(()=>{step=(step+1)%4;sync();},3600);
    }
    panel.onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.matches('.walk-play'))playing=!playing;
      else if(b.dataset.step!==undefined){step=Number(b.dataset.step);playing=false;}
      else {branch=Number(b.dataset.head);step=id==='training'?1:3;playing=false;}
      sync();
    };
    media.addEventListener('change',()=>{playing=!media.matches;sync();});
    new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;sync();},{threshold:.12}).observe(figure);
    document.addEventListener('visibilitychange',sync);document.addEventListener('jev-language',render);
    sync();
  }
  attach(document.querySelector('.architecture-wide'),architecture,900,486,'model');
  attach(document.querySelector('.training figure'),training,1600,580,'training');
})();
