(function(){
  function pageLanguage() {
    const requested = new URLSearchParams(location.search).get('lang');
    if (requested === 'en' || requested === 'zh') return requested;
    try {
      const saved = localStorage.getItem('jev-language');
      if (saved === 'en' || saved === 'zh') return saved;
    } catch {}
    return 'en';
  }
  let language = pageLanguage();
  const shareCases = location.protocol !== 'file:' && document.getElementById('case-select');
  const text = (zh, en) => language === 'en' ? en : zh;
  const escape = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  function words(zh, en) {
    return `<span data-zh="${escape(zh)}" data-en="${escape(en)}">${escape(text(zh, en))}</span>`;
  }
  function aria(zh, en) {
    return `data-aria-zh="${escape(zh)}" data-aria-en="${escape(en)}" aria-label="${escape(text(zh, en))}"`;
  }
  // Carry the active language across demo pages without changing the saved preference.
  document.querySelectorAll('a[href]').forEach(link => {
    const href = link.getAttribute('href');
    if (!/^(?:[\w.-]+\/|request-examples\.html)(?:#.*)?$/.test(href)) return;
    link.dataset.hrefEn ??= href.replace(/(?=#|$)/, '?lang=en');
    link.dataset.hrefZh ??= href.replace(/(?=#|$)/, '?lang=zh');
  });
  function apply() {
    document.documentElement.lang = text('zh-CN', 'en');
    document.title = 'Qwen-Audio-Jev';
    // Static pages supply the translation alongside their original text.
    document.querySelectorAll('[data-en], [data-zh]').forEach(el => {
      el.dataset.en ??= el.textContent;
      el.dataset.zh ??= el.textContent;
      el.textContent = text(el.dataset.zh, el.dataset.en);
    });
    document.querySelectorAll('a[data-href-en], a[data-href-zh]').forEach(link => {
      link.dataset.hrefEn ??= link.getAttribute('href');
      link.dataset.hrefZh ??= link.getAttribute('href');
      link.setAttribute('href', text(link.dataset.hrefZh, link.dataset.hrefEn));
    });
    document.querySelectorAll('[data-aria-en], [data-aria-zh]').forEach(el => {
      el.dataset.ariaEn ??= el.getAttribute('aria-label');
      el.dataset.ariaZh ??= el.getAttribute('aria-label');
      el.setAttribute('aria-label', text(el.dataset.ariaZh, el.dataset.ariaEn));
    });
    document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === language));
    document.dispatchEvent(new Event('jev-language'));
  }
  document.querySelector('.languages').addEventListener('click', e => {
    const button = e.target.closest('button[data-lang]');
    if (!button || language === button.dataset.lang) return;
    language = button.dataset.lang;
    if (shareCases) {
      const url = new URL(location.href);
      url.searchParams.set('lang', language);
      history.replaceState(history.state, '', url);
    }
    try { localStorage.setItem('jev-language', language); } catch {}
    apply();
  });
  if (shareCases) window.addEventListener('popstate', () => {
    const restored = pageLanguage();
    if (restored !== language) {
      language = restored;
      apply();
    }
  });
  window.JevUI = {text, words, aria, escape};
  apply();
})();
