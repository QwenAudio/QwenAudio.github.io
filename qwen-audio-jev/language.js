(function(){
  const locales = navigator.languages?.length ? navigator.languages : [navigator.language || ''];
  const preferred = locales.map(tag => tag.toLowerCase().split('-')[0])
    .find(tag => tag === 'en' || tag === 'zh');
  let language = preferred || 'zh';
  try {
    const saved = localStorage.getItem('jev-language');
    if (saved === 'en' || saved === 'zh') language = saved;
  } catch {}
  const requested = new URLSearchParams(location.search).get('lang');
  if (requested === 'en' || requested === 'zh') language = requested;
  const text = (zh, en) => language === 'en' ? en : zh;
  const escape = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  function words(zh, en) {
    return `<span data-zh="${escape(zh)}" data-en="${escape(en)}">${escape(text(zh, en))}</span>`;
  }
  function aria(zh, en) {
    return `data-aria-zh="${escape(zh)}" data-aria-en="${escape(en)}" aria-label="${escape(text(zh, en))}"`;
  }
  function apply() {
    document.documentElement.lang = text('zh-CN', 'en');
    document.title = 'Qwen-Audio-Jev';
    document.querySelectorAll('[data-en]').forEach(el => {
      el.dataset.zh ??= el.textContent;
      el.textContent = text(el.dataset.zh, el.dataset.en);
    });
    document.querySelectorAll('a[data-href-en]').forEach(link => {
      link.dataset.hrefZh ??= link.getAttribute('href');
      link.setAttribute('href', text(link.dataset.hrefZh, link.dataset.hrefEn));
    });
    document.querySelectorAll('[data-aria-en]').forEach(el => {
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
    try { localStorage.setItem('jev-language', language); } catch {}
    apply();
  });
  window.JevUI = {text, words, aria, escape};
  apply();
})();
