import { FileDown } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Field } from '@/components/shared/form-dialog';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/shared/native-select';
import { useApi } from '@/hooks/use-api';
import { api, errorMessage } from '@/lib/api';
import { BULK_TEMPLATE, decodeCsv, readBulk, type BulkInvoice } from '@/lib/bulk';
import { money } from '@/lib/format';
import { downloadText, ecuadorToday, invoiceJson, previewTotals } from '@/lib/invoicing';
import type { EmissionPoint, FiscalDocument, Issuer } from '@/lib/invoicing-types';
import { tr } from '@/i18n/tr';

type Result = { id?: string; error?: string };

async function keyFor(content: string): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(content));
    return `lote-${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** Emite muchas facturas desde una hoja guardada como CSV, una por una con `POST /invoices`. */
export default function BulkInvoices() {
    const issuers = useApi<Issuer[]>('api/v1/issuers');
    const [issuerId, setIssuerId] = useState('');
    const [pointId, setPointId] = useState('');
    const points = useApi<EmissionPoint[]>(issuerId ? `api/v1/issuers/${issuerId}/emission-points` : null);
    const [batch, setBatch] = useState<{ invoices: BulkInvoice[]; errors: string[] } | null>(null);
    const [results, setResults] = useState<Record<string, Result>>({});
    const [busy, setBusy] = useState(false);

    const load = async (file: File) => {
        setResults({});
        if (file.size > 1_000_000) { setBatch({ invoices: [], errors: [tr('El archivo admite hasta 1 MB.')] }); return; }
        const text = decodeCsv(await file.arrayBuffer());
        const parsed = readBulk(text);
        if (parsed.invoices.length > 500) parsed.errors.push(tr('Máximo 500 facturas por archivo.'));
        setBatch(parsed);
    };

    const emit = async () => {
        if (!batch) return;
        setBusy(true);
        for (const invoice of batch.invoices) {
            const totals = previewTotals(invoice.lines);
            if (!totals) { setResults((r) => ({ ...r, [invoice.ref]: { error: tr('Valores no válidos') } })); continue; }
            const issueDate = ecuadorToday();
            const body = invoiceJson({ emissionPointId: pointId, issueDate, buyer: invoice.buyer, lines: invoice.lines, payments: [{ method: invoice.method, total: totals.total }] });
            try {
                // La clave sale del contenido y la fecha: repetir o corregir el archivo el mismo día no duplica las ya emitidas.
                const doc = await api.postIdempotentRaw<FiscalDocument>('api/v1/invoices', body, await keyFor(JSON.stringify([invoice.ref, body])));
                setResults((r) => ({ ...r, [invoice.ref]: { id: doc.id } }));
            } catch (e) {
                setResults((r) => ({ ...r, [invoice.ref]: { error: errorMessage(e) } }));
            }
        }
        setBusy(false);
    };

    const done = Object.values(results).filter((r) => r.id).length;
    const failed = Object.values(results).filter((r) => r.error).length;
    const activePoints = (points.data ?? []).filter((p) => p.active);

    return (
        <>
            <PageHeader title={tr('Emisión masiva')} description={tr('Llena la plantilla en Excel y guárdala como CSV. Las filas con el mismo número en «factura» salen en una sola factura. Si algo falla, corrige y vuelve a subirlo el mismo día: las ya emitidas no se repiten.')}
                actions={<Button variant="outline" onClick={() => downloadText('\uFEFF' + BULK_TEMPLATE, 'facturas.csv', 'text/csv;charset=utf-8')}><FileDown />{tr('Plantilla')}</Button>} />
            <QueryState loading={issuers.loading} error={issuers.error} onRetry={issuers.reload}>
                <Card><CardContent className="grid gap-3 md:grid-cols-3">
                    <Field label={tr('Emisor')}><NativeSelect value={issuerId} disabled={busy} onChange={(e) => { setIssuerId(e.target.value); setPointId(''); }}><option value="">{tr('Selecciona…')}</option>{(issuers.data ?? []).map((i) => <option key={i.id} value={i.id}>{i.taxId} · {i.legalName}</option>)}</NativeSelect></Field>
                    <Field label={tr('Punto de emisión')}><NativeSelect value={pointId} disabled={busy} onChange={(e) => setPointId(e.target.value)}><option value="">{tr('Selecciona…')}</option>{activePoints.map((p) => <option key={p.id} value={p.id}>{p.establishmentCode}-{p.code}</option>)}</NativeSelect></Field>
                    <Field label={tr('Archivo CSV')}><Input type="file" accept=".csv,text/csv" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void load(f); }} /></Field>
                </CardContent></Card>
            </QueryState>
            {!!batch?.errors.length && <Alert variant="destructive"><ul>{batch.errors.slice(0, 20).map((e) => <li key={e}>{e}</li>)}</ul></Alert>}
            {!!batch?.invoices.length && <Card><CardContent className="grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>{batch.invoices.length}{' '}{tr('facturas')}{done || failed ? ` · ${tr('{d} emitidas · {f} con error', { d: done, f: failed })}` : ''}</span>
                    <Button disabled={busy || !pointId || batch.errors.length > 0} onClick={() => void emit()}>{busy ? tr('Emitiendo…') : tr('Emitir todas')}</Button>
                </div>
                <div className="max-h-96 divide-y overflow-y-auto rounded border">
                    {batch.invoices.map((i) => (
                        <div key={i.ref} className="flex flex-wrap items-center justify-between gap-2 p-2 text-sm">
                            <span>{i.ref} · {i.buyer.name}</span>
                            <span className="flex items-center gap-3">
                                {money(previewTotals(i.lines)?.total)}
                                {results[i.ref]?.id && <Link className="underline" to={`/documents/${results[i.ref].id}`}>{tr('Ver')}</Link>}
                                {results[i.ref]?.error && <span className="text-destructive">{results[i.ref].error}</span>}
                            </span>
                        </div>
                    ))}
                </div>
            </CardContent></Card>}
        </>
    );
}
