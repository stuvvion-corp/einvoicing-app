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
import { useSriConsult } from '@/hooks/use-sri-consult';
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

    /** El portal del SRI entrega un reporte de texto con los recibidos: de él, o de lo pegado, se toman las claves de 49 dígitos. */
    const byKeys = (text: string) => [...new Set(text.match(/(?<!\d)\d{49}(?!\d)/g) ?? [])]
        .map((k) => ({ label: `…${k.slice(-10)}`, body: async () => ({ accessKey: k }) }));

    const importKeys = (items: ReturnType<typeof byKeys>) => {
        if (!items.length) { setError(tr('No encontré claves de acceso de 49 dígitos.')); return false; }
        setError(null);
        void importAll(items.slice(0, 500));
        return true;
    };

    const fromKeys = () => { if (importKeys(byKeys(keys))) setKeys(''); };

    const fromFiles = async (files: File[]) => {
        const xml = files.filter((f) => !f.name.toLowerCase().endsWith('.txt'));
        const reports = await Promise.all(files.filter((f) => !xml.includes(f)).map((f) => f.text()));
        const items = [...xml.map((f) => ({ label: f.name, body: async () => ({ xml: await f.text() }) })), ...(reports.length ? byKeys(reports.join('\n')) : [])];
        if (xml.length) { setError(null); await importAll(items); } else importKeys(items as ReturnType<typeof byKeys>);
    };

    const ruc = filter.issuers.data?.find((i) => i.id === filter.issuerId)?.taxId;
    const sri = useSriConsult((found) => {
        if (!found.length) setLog([tr('El SRI no tiene comprobantes recibidos en ese mes.')]);
        else importKeys(byKeys(found.join('\n')));
    }, setError);
    const consult = () => {
        if (!ruc || !filter.month) return;
        setError(null);
        setLog([]);
        const [year, month] = filter.month.split('-').map(Number);
        sri.consult(ruc, year, month);
    };

    const change = async (id: string, supportCode: string) => {
        setError(null);
        try { await api.put(`api/v1/purchases/${id}`, { supportCode }); await list.reload(); }
        catch (e) { setError(errorMessage(e)); }
    };

    return (
        <>
            <PageHeader title={tr('Compras recibidas')} description={tr('En SRI en línea consulta tus comprobantes recibidos, descarga el reporte y súbelo aquí: traemos cada comprobante. También puedes subir XML o pegar claves de acceso.')} />
            <Card><CardContent className="grid gap-3 md:grid-cols-2">
                {filter.fields}
                <div className="grid gap-1 md:col-span-2">
                    <Button className="justify-self-start" disabled={!sri.installed || sri.consulting || busy || !filter.issuerId || !filter.month} onClick={consult}>
                        {sri.consulting ? tr('Consultando en el SRI…') : tr('Consultar en el SRI')}
                    </Button>
                    {!sri.installed && <p className="text-sm text-muted-foreground">{tr('Para consultar sin descargar archivos, instala la extensión «STUVVION · Consultar SRI» en Chrome o Edge y recarga la página.')}</p>}
                </div>
                <Field label={tr('Reporte del SRI (.txt) o archivos XML')}><Input type="file" accept=".xml,.txt,text/xml,application/xml,text/plain" multiple disabled={busy || !filter.issuerId}
                    onChange={(e) => {
                        const files = [...(e.target.files ?? [])];
                        e.target.value = '';
                        void fromFiles(files);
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
