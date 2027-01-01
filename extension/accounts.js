translate();
const form = document.querySelector('form');

async function render() {
    $('list').replaceChildren(...(await STUVVION.taxpayers()).map((account) => {
        const row = document.createElement('div');
        row.className = 'row';
        const label = document.createElement('label');
        label.textContent = `${account.ruc} · ${account.name}${account.bad ? t(' (clave rechazada: vuelve a guardarla)', ' (password rejected: save it again)') : ''}`;
        const remove = document.createElement('button');
        remove.textContent = t('Quitar', 'Remove');
        remove.onclick = () => STUVVION.remove(account.ruc);
        row.append(label, remove);
        return row;
    }));
    const count = Object.values(await STUVVION.pending()).reduce((sum, keys) => sum + keys.length, 0);
    const { stuvvionLastSend: last } = await chrome.storage.local.get('stuvvionLastSend');
    $('send').disabled = !count;
    $('pending').textContent = [
        t(`${count} comprobantes por enviar.`, `${count} documents to send.`),
        last?.status === 'unreachable' ? t('No se pudo entregar: inicia sesión en e-Invoice y vuelve a enviar.', 'Not delivered: sign in to e-Invoice and send again.') : '',
        last?.status === 'imported' ? last.summary : '',
    ].filter(Boolean).join(' ');
}

form.onsubmit = async (event) => {
    event.preventDefault();
    const { ruc, name, password, extra } = Object.fromEntries(new FormData(form));
    await STUVVION.save({ ruc, name: name.trim(), password, extra: extra.trim() });
    form.reset();
};
$('send').onclick = () => chrome.runtime.sendMessage({ type: 'send' });
chrome.storage.onChanged.addListener(render);
render();
