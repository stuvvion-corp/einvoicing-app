import { useState } from 'react';
import { Field, FormDialog } from '@/components/shared/form-dialog';
import { NativeSelect } from '@/components/shared/native-select';
import { TaxpayerLookup, type Taxpayer } from '@/components/shared/taxpayer-lookup';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { tr } from '@/i18n/tr';

const empty = { taxId: '', legalName: '', tradeName: '', matrixAddress: '', accountingRequired: 'false', rimpeLegend: '' };

/** Establecimiento matriz según el SRI; si no la marca, el primero abierto. */
const mainEstablishment = (t: Taxpayer | null) => {
    const open = (t?.establishments ?? []).filter((e) => e.active && e.address && /^\d{3}$/.test(e.code));
    return open.find((e) => e.isHeadquarters) ?? open[0];
};

/**
 * Alta de emisor: solo se pide el RUC, el SRI entrega los datos y la persona los confirma.
 * Corregir o llenar a mano queda disponible (el catastro puede no responder).
 */
export function IssuerCreate({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: () => Promise<void> }) {
    const [f, setF] = useState(empty);
    const [found, setFound] = useState<Taxpayer | null>(null);
    const [editing, setEditing] = useState(false);
    const main = found?.identification === f.taxId ? mainEstablishment(found) : undefined;
    const ready = found?.identification === f.taxId;
    const reset = () => { setF(empty); setFound(null); setEditing(false); };

    const create = async () => {
        const { id } = await api.post<{ id: string }>('api/v1/issuers', {
            jurisdiction: 'EC', taxId: f.taxId, legalName: f.legalName.trim(), tradeName: f.tradeName.trim() || null, matrixAddress: f.matrixAddress.trim(),
            accountingRequired: f.accountingRequired === 'true', rimpeLegend: f.rimpeLegend.trim() || null, environment: 1,
        });
        // El emisor ya existe: si esto falla (p. ej. límite del plan) se completa luego desde su tarjeta.
        if (main) {
            try {
                const establishment = await api.post<{ id: string }>(`api/v1/issuers/${id}/establishments`, { code: main.code, address: main.address });
                await api.post(`api/v1/issuers/${id}/establishments/${establishment.id}/emission-points`, { code: '001' });
            } catch { /* la tarjeta del emisor muestra lo que falte */ }
        }
        await onCreated();
        reset();
    };

    const fields = (
        <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label={tr('Razón social')}><Input value={f.legalName} onChange={(e) => setF({ ...f, legalName: e.target.value })} /></Field></div>
            <Field label={tr('Nombre comercial')}><Input value={f.tradeName} onChange={(e) => setF({ ...f, tradeName: e.target.value })} /></Field>
            <Field label={tr('Obligado a contabilidad')}><NativeSelect value={f.accountingRequired} onChange={(e) => setF({ ...f, accountingRequired: e.target.value })}><option value="false">{tr('No')}</option><option value="true">{tr('Sí')}</option></NativeSelect></Field>
            <div className="sm:col-span-2"><Field label={tr('Dirección matriz')}><Input value={f.matrixAddress} onChange={(e) => setF({ ...f, matrixAddress: e.target.value })} /></Field></div>
            <div className="sm:col-span-2"><Field label={tr('Leyenda RIMPE (si aplica)')}><Input value={f.rimpeLegend} onChange={(e) => setF({ ...f, rimpeLegend: e.target.value })} /></Field></div>
        </div>
    );

    const rows: Array<[string, string]> = [
        [tr('Razón social'), f.legalName], [tr('Nombre comercial'), f.tradeName || '—'], [tr('Dirección matriz'), f.matrixAddress || '—'],
        [tr('Obligado a contabilidad'), f.accountingRequired === 'true' ? tr('Sí') : tr('No')],
        [tr('Régimen'), found?.regime ?? '—'], [tr('Estado en el SRI'), found?.status ?? '—'], [tr('Actividad'), found?.activity ?? '—'],
        [tr('Establecimiento'), main ? `${main.code} · ${main.address}` : '—'],
    ];

    return (
        <FormDialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }} title={tr('Nuevo emisor')}
            description={tr('Escribe el RUC: los datos se traen del SRI y solo los confirmas. Se crea en ambiente de pruebas.')}
            submitLabel={tr('Confirmar y crear')} canSubmit={/^\d{13}$/.test(f.taxId) && !!f.legalName.trim() && !!f.matrixAddress.trim()} onSubmit={create}>
            <Field label="RUC"><Input autoFocus value={f.taxId} inputMode="numeric" maxLength={13} onChange={(e) => { setF({ ...empty, taxId: e.target.value.replace(/\D/g, '') }); setFound(null); setEditing(false); }} /></Field>
            {open && <div className="empty:hidden"><TaxpayerLookup identification={f.taxId.length === 13 ? f.taxId : ''} onFound={(t) => {
                setFound(t);
                setF((c) => ({
                    ...c, legalName: t.legalName, tradeName: t.tradeName ?? '', matrixAddress: t.address ?? mainEstablishment(t)?.address ?? '',
                    accountingRequired: t.accountingRequired === null ? c.accountingRequired : String(t.accountingRequired),
                    rimpeLegend: t.regime?.toUpperCase().includes('RIMPE') ? 'CONTRIBUYENTE RÉGIMEN RIMPE' : '',
                }));
                setEditing(!t.address && !mainEstablishment(t));
            }} /></div>}
            {ready && found.status && found.status.toUpperCase() !== 'ACTIVO' && <Alert variant="destructive">{tr('El SRI no registra este RUC como activo.')}</Alert>}
            {ready && !editing && (
                <dl className="grid gap-x-4 gap-y-2 rounded-lg border p-3 sm:grid-cols-[12rem_1fr]">
                    {rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="break-words">{v}</dd></div>)}
                </dl>
            )}
            {ready && !editing && <Button type="button" variant="ghost" size="sm" className="justify-self-start" onClick={() => setEditing(true)}>{tr('Corregir datos')}</Button>}
            {!ready && !editing && f.taxId.length === 13 && <Button type="button" variant="ghost" size="sm" className="justify-self-start" onClick={() => setEditing(true)}>{tr('Ingresar a mano')}</Button>}
            {editing && fields}
        </FormDialog>
    );
}
