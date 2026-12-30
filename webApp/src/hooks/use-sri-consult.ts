import { useEffect, useRef, useState } from 'react';
import { tr } from '@/i18n/tr';

/** Habla con la extensión «STUVVION · Consultar SRI»: le pide los recibidos de un mes y recibe sus claves de acceso. */
export function useSriConsult(onKeys: (keys: string[]) => void, onError: (message: string) => void) {
    const [installed, setInstalled] = useState(false);
    const [consulting, setConsulting] = useState(false);
    const handlers = useRef({ onKeys, onError });
    handlers.current = { onKeys, onError };

    useEffect(() => {
        const listen = (event: MessageEvent) => {
            if (event.source !== window || event.data?.source !== 'stuvvion-sri-extension') return;
            const { type, keys, message } = event.data;
            if (type === 'pong' && isCurrent(event.data.version)) setInstalled(true);
            if (type === 'result') { setConsulting(false); handlers.current.onKeys(keys); }
            if (type === 'error') { setConsulting(false); handlers.current.onError(explain(message)); }
        };
        window.addEventListener('message', listen);
        post({ type: 'ping' });
        return () => window.removeEventListener('message', listen);
    }, []);

    const consult = (ruc: string, year: number, month: number) => {
        if (!installed) return handlers.current.onError(tr('Actualiza la extensión «STUVVION · Consultar SRI» y recarga la página.'));
        setConsulting(true);
        post({ type: 'consult', ruc, year, month });
    };

    return { installed, consulting, consult };
}

const post = (message: object) => window.postMessage({ source: 'stuvvion-einvoicing', ...message }, window.location.origin);

function explain(code: string) {
    if (code === 'no-credentials') return tr('Guarda la clave del SRI de este RUC en la extensión y vuelve a consultar.');
    if (code === 'busy') return tr('Ya hay una consulta en curso. Cierra la pestaña del SRI si quieres empezar otra.');
    if (code === 'closed') return tr('Se cerró la pestaña del SRI antes de terminar.');
    if (code === 'login') return tr('El SRI no aceptó el ingreso. Revisa la clave guardada en la extensión.');
    if (code === 'layout') return tr('No reconocí la página del SRI. Puedes descargar el reporte y subirlo aquí.');
    if (code === 'timeout') return tr('El SRI no respondió a tiempo.');
    return `SRI: ${code}`;
}

function isCurrent(version = '') {
    const [major = 0, minor = 0] = version.split('.').map(Number);
    return major > 1 || (major === 1 && minor >= 3);
}
