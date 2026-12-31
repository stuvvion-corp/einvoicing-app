// Copiar a webApp/src/hooks/ y llamar en la página de Compras: useExtensionImport(issuerId)
import { useEffect } from 'react';
import { api } from '@/lib/api';

export function useExtensionImport(issuerId: string | undefined) {
    useEffect(() => {
        const listen = async (e: MessageEvent) => {
            if (e.source !== window || e.origin !== location.origin || e.data?.type !== 'stuvvion:import' || !issuerId) return;
            const result = { imported: 0, queued: 0, failed: 0 };
            for (const accessKey of e.data.keys as string[]) {
                try {
                    const r = await api.post<{ pending: boolean }>('api/v1/purchases', { issuerId, accessKey });
                    if (r.pending) result.queued++; else result.imported++;
                } catch {
                    result.failed++;
                }
            }
            window.postMessage({ type: 'stuvvion:result', id: e.data.id, result }, location.origin);
        };
        window.addEventListener('message', listen);
        return () => window.removeEventListener('message', listen);
    }, [issuerId]);
}
