// Lleva una consulta a la vez: abre SRI en línea, le entrega a sri.js lo que necesita y devuelve el resultado a e-Invoice.
const SRI = 'https://srienlinea.sri.gob.ec';
const START = `${SRI}/sri-en-linea/contribuyente/perfil`;

const getJob = async () => (await chrome.storage.session.get('job')).job;
const setJob = (job) => chrome.storage.session.set({ job });

async function finish(job, message) {
    await chrome.storage.session.remove('job');
    await chrome.tabs.sendMessage(job.appTab, message).catch(() => {});
    // Si algo falló, la pestaña del SRI queda abierta para que se vea qué pasó.
    if (message.type === 'result') await chrome.tabs.remove(job.sriTab).catch(() => {});
    await chrome.tabs.update(job.appTab, { active: true }).catch(() => {});
}

async function consult({ ruc, year, month }, appTab) {
    const fail = (message) => chrome.tabs.sendMessage(appTab, { type: 'error', message });
    if (!/^\d{13}$/.test(ruc) || !(year >= 2000) || !(month >= 1 && month <= 12)) return fail('invalid');
    const { credentials = {} } = await chrome.storage.local.get('credentials');
    if (!credentials[ruc]) {
        await chrome.runtime.openOptionsPage();
        return fail('no-credentials');
    }
    if (await getJob()) return fail('busy');
    const tab = await chrome.tabs.create({ url: 'about:blank' });
    await setJob({ appTab, sriTab: tab.id, ruc, year, month, submitted: false, redirects: 0 });
    await chrome.tabs.update(tab.id, { url: START });
}

/** Solo la pestaña que abrió la extensión recibe la clave. */
async function fromSri(message, tabId) {
    const job = await getJob();
    if (!job || job.sriTab !== tabId) return null;
    if (message.type === 'job') {
        const { credentials = {} } = await chrome.storage.local.get('credentials');
        return { ...job, credential: credentials[job.ruc] };
    }
    if (message.type === 'submitted') await setJob({ ...job, submitted: true });
    if (message.type === 'redirected') await setJob({ ...job, redirects: job.redirects + 1 });
    if (message.type === 'done') await finish(job, { type: 'result', keys: message.keys });
    if (message.type === 'failed') await finish(job, { type: 'error', message: message.message });
    return true;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'consult') {
        consult(message, sender.tab.id);
        return false;
    }
    fromSri(message, sender.tab?.id).then(sendResponse);
    return true;
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
    const job = await getJob();
    if (job?.sriTab === tabId) await finish(job, { type: 'error', message: 'closed' });
});
