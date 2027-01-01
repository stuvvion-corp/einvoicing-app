translate();
const form = document.querySelector('form');

// Si el contribuyente ya está guardado en la extensión, se propone; la persona igual debe pulsar «Conectar».
chrome.storage.session.get('challenge').then(async ({ challenge }) => {
    $('issuer').textContent = challenge?.issuerLabel ?? '';
    const saved = await STUVVION.credential(challenge?.issuerLabel?.slice(0, 13));
    if (saved) { form.password.value = saved.clave; form.additionalId.value = saved.ciAdicional; }
});

form.onsubmit = async (event) => {
    event.preventDefault();
    form.querySelector('button').disabled = true;
    const result = await chrome.runtime.sendMessage({ type: 'connect', additionalId: form.additionalId.value.trim(), password: form.password.value });
    $('result').textContent = result.ok ? t('Conectado. Ya puedes cerrar esta ventana.', 'Connected. You can close this window.')
        : t('No se pudo conectar. Vuelve a pulsar «Conectar» en e-Invoice.', 'Could not connect. Press “Connect” in e-Invoice again.');
    if (result.ok) setTimeout(() => window.close(), 1500);
};
