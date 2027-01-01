// Une la página de e-Invoice con la extensión. Solo atiende mensajes de la propia página.
const toPage = (message) => window.postMessage(message, window.location.origin);
let requestId = null;

window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== window.location.origin) return;
    const data = event.data;
    if (data?.type === 'stuvvion:sri:challenge') {
        requestId = data.requestId;
        chrome.runtime.sendMessage({ type: 'challenge', requestId, challenge: data.challenge, issuerLabel: String(data.issuerLabel ?? '') });
        toPage({ type: 'stuvvion:sri:challenge-ack', requestId, ok: true });
    }
    if (data?.type === 'stuvvion:sri:keys-result') chrome.runtime.sendMessage({ type: 'imported', summary: String(data.summary ?? '') });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'keys') {
        // La página confirma en el mismo instante si está lista para importar.
        let accepted = false;
        const ack = (event) => { if (event.source === window && event.data?.type === 'stuvvion:sri:keys-ack') accepted = true; };
        window.addEventListener('message', ack);
        toPage({ type: 'stuvvion:sri:keys', batches: message.batches });
        setTimeout(() => { window.removeEventListener('message', ack); sendResponse(accepted); }, 300);
        return true;
    }
    if (message.type === 'save-credential') {
        const { challenge, additionalId, password } = message;
        fetch(`${window.location.origin}/api/v1/sri/received-documents/credentials`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ challenge, additionalId, password }),
        }).then((r) => ({ ok: r.ok, message: r.ok ? '' : `HTTP ${r.status}` }), () => ({ ok: false, message: 'network' }))
            .then((result) => {
                toPage({ type: 'stuvvion:sri:credential-result', requestId: message.requestId, ...result });
                sendResponse(result);
            });
        return true;
    }
    return false;
});
