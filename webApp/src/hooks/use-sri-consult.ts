import { useEffect, useRef, useState } from 'react';
import { api, errorMessage } from '@/lib/api';

/** Queries the backend for one month's received documents. */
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
            if (!credential.configured || credential.status === 'INVALID' || credential.status === 'REQUIRES_USER_ACTION') throw new Error('Save your SRI password in Settings → SRI.');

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
            if (!sync || !FINISHED.includes(sync.status)) throw new Error('The query is still running. Come back to this page in a few minutes.');
            if (sync.status !== 'COMPLETED' && sync.status !== 'PARTIAL') throw new Error(explain(sync.errorCode ?? sync.status));
            if (sync.status === 'COMPLETED' && sync.totalFound === 0) {
                handlers.current.onSynced('SRI listed no documents for that month. If you know there are some, type the access key or upload the .txt report.');
                setConsulting(false);
                return;
            }
            const summary = `${sync.importedCount} imported, ${sync.duplicateCount} already there.`;
            handlers.current.onSynced(sync.status === 'PARTIAL' ? `${summary} Some are missing: check again later.` : summary);
            setConsulting(false);
        } catch (e) {
            setConsulting(false);
            handlers.current.onError(errorMessage(e));
        }
    };

    return { consulting, consult };
}

function explain(code: string) {
    if (code === 'login' || code === 'SRI_CREDENTIALS_REJECTED' || code === 'SRI_CREDENTIALS_INVALID') return 'SRI rejected the sign-in. Check the password saved in Settings → SRI.';
    if (code === 'SRI_REQUIRES_USER_ACTION' || code === 'PORTAL_SEARCH_UNAVAILABLE') return 'SRI did not allow the automatic query. Search on the portal and paste the access keys here, or upload the .txt report.';
    if (code.includes(' ')) return code;
    return `SRI: ${code}`;
}