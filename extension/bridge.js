// Puente entre la web de e-Invoice y la extensión. La clave del SRI nunca pasa por aquí: solo salen claves de acceso.
const reply = (message) => window.postMessage({ source: 'stuvvion-sri-extension', ...message }, window.location.origin);

window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== window.location.origin || event.data?.source !== 'stuvvion-einvoicing') return;
    const { type, ruc, year, month } = event.data;
    if (type === 'ping') reply({ type: 'pong', version: chrome.runtime.getManifest().version });
    if (type === 'consult') chrome.runtime.sendMessage({ type: 'consult', ruc, year, month });
});

chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'result' || message.type === 'error') reply(message);
});
