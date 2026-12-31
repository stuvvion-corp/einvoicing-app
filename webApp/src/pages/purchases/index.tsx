import type { ColumnDef } from '@tanstack/react-table';
import { Braces, FileCode, FileDown, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Field } from '@/components/shared/form-dialog';
import { useIssuerMonth } from '@/components/shared/issuer-month';
import { NativeSelect } from '@/components/shared/native-select';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { DataTable } from '@/components/table/datatable';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useApi } from '@/hooks/use-api';
import { useSriConsult } from '@/hooks/use-sri-consult';
import { api, errorMessage } from '@/lib/api';
import { date, money } from '@/lib/format';
import { DOCUMENT_TYPES, downloadBinary } from '@/lib/invoicing';
import { tr } from '@/i18n/tr';

type Received = { id: string; accessKey: string; type: string; supplierId: string; supplierName: string; number: string; issueDate: string; total: number; supportCode: string };
type Imported = { imported: boolean; number: string | null; supplier: string | null; pending?: boolean };
type Pending = { accessKey: string; status: 'PENDING' | 'DOWNLOADING' | 'FAILED'; attempts: number; nextAttemptAt: string; lastError: string | null };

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
    const queue = useApi<Pending[]>(filter.issuerId ? `api/v1/purchases/pending?issuerId=${filter.issuerId}` : null);
    const waiting = queue.data?.filter((p) => p.status !== 'FAILED').length ?? 0;
    useEffect(() => {
        if (!waiting) return;
        const timer = window.setInterval(() => { void queue.reload(); void list.reload(); }, 15_000);
        return () => window.clearInterval(timer);
    }, [waiting, filter.query]);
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
                line = r.pending ? `${item.label}: ${tr('en cola, se descargará cuando el SRI responda')}` : r.imported ? `${item.label}: ${tr('importado {n} de {s}', { n: r.number ?? '', s: r.supplier ?? '' })}` : `${item.label}: ${tr('ya estaba')}`;
            } catch (e) { line = `${item.label}: ${errorMessage(e)}`; }
            setLog((l) => [...l, line]);
        }
        setBusy(false);
        await Promise.all([list.reload(), queue.reload()]);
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

    const fromFiles = async (files: File[]) => {
        const xml = files.filter((f) => !f.name.toLowerCase().endsWith('.txt'));
        const reports = await Promise.all(files.filter((f) => !xml.includes(f)).map((f) => f.text()));
        const items = [...xml.map((f) => ({ label: f.name, body: async () => ({ xml: await f.text() }) })), ...(reports.length ? byKeys(reports.join('\n')) : [])];
        if (xml.length) { setError(null); await importAll(items); } else importKeys(items as ReturnType<typeof byKeys>);
    };

    const sri = useSriConsult((summary) => {
        setLog([summary]);
        void list.reload();
        void queue.reload();
    }, setError);
    /** Con una clave de acceso escrita trae ese comprobante; sin ella consulta en el SRI los del mes. */
    const consult = () => {
        if (keys.trim()) { if (importKeys(byKeys(keys))) setKeys(''); return; }
        if (!filter.month) return;
        setError(null);
        setLog([]);
        const [year, month] = filter.month.split('-').map(Number);
        void sri.consult(filter.issuerId, year, month);
    };

    /** Claves que envía la extensión STUVVION SRI: se importan con la sesión de esta página. */
    useEffect(() => {
        const listen = async (e: MessageEvent) => {
            if (e.source !== window || e.origin !== window.location.origin || e.data?.type !== 'stuvvion:import' || !filter.issuerId) return;
            const result = { imported: 0, queued: 0, failed: 0 };
            setError(null);
            for (const accessKey of e.data.keys as string[]) {
                try {
                    const r = await api.post<Imported>('api/v1/purchases', { issuerId: filter.issuerId, accessKey });
                    if (r.pending) result.queued++; else result.imported++;
                } catch {
                    result.failed++;
                }
            }
            window.postMessage({ type: 'stuvvion:result', id: e.data.id, result }, window.location.origin);
            setLog([`SRI: ${result.imported} OK, ${result.queued} ${tr('pendiente')}, ${result.failed} error`]);
            await Promise.all([list.reload(), queue.reload()]);
        };
        window.addEventListener('message', listen);
        return () => window.removeEventListener('message', listen);
    }, [filter.issuerId, filter.query]);

    const change = async (id: string, supportCode: string) => {
        setError(null);
        try { await api.put(`api/v1/purchases/${id}`, { supportCode }); await list.reload(); }
        catch (e) { setError(errorMessage(e)); }
    };

    const download = async (r: Received, path: string, extension: string, type: string) => {
        setError(null);
        try { await downloadBinary(`api/v1/purchases/${r.id}/${path}`, `${r.accessKey}.${extension}`, type); }
        catch (e) { setError(errorMessage(e)); }
    };

    const columns: ColumnDef<Received>[] = [
        { header: tr('Proveedor'), cell: ({ row: { original: r } }) => <div className="grid min-w-52 whitespace-normal"><span className="font-medium">{r.supplierName}</span><span className="text-muted-foreground">{r.supplierId}</span></div> },
        { header: tr('Comprobante'), cell: ({ row: { original: r } }) => <div className="grid whitespace-nowrap"><span>{DOCUMENT_TYPES[r.type] ?? r.type} {r.number}</span><span className="text-muted-foreground">{date(r.issueDate)}</span></div> },
        { header: tr('Total'), cell: ({ row: { original: r } }) => money(r.total), meta: { className: 'text-right' } },
        {
            header: tr('Sustento'),
            cell: ({ row: { original: r } }) => r.type !== '07' && <NativeSelect className="w-40" aria-label={tr('Sustento')} value={r.supportCode} onChange={(e) => void change(r.id, e.target.value)}>
                {Object.entries(SUPPORT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </NativeSelect>,
        },
        {
            id: 'actions', header: tr('Descargar'), meta: { className: 'text-right' },
            cell: ({ row: { original: r } }) => (
                <div className="flex justify-end gap-1">
                    <Button size="sm" variant="outline" onClick={() => void download(r, 'xml', 'xml', 'application/xml')}><FileCode />XML</Button>
                    <Button size="sm" variant="outline" onClick={() => void download(r, 'ride.pdf', 'pdf', 'application/pdf')}><FileDown />RIDE/PDF</Button>
                    <Button size="sm" variant="outline" onClick={() => void download(r, 'json', 'json', 'application/json')}><Braces />JSON</Button>
                    <Button size="icon" variant="ghost" aria-label={tr('Eliminar')} onClick={() => setRemoving(r)}><Trash2 /></Button>
                </div>
            ),
        },
    ];

    return (
        <>
            <PageHeader title={tr('Compras recibidas')} description={tr('Consulta en el SRI los comprobantes del mes, escribe una clave de acceso o sube el reporte .txt o los XML.')} />
            <Card><CardContent className="grid gap-3">
                <div className="grid gap-3 md:grid-cols-3">
                    {filter.fields}
                    <Field label={tr('Reporte del SRI (.txt) o archivos XML')}><Input type="file" accept=".xml,.txt,text/xml,application/xml,text/plain" multiple disabled={busy || !filter.issuerId}
                                                                                      onChange={(e) => {
                                                                                          const files = [...(e.target.files ?? [])];
                                                                                          e.target.value = '';
                                                                                          void fromFiles(files);
                                                                                      }} /></Field>
                </div>
                <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); consult(); }}>
                    <div className="grow">
                        <Field label={tr('Clave de acceso')}><Input value={keys} inputMode="numeric" placeholder={tr('Vacía: consulta todo el mes en el SRI')} onChange={(e) => setKeys(e.target.value)} /></Field>
                    </div>
                    <Button type="submit" disabled={busy || sri.consulting || !filter.issuerId || (!keys.trim() && !filter.month)}>
                        {sri.consulting ? tr('Consultando en el SRI…') : busy ? tr('Importando…') : tr('Consultar')}
                    </Button>
                </form>
            </CardContent></Card>
            {error && <Alert variant="destructive">{error}</Alert>}
            {log.length > 0 && <Alert><ul className="max-h-40 overflow-y-auto">{log.map((l, i) => <li key={i}>{l}</li>)}</ul></Alert>}
            {!!queue.data?.length && <Alert><ul className="max-h-40 overflow-y-auto">{queue.data.map((p) => <li key={p.accessKey}>
                …{p.accessKey.slice(-10)}: {p.status === 'FAILED' ? tr('no se pudo descargar') : tr('pendiente')}{p.lastError ? ` (${p.lastError})` : ''}
            </li>)}</ul></Alert>}
            {filter.query && <QueryState loading={list.loading && !list.data} error={list.error} onRetry={list.reload}>
                <DataTable columns={columns} data={list.data ?? []} emptyState={tr('No hay comprobantes recibidos este mes.')} />
            </QueryState>}
            <ConfirmDialog open={!!removing} onOpenChange={(o) => { if (!o) setRemoving(null); }} title={tr('Quitar comprobante')}
                           description={tr('{n} dejará de contar en los reportes. Puedes volver a importarlo.', { n: removing?.number ?? '' })} confirmLabel={tr('Quitar')} destructive
                           onConfirm={async () => { if (removing) { await api.del(`api/v1/purchases/${removing.id}`); await list.reload(); } }} />
        </>
    );
}