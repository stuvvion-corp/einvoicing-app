import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Field } from '@/components/shared/form-dialog';
import { useIssuerMonth } from '@/components/shared/issuer-month';
import { NativeSelect } from '@/components/shared/native-select';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useApi } from '@/hooks/use-api';
import { api, errorMessage } from '@/lib/api';
import { date, money } from '@/lib/format';
import { DOCUMENT_TYPES } from '@/lib/invoicing';
import { tr } from '@/i18n/tr';

type Received = { id: string; accessKey: string; type: string; supplierId: string; supplierName: string; number: string; issueDate: string; total: number; supportCode: string };
type Imported = { imported: boolean; number: string | null; supplier: string | null };

/** Sustentos más usados del catálogo del ATS (tabla 5). */
const SUPPORT: Record<string, string> = {
    '01': tr('01 · Crédito tributario de IVA'), '02': tr('02 · Costo o gasto para Renta'), '03': tr('03 · Activo fijo con crédito tributario'),
    '04': tr('04 · Activo fijo, costo o gasto'), '05': tr('05 · Viáticos y alimentación'), '06': tr('06 · Inventario con crédito tributario'),
    '07': '07 · Inventario, costo o gasto', '00': tr('00 · Casos especiales'),
};

/** Comprobantes recibidos: se importan desde el XML o con la clave de acceso, y alimentan reportes y ATS. */
export default function Purchases() {
    const filter = useIssuerMonth();
    const list = useApi<Received[]>(filter.query ? `api/v1/purchases?${filter.query}` : null);
    const [keys, setKeys] = useState('');
    const [busy, setBusy] = useState(false);
    const [log, setLog] = useState<string[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [removing, setRemoving] = useState<Received | null>(null);

    const importAll = async (items: { label: string; body: () => Promise<{ xml: string } | { accessKey: string }> }[]) => {
        setBusy(true);
        setLog([]);
        for (const item of items) {
            let line: string;
            try {
                const r = await api.post<Imported>('api/v1/purchases', { issuerId: filter.issuerId, ...(await item.body()) });
                line = r.imported ? `${item.label}: ${tr('importado {n} de {s}', { n: r.number ?? '', s: r.supplier ?? '' })}` : `${item.label}: ${tr('ya estaba')}`;
            } catch (e) { line = `${item.label}: ${errorMessage(e)}`; }
            setLog((l) => [...l, line]);
        }
        setBusy(false);
        await list.reload();
    };

    const fromKeys = () => {
        // Sirve también pegar el listado de texto que descarga el portal del SRI: se toman las claves de 49 dígitos.
        const found = [...new Set(keys.match(/(?<!\d)\d{49}(?!\d)/g) ?? [])].slice(0, 500);
        if (!found.length) { setError(tr('No encontré claves de acceso de 49 dígitos.')); return; }
        setError(null);
        setKeys('');
        void importAll(found.map((k) => ({ label: `…${k.slice(-10)}`, body: async () => ({ accessKey: k }) })));
    };

    const change = async (id: string, supportCode: string) => {
        setError(null);
        try { await api.put(`api/v1/purchases/${id}`, { supportCode }); await list.reload(); }
        catch (e) { setError(errorMessage(e)); }
    };

    return (
        <>
            <PageHeader title={tr('Compras recibidas')} description={tr('Sube los XML de tus proveedores o pega las claves de acceso. Las retenciones que te hicieron también se importan aquí.')} />
            <Card><CardContent className="grid gap-3 md:grid-cols-2">
                {filter.fields}
                <Field label={tr('Archivos XML')}><Input type="file" accept=".xml,text/xml,application/xml" multiple disabled={busy || !filter.issuerId}
                    onChange={(e) => {
                        const files = [...(e.target.files ?? [])];
                        e.target.value = '';
                        void importAll(files.map((f) => ({ label: f.name, body: async () => ({ xml: await f.text() }) })));
                    }} /></Field>
                <Field label={tr('Claves de acceso')}>
                    <div className="flex gap-2">
                        <textarea className="min-h-9 w-full rounded-md border bg-background px-3 py-2 text-sm" rows={1} value={keys} onChange={(e) => setKeys(e.target.value)} />
                        <Button disabled={busy || !filter.issuerId || !keys.trim()} onClick={fromKeys}>{busy ? tr('Importando…') : tr('Traer del SRI')}</Button>
                    </div>
                </Field>
            </CardContent></Card>
            {error && <Alert variant="destructive">{error}</Alert>}
            {log.length > 0 && <Alert><ul className="max-h-40 overflow-y-auto">{log.map((l, i) => <li key={i}>{l}</li>)}</ul></Alert>}
            {filter.query && <QueryState loading={list.loading && !list.data} error={list.error} onRetry={list.reload}>
                <Card><CardContent className="divide-y">
                    {list.data?.length === 0 && <p className="py-2 text-sm text-muted-foreground">{tr('No hay comprobantes recibidos este mes.')}</p>}
                    {(list.data ?? []).map((r) => (
                        <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                            <div className="grid">
                                <span className="font-medium">{r.supplierName}</span>
                                <span className="text-muted-foreground">{DOCUMENT_TYPES[r.type] ?? r.type} {r.number} · {date(r.issueDate)} · {money(r.total)}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                {r.type !== '07' && <NativeSelect aria-label={tr('Sustento')} value={r.supportCode} onChange={(e) => void change(r.id, e.target.value)}>
                                    {Object.entries(SUPPORT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                </NativeSelect>}
                                <Button size="icon" variant="ghost" aria-label={tr('Eliminar')} onClick={() => setRemoving(r)}><Trash2 /></Button>
                            </div>
                        </div>
                    ))}
                </CardContent></Card>
            </QueryState>}
            <ConfirmDialog open={!!removing} onOpenChange={(o) => { if (!o) setRemoving(null); }} title={tr('Quitar comprobante')}
                description={tr('{n} dejará de contar en los reportes. Puedes volver a importarlo.', { n: removing?.number ?? '' })} confirmLabel={tr('Quitar')} destructive
                onConfirm={async () => { if (removing) { await api.del(`api/v1/purchases/${removing.id}`); await list.reload(); } }} />
        </>
    );
}
