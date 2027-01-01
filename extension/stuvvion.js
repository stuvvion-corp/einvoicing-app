// Lo que reemplaza al servidor de la extensión original: contribuyentes guardados en este navegador y entrega a e-Invoice.
(() => {
    const APP = 'https://e-invoice.stuvvion.com';
    const ORG = { id: 'stuvvion', name: 'Mis contribuyentes', apiKey: 'local' };
    const read = async (key, fallback) => (await chrome.storage.local.get(key))[key] ?? fallback;
    const write = (key, value) => chrome.storage.local.set({ [key]: value });
    const taxpayers = () => read('stuvvionTaxpayers', []);
    const pending = () => read('stuvvionPending', {});

    async function organization() {
        await chrome.storage.local.set({ stuvvionOrganizations: [ORG], stuvvionSelectedOrgId: ORG.id });
        return ORG;
    }

    /** Responde la lista de contribuyentes con la forma que espera el panel. */
    async function request(path) {
        const query = new URL(path, APP).searchParams;
        const page = Number(query.get('page') ?? 1);
        const limit = Number(query.get('limit') ?? 10);
        const q = (query.get('q') ?? '').toLowerCase();
        const all = (await taxpayers()).filter((x) => `${x.ruc} ${x.name}`.toLowerCase().includes(q));
        const items = all.slice((page - 1) * limit, page * limit).map((x) => ({ id: x.ruc, identification: x.ruc, fullName: x.name || x.ruc, hasBadCredentials: !!x.bad }));
        return { status: 'success', data: { items, meta: { currentPage: page, totalPages: Math.max(1, Math.ceil(all.length / limit)), totalItems: all.length } } };
    }

    async function save(account) {
        await write('stuvvionTaxpayers', [...(await taxpayers()).filter((x) => x.ruc !== account.ruc), account]);
    }

    async function remove(ruc) {
        await write('stuvvionTaxpayers', (await taxpayers()).filter((x) => x.ruc !== ruc));
    }

    async function credential(ruc) {
        const found = (await taxpayers()).find((x) => x.ruc === ruc);
        // Una clave que el SRI ya rechazó no se vuelve a probar: bloquea la cuenta tras varios intentos.
        if (!found || found.bad) return null;
        return { ruc: found.ruc, clave: found.password, ciAdicional: found.extra ?? '' };
    }

    async function markBad(ruc) {
        await write('stuvvionTaxpayers', (await taxpayers()).map((x) => (x.ruc === ruc ? { ...x, bad: true } : x)));
    }

    async function addPending(ruc, keys) {
        const all = await pending();
        all[ruc] = [...new Set([...(all[ruc] ?? []), ...keys])];
        await write('stuvvionPending', all);
    }

    /** Entrega las claves a Compras recibidas: la app las importa con la sesión que la persona ya tiene abierta. */
    async function sendPending() {
        const batches = Object.entries(await pending()).filter(([, keys]) => keys.length).map(([ruc, keys]) => ({ ruc, keys }));
        if (!batches.length) return;
        await write('stuvvionLastSend', { status: 'waiting' });
        const url = `${APP}/purchases`;
        const [open] = await chrome.tabs.query({ url: `${APP}/*` });
        const tab = open ? await chrome.tabs.update(open.id, { active: true, url }) : await chrome.tabs.create({ url });
        for (let attempt = 0; attempt < 40; attempt++) {
            await new Promise((resolve) => setTimeout(resolve, 1000));
            if (await chrome.tabs.sendMessage(tab.id, { type: 'keys', batches }).catch(() => false)) return;
        }
        await write('stuvvionLastSend', { status: 'unreachable' });
    }

    globalThis.STUVVION = {
        organization, request, taxpayers, pending, save, remove, credential, markBad, addPending, sendPending,
        openAccounts: () => chrome.tabs.create({ url: chrome.runtime.getURL('accounts.html') }),
    };

    // A partir de aquí, solo en segundo plano (service worker en Chrome, página de fondo en Firefox).
    const background = typeof document === 'undefined' || location.pathname === '/_generated_background_page.html';
    if (!background) return;

    // El icono abre el panel lateral; donde no existe (Firefox, Opera) se usa su barra lateral o una pestaña.
    chrome.action.onClicked.addListener(() => {
        if (chrome.sidePanel) return;
        if (globalThis.browser?.sidebarAction) void browser.sidebarAction.toggle();
        else void chrome.tabs.create({ url: chrome.runtime.getURL('sidepanel.html') });
    });

    /** Conexión pedida desde Ajustes → SRI: la clave se escribe en una ventana de la extensión, nunca en la página. */
    async function challenge(message, appTab) {
        await chrome.storage.session.set({ challenge: { ...message, appTab } });
        await chrome.windows.create({ url: chrome.runtime.getURL('connect.html'), type: 'popup', width: 420, height: 520 });
    }

    async function connect({ additionalId, password }) {
        const { challenge: asked } = await chrome.storage.session.get('challenge');
        if (!asked) return { ok: false, message: 'expired' };
        const result = await chrome.tabs
            .sendMessage(asked.appTab, { type: 'save-credential', requestId: asked.requestId, challenge: asked.challenge, additionalId, password })
            .catch(() => ({ ok: false, message: 'closed' }));
        if (result.ok) await chrome.storage.session.remove('challenge');
        return result;
    }

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        const own = sender.url?.startsWith(chrome.runtime.getURL(''));
        if (own && message.type === 'send') void sendPending();
        if (own && message.type === 'connect') { connect(message).then(sendResponse); return true; }
        if (message.type === 'challenge') void challenge(message, sender.tab.id);
        if (message.type === 'imported') {
            void write('stuvvionPending', {});
            void write('stuvvionLastSend', { status: 'imported', summary: message.summary });
        }
        return false;
    });
})();
