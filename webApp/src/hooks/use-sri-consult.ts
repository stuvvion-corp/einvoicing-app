import { useEffect, useRef, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { tr } from '@/i18n/tr';

/** Consulta en el backend los recibidos de un mes. */
type Credential = { configured: boolean; status: string | null };
type Sync = { id: string; status: string; totalFound: number; importedCount: number; duplicateCount: number; errorCode: string | null };

const BASE = 'api/v1/sri/received-documents';
const FINISHED = ['COMPLETED', 'PARTIAL', 'FAILED', 'REQUIRES_USER_ACTION', 'CANCELLED'];

export function useSriConsult(onSynced: (summary: string) => void, onError: (message: string) => void) {
    const [consulting, setConsulting] = useState(false);
    const handlers = useRef({ onSynced, onError });
    handlers.current = { onSynced, onError };
    const alive = useRef(true);

    useEffect(() => {
        alive.current = true;
        return () => { alive.current = false; };
    }, []);

    const consult = async (issuerId: string, year: number, month: number) => {
        setConsulting(true);
        try {
            const credential = await api.get<Credential>(`${BASE}/credentials`, { issuerId });
            if (!credential.configured || credential.status === 'INVALID' || credential.status === 'REQUIRES_USER_ACTION') throw new Error(tr('Guarda la clave del SRI en Ajustes → SRI.'));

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

    return { consulting, consult };
}

function explain(code: string) {
    if (code === 'login' || code === 'SRI_CREDENTIALS_REJECTED' || code === 'SRI_CREDENTIALS_INVALID') return tr('El SRI no aceptó el ingreso. Revisa la clave guardada en Ajustes → SRI.');
    if (code === 'SRI_REQUIRES_USER_ACTION') return tr('El SRI pidió una verificación adicional. Intenta más tarde o sube el reporte descargado.');
    if (code.includes(' ')) return code;
    return `SRI: ${code}`;
}
