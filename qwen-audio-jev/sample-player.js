(() => {
  const {text:t,escape}=window.JevUI;
  const icons={
    play:'<path d="m8 4 12 8-12 8z" fill="currentColor"/>',
    pause:'<path d="M7 5v14m9-14v14" stroke="currentColor" stroke-width="4"/>',
    volume:'<path d="M3 10h4l5-4v12l-5-4H3zm13-2q4 4 0 8m3-11q7 7 0 14"/>',
    muted:'<path d="M3 10h4l5-4v12l-5-4H3zm13 0 5 5m0-5-5 5"/>'
  };
  const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
  const clock=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
  function markup(track,index,paired) {
    const label=paired?(index?t('待比较音频','Comparison recording'):t('参考音频','Reference recording')):t('原始录音','Source recording');
    const bars=88, shape=Array.from({length:bars},(_,i)=>{
      const h=2+26*Math.max(...track.peaks.slice(Math.floor(i*track.peaks.length/bars),Math.floor((i+1)*track.peaks.length/bars)));
      return `M${i*4+2} ${16-h/2}v${h}`;
    }).join(' ');
    return `<div class="sample-player"><div class="sample-label">${label}<span>${track.duration.toFixed(2)} s</span></div>
      <div class="sample-controls"><button type="button" class="sample-play"></button>
      <div class="sample-wave"><svg viewBox="0 0 352 32" preserveAspectRatio="none" aria-hidden="true"><defs><clipPath id="played-${index}"><rect class="heard" width="0" height="32"/></clipPath></defs>
      <path d="${shape}"/><path class="heard-wave" d="${shape}" clip-path="url(#played-${index})"/></svg>
      <input aria-label="${label} · ${t('播放进度','Playback position')}" type="range" min="0" max="${track.duration}" value="0" step="0.01"></div>
      <time></time><button type="button" class="sample-mute"></button>
      <select class="sample-speed" aria-label="${t('播放速度','Playback speed')}">${[.75,1,1.25,1.5,2].map(v=>`<option value="${v}" ${v===1?'selected':''}>${v}×</option>`).join('')}</select></div>
      <audio id="clip${index}" preload="metadata" src="audio/${escape(track.file)}"></audio><small class="player-error" role="status"></small></div>`;
  }
  function bind(host){
    const audio=host.querySelector('audio'),play=host.querySelector('.sample-play'),mute=host.querySelector('.sample-mute'),range=host.querySelector('input');
    const error=host.querySelector('.player-error');
    function sync(){
      const duration=Number.isFinite(audio.duration)?audio.duration:Number(range.max);
      range.max=duration;range.value=audio.currentTime;
      const stamp=clock(audio.currentTime)+' / '+clock(duration);
      host.querySelector('time').textContent=stamp;range.setAttribute('aria-valuetext',stamp);
      host.querySelector('.heard').setAttribute('width',String(352*audio.currentTime/(duration||1)));
      play.innerHTML=icon(audio.paused?'play':'pause');
      play.setAttribute('aria-label',audio.paused?t('播放录音','Play recording'):t('暂停录音','Pause recording'));
      mute.innerHTML=icon(audio.muted?'muted':'volume');mute.setAttribute('aria-label',audio.muted?t('取消静音','Unmute'):t('静音','Mute'));
      host.classList.toggle('is-playing',!audio.paused);
    }
    play.onclick=async()=>{
      if(!audio.paused){audio.pause();return;}
      try{await audio.play();error.textContent='';}catch(e){if(e.name!=='AbortError')error.textContent=t('录音暂时无法播放，请重试。','Playback is unavailable. Please try again.');}
    };
    mute.onclick=()=>{audio.muted=!audio.muted;};
    range.oninput=()=>{if(audio.readyState){audio.currentTime=Number(range.value);sync();}};
    host.querySelector('select').onchange=e=>{audio.playbackRate=Number(e.target.value);};
    for(const event of ['loadedmetadata','timeupdate','seeked','ended','play','pause','volumechange'])audio.addEventListener(event,sync);
    sync();
  }
  window.JevSamplePlayer={markup,bind};
})();
