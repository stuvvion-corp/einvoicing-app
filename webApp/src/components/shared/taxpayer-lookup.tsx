import { useEffect, useRef, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { api, errorMessage } from '@/lib/api';
import type { Contact, Page } from '@/lib/invoicing-types';
import { tr } from '@/i18n/tr';

export type Taxpayer = {
    identification: string; idType: string; legalName: string; tradeName: string | null; address: string | null; status: string | null;
    activity: string | null; regime: string | null; accountingRequired: boolean | null;
    establishments: Array<{ code: string; tradeName: string | null; address: string | null; isHeadquarters: boolean; active: boolean }>;
};

/** Cédula (10 dígitos) o RUC (13, termina en 001). El consumidor final no se consulta. */
const lookable = (v: string) => (/^\d{10}$/.test(v) || /^\d{10}001$/.test(v)) && v !== '9999999999';

/**
 * Al completar una cédula o RUC consulta `GET /api/v1/taxpayers/{id}` y entrega los datos públicos a `onFound`.
 * Muestra el resultado o el motivo por el que no se pudo; el formulario siempre se puede llenar a mano.
 */
export function TaxpayerLookup({ identification, onFound, savedFirst = false, onChange }: {
    identification: string; onFound: (t: Taxpayer & { email?: string | null }) => void;
    /** Busca primero en Contactos (trae también el correo) antes de consultar al SRI. */
    savedFirst?: boolean;
    /** La identificación cambió: lo autocompletado antes ya no corresponde. */
    onChange?: () => void;
}) {
    const [state, setState] = useState<{ loading?: boolean; error?: string; found?: Taxpayer }>({});
    const callback = useRef(onFound);
    callback.current = onFound;
    const changed = useRef(onChange);
    changed.current = onChange;
    const initial = useRef(identification); // al editar un registro existente no se sobrescriben sus datos

    useEffect(() => {
        const id = identification.trim();
        if (id === initial.current) { setState({}); return; }
        initial.current = '';
        changed.current?.();
        if (!lookable(id)) { setState({}); return; }
        let alive = true;
        const timer = window.setTimeout(async () => {
            setState({ loading: true });
            try {
                if (savedFirst) {
                    const saved = (await api.get<Page<Contact>>('api/v1/contacts', { q: id, limit: 5 }).catch(() => null))
                        ?.items.find((c) => c.identification === id && c.active);
                    if (!alive) return;
                    if (saved) {
                        setState({});
                        callback.current({ identification: id, idType: saved.idType, legalName: saved.legalName, tradeName: saved.tradeName ?? null, address: saved.address ?? null, email: saved.email, status: null, activity: null, regime: null, accountingRequired: null, establishments: [] });
                        return;
                    }
                }
                const t = await api.get<Taxpayer>(`api/v1/taxpayers/${id}`);
                if (!alive) return;
                setState({ found: t });
                callback.current(t);
            } catch (e) {
                if (alive) setState({ error: errorMessage(e) });
            }
        }, 400);
        return () => { alive = false; window.clearTimeout(timer); };
    }, [identification, savedFirst]);

    if (state.loading) return <p className="text-xs text-muted-foreground">{tr('Consultando el registro del SRI…')}</p>;
    if (state.error) return <Alert variant="destructive">{state.error}</Alert>;
    if (!state.found) return null;
    const t = state.found;
    return <p className="text-xs text-muted-foreground">{t.legalName}{t.status ? ` · ${t.status}` : ''}{t.activity ? ` · ${t.activity}` : ''}</p>;
}
