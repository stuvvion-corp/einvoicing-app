// Actúa solo en la pestaña abierta por una consulta y hace lo mismo que haría la persona: ingresa, elige el mes y pulsa
// «Consultar». El reCAPTCHA del SRI corre en su navegador como siempre; si muestra un reto, lo resuelve la persona.
(async () => {
    const RECEIVED = '/comprobantes-electronicos-internet/pages/consultas/recibidos/comprobantesRecibidos.jsf';
    const MENU = new URLSearchParams({
        contextoMPT: 'https://srienlinea.sri.gob.ec/tuportal-internet', pathMPT: 'Facturación Electrónica',
        actualMPT: 'Comprobantes electrónicos recibidos ', linkMPT: `${RECEIVED}?`, esFavorito: 'S',
    });

    const send = (message) => chrome.runtime.sendMessage(message);
    const job = await send({ type: 'job' });
    if (!job) return;

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const until = async (check, ms) => {
        for (const end = Date.now() + ms; Date.now() < end; await sleep(300)) {
            const found = check();
            if (found) return found;
        }
        return null;
    };
    const byId = (id) => document.getElementById(id);
    const set = (el, value) => {
        el.value = value;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const fail = (message) => send({ type: 'failed', message });

    const form = await until(() => (document.querySelector('#kc-form-login') && 'login') || (byId('frmPrincipal:ano') && 'search'), 8000);

    if (form === 'login') {
        // Un solo intento: reintentar una clave errada puede bloquear la cuenta del SRI.
        if (job.submitted) return fail(document.querySelector('.kc-feedback-text')?.textContent.trim() || 'login');
        const user = document.querySelector('#usuario, input[name="usuario"]');
        const extra = document.querySelector('#ciAdicional, input[name="ciAdicional"]');
        const password = document.querySelector('#kc-form-login input[type="password"]');
        const button = document.querySelector('#kc-login, #kc-form-login [type="submit"]');
        if (!user || !password || !button) return fail('layout');
        set(user, job.ruc);
        if (extra) set(extra, job.credential.extra || '');
        set(password, job.credential.password);
        await send({ type: 'submitted' });
        button.click();
        return;
    }

    if (form !== 'search') {
        if (job.redirects >= 3) return fail('layout');
        await send({ type: 'redirected' });
        window.location.assign(`${RECEIVED}?${MENU}`);
        return;
    }

    set(byId('frmPrincipal:ano'), String(job.year));
    set(byId('frmPrincipal:mes'), String(job.month));
    if (byId('frmPrincipal:dia')) set(byId('frmPrincipal:dia'), '0');
    const consult = [...document.querySelectorAll('#frmPrincipal button, #frmPrincipal input[type="submit"], #frmPrincipal input[type="button"]')]
        .find((b) => (b.value || b.textContent).trim() === 'Consultar' && !b.id.endsWith('SinRe') && b.getClientRects().length);
    if (!consult) return fail('layout');
    consult.click();

    const table = () => byId('frmPrincipal:tablaCompRecibidos');
    // Celda por celda: unidas, los dígitos de la celda vecina se pegan a la clave.
    const keysInTable = () => [...(table()?.querySelectorAll('td') ?? [])].flatMap((td) => td.textContent.match(/(?<!\d)\d{49}(?!\d)/g) ?? []);
    const notice = () => [...document.querySelectorAll('.ui-messages, .ui-growl-message')].map((e) => e.textContent.trim()).find(Boolean);
    // Tres minutos: deja tiempo para resolver un reto del reCAPTCHA.
    const outcome = await until(() => (keysInTable().length && 'rows') || notice(), 180000);
    if (!outcome) return fail('timeout');
    if (outcome !== 'rows') return /no existen datos/i.test(outcome) ? send({ type: 'done', keys: [] }) : fail(outcome);

    const keys = new Set(keysInTable());
    for (let page = 1; page < 200; page++) {
        const next = document.querySelector('#frmPrincipal .ui-paginator-next:not(.ui-state-disabled)');
        if (!next) break;
        const before = table().textContent;
        next.click();
        // Una lista incompleta no se entrega como si fuera la del mes.
        if (!(await until(() => table().textContent !== before && keysInTable().length, 30000))) return fail('timeout');
        keysInTable().forEach((k) => keys.add(k));
    }
    await send({ type: 'done', keys: [...keys] });
})();
