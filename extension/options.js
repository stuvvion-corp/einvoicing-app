const lang = navigator.language.startsWith('es') ? 'es' : 'en';
document.querySelectorAll('[data-es]').forEach((el) => { el.textContent = el.dataset[lang]; });

const form = document.querySelector('form');
const list = document.querySelector('ul');
const read = async () => (await chrome.storage.local.get('credentials')).credentials ?? {};

async function render() {
    list.replaceChildren(...Object.keys(await read()).map((ruc) => {
        const item = document.createElement('li');
        const remove = document.createElement('button');
        remove.textContent = lang === 'es' ? 'Olvidar' : 'Forget';
        remove.onclick = async () => {
            const all = await read();
            delete all[ruc];
            await chrome.storage.local.set({ credentials: all });
            await render();
        };
        item.append(ruc, remove);
        return item;
    }));
}

form.onsubmit = async (event) => {
    event.preventDefault();
    const { ruc, extra, password } = Object.fromEntries(new FormData(form));
    await chrome.storage.local.set({ credentials: { ...(await read()), [ruc]: { extra, password } } });
    form.reset();
    await render();
};

void render();
