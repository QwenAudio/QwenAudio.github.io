(() => {
  function update() {
    const url = new URL(location.href);
    const english = document.documentElement.lang === 'en';
    document.title = (english ? 'What emotion do you hear?' : '你听出了什么情绪？') + ' · Qwen-Audio Jev';
    url.searchParams.set('lang', english ? 'en' : 'zh');
    history.replaceState(null, '', url);
  }
  document.addEventListener('jev-language', update);
  update();
})();

