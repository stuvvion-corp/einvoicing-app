import { useEffect, useRef, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { tr } from '@/i18n/tr';

/**
 * Consulta los recibidos de un mes. El backend entra al SRI y guarda los comprobantes; la extensión solo entrega
 * la clave del SRI directamente al backend (nunca a esta página). La persona no sale de la aplicación.
 */
type Credential = { configured: boolean; status: string | null };
type Sync = { id: string; status: string; totalFound: number; importedCount: number; duplicateCount: number; errorCode: string | null };
type ExtensionMessage = { type: string; version?: string; message?: string };

const BASE = 'api/v1/sri/received-documents';
const MIN_VERSION = [1, 2];
const FINISHED = ['COMPLETED', 'PARTIAL', 'FAILED', 'REQUIRES_USER_ACTION', 'CANCELLED'];

export function useSriConsult(onSynced: (summary: string) => void, onError: (message: string) => void) {
    const [version, setVersion] = useState<string | null>(null);
    const [consulting, setConsulting] = useState(false);
    const handlers = useRef({ onSynced, onError });
    handlers.current = { onSynced, onError };
    const linking = useRef<{ resolve: () => void; reject: (e: Error) => void } | null>(null);
    const alive = useRef(true);

    useEffect(() => {
        alive.current = true;
        const listen = (event: MessageEvent) => {
            if (event.source !== window || event.data?.source !== 'stuvvion-sri-extension') return;
            const { type, message, version } = event.data as ExtensionMessage;
            if (type === 'pong') setVersion(version ?? '1.0');
            if (type === 'linked') linking.current?.resolve();
            if (type === 'error') linking.current?.reject(new Error(explain(message ?? '')));
        };
        window.addEventListener('message', listen);
        post({ type: 'ping' });
        return () => { alive.current = false; window.removeEventListener('message', listen); };
    }, []);

    const [major = 0, minor = 0] = (version ?? '').split('.').map(Number);
    const installed = version !== null;
    const upToDate = major > MIN_VERSION[0] || (major === MIN_VERSION[0] && minor >= MIN_VERSION[1]);

    /** La extensión envía la clave del SRI al backend con un código de un solo uso. */
    const link = async (issuerId: string, ruc: string) => {
        if (!installed) throw new Error(tr('Instala la extensión «STUVVION · Consultar SRI» y recarga la página.'));
        if (!upToDate) throw new Error(tr('Actualiza la extensión «STUVVION · Consultar SRI» y recarga la página.'));
        const { challenge } = await api.post<{ challenge: string }>(`${BASE}/credentials/challenges`, { issuerId });
        let timer = 0;
        try {
            await new Promise<void>((resolve, reject) => {
                linking.current = { resolve, reject };
                timer = window.setTimeout(() => reject(new Error(tr('La extensión no respondió. Recarga la página.'))), 90_000);
                post({ type: 'link', ruc, challenge });
            });
        } finally {
            window.clearTimeout(timer);
            linking.current = null;
        }
    };

    const consult = async (issuerId: string, ruc: string, year: number, month: number) => {
        setConsulting(true);
        try {
            const credential = await api.get<Credential>(`${BASE}/credentials`, { issuerId });
            if (!credential.configured || credential.status === 'INVALID' || credential.status === 'REQUIRES_USER_ACTION') await link(issuerId, ruc);

            const mm = String(month).padStart(2, '0');
            const now = new Date();
            const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            const last = `${year}-${mm}-${String(new Date(year, month, 0).getDate()).padStart(2, '0')}`;
            const { id } = await api.post<{ id: string }>(`${BASE}/sync`, { issuerId, dateFrom: `${year}-${mm}-01`, dateTo: last < today ? last : today });

            let sync: Sync | null = null;
            for (let attempt = 0; attempt < 100 && alive.current; attempt++) {
                await new Promise((r) => setTimeout(r, 3000));
                sync = await api.get<Sync>(`${BASE}/sync/${id}`);
                if (FINISHED.includes(sync.status)) break;
            }
            if (!alive.current) return;
            if (!sync || !FINISHED.includes(sync.status)) throw new Error(tr('La consulta sigue en curso. Vuelve a esta página en unos minutos.'));
            if (sync.status !== 'COMPLETED' && sync.status !== 'PARTIAL') throw new Error(explain(sync.errorCode ?? sync.status));
            if (sync.status === 'COMPLETED' && sync.totalFound === 0) {
                handlers.current.onSynced(tr('El SRI no listó comprobantes para ese mes. Si sabes que hay, escribe la clave de acceso o sube el reporte .txt.'));
                setConsulting(false);
                return;
            }
            const summary = tr('{n} importados, {d} ya estaban.', { n: String(sync.importedCount), d: String(sync.duplicateCount) });
            handlers.current.onSynced(sync.status === 'PARTIAL' ? `${summary} ${tr('Faltan algunos: vuelve a consultar más tarde.')}` : summary);
            setConsulting(false);
        } catch (e) {
            setConsulting(false);
            handlers.current.onError(errorMessage(e));
        }
    };

    return { installed, consulting, consult };
}

const post = (message: object) => window.postMessage({ source: 'stuvvion-einvoicing', ...message }, window.location.origin);

function explain(code: string) {
    if (code === 'no-credentials') return tr('Guarda la clave del SRI de este RUC en la extensión y vuelve a consultar.');
    if (code === 'link-failed') return tr('La extensión no pudo enviar la clave. Vuelve a consultar.');
    if (code === 'login' || code === 'SRI_CREDENTIALS_REJECTED' || code === 'SRI_CREDENTIALS_INVALID') return tr('El SRI no aceptó el ingreso. Revisa la clave guardada en la extensión.');
    if (code === 'SRI_REQUIRES_USER_ACTION') return tr('El SRI pidió una verificación adicional. Intenta más tarde o sube el reporte descargado.');
    if (code.includes(' ')) return code;
    return `SRI: ${code}`;
}
