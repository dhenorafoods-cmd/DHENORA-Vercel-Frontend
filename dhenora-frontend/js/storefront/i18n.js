// DHENORA storefront feature functions. Loaded as classic scripts to preserve legacy inline-handler compatibility.

function applyLanguage(lang) {
  if (!LANG_ORDER.includes(lang)) lang = 'en';
  state.lang = lang;
  saveState();
  document.body.classList.remove('lang-kn', 'lang-hi');
  if (lang === 'kn') document.body.classList.add('lang-kn');
  if (lang === 'hi') document.body.classList.add('lang-hi');
  document.documentElement.lang = lang;

  document.querySelectorAll('[data-en]').forEach(el => {
    el.textContent = el.dataset[lang] || el.dataset.en;
  });
  document.querySelectorAll('[data-html-en]').forEach(el => {
    const key = 'html' + lang.charAt(0).toUpperCase() + lang.slice(1);
    el.innerHTML = el.dataset[key] || el.dataset.htmlEn;
  });
  document.querySelectorAll('[data-placeholder-en]').forEach(el => {
    const key = 'placeholder' + lang.charAt(0).toUpperCase() + lang.slice(1);
    el.placeholder = el.dataset[key] || el.dataset.placeholderEn;
  });
  const btn = document.getElementById('lang-btn');
  if (btn) btn.textContent = LANG_LABEL[lang];
}

function toggleLanguage() {
  const next = LANG_ORDER[(LANG_ORDER.indexOf(state.lang) + 1) % 3];
  applyLanguage(next);
}
