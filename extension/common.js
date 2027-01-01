// Compartido por la página de contribuyentes y la ventana de conexión.
const lang = navigator.language.startsWith('es') ? 'es' : 'en';
const t = (es, en) => (lang === 'es' ? es : en);
const $ = (id) => document.getElementById(id);
const translate = () => {
    document.querySelectorAll('[data-es]').forEach((el) => { el.textContent = el.dataset[lang]; });
    document.querySelectorAll('[data-es-ph]').forEach((el) => { el.placeholder = el.getAttribute(`data-${lang}-ph`); });
};
