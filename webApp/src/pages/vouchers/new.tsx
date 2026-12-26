import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Field } from '@/components/shared/form-dialog';
import { NativeSelect } from '@/components/shared/native-select';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { TaxpayerLookup } from '@/components/shared/taxpayer-lookup';
import { useApi } from '@/hooks/use-api';
import { api, errorMessage } from '@/lib/api';
import { money, newIdempotencyKey } from '@/lib/format';
import { BUYER_ID_TYPES, DECIMAL, PAYMENT_METHODS, VAT_RATES, ecuadorToday, previewTotals } from '@/lib/invoicing';
import type { DocumentRow, DocumentSearchPage, EmissionPoint, FiscalDocument, InvoiceLine, Issuer } from '@/lib/invoicing-types';
import { blankGuide, GuideForm, guidePayload } from './guide-form';
import { decimalsAsNumbers, supportFromAccessKey, withheld, VAT_PERCENT_CODES } from '@/lib/vouchers';
import { tr } from '@/i18n/tr';

type Kind = 'credit-notes' | 'debit-notes' | 'withholdings' | 'dispatch-guides' | 'purchase-settlements';
const TITLES: Record<Kind, string> = { 'credit-notes': tr('Nota de crédito'), 'debit-notes': tr('Nota de débito'), withholdings: tr('Comprobante de retención'), 'dispatch-guides': tr('Guía de remisión'), 'purchase-settlements': tr('Liquidación de compra') };
const isNote = (k: Kind) => k === 'credit-notes' || k === 'debit-notes';
const blankLine = (): InvoiceLine => ({ mainCode: '', description: '', quantity: '1', unitPrice: '', discount: '0', vat: 'FIFTEEN' });
const blankRetention = () => ({ taxCode: '1', withholdingCode: '', base: '', percent: '' });
const positive = (v: string) => DECIMAL.test(v) && Number(v) > 0;

/**
 * Comprobantes derivados (`/credit-notes`, `/debit-notes`, `/withholdings`). El servidor recalcula los montos y valida;
 * la clave de idempotencia se conserva mientras el contenido no cambie.
 */
export default function NewVoucher() {
    const navigate = useNavigate();
    const issuers = useApi<Issuer[]>('api/v1/issuers');
    const [search, setSearch] = useSearchParams();
    const requested = search.get('type') ?? '';
    const kind: Kind = requested in TITLES ? requested as Kind : 'credit-notes';
    const [issuerId, setIssuerId] = useState('');
    const points = useApi<EmissionPoint[]>(issuerId ? `api/v1/issuers/${encodeURIComponent(issuerId)}/emission-points` : null);
    const [pointId, setPointId] = useState('');
    // Notas: factura que se modifica.
    const [invoice, setInvoice] = useState<DocumentRow | null>(null);
    const [picking, setPicking] = useState(false);
    const [reason, setReason] = useState('');
    const [lines, setLines] = useState<InvoiceLine[]>([blankLine()]);
    const [amount, setAmount] = useState('');
    const [vat, setVat] = useState('FIFTEEN');
    const [method, setMethod] = useState('01');
    // Retención.
    const [subject, setSubject] = useState({ idType: '04', id: '', name: '' });
    const [sustento, setSustento] = useState({ supportCode: '01', docNumber: '', issueDate: ecuadorToday(), subtotal: '', vat: 'FIFTEEN' });
    const [retentions, setRetentions] = useState([blankRetention()]);
    // Guía de remisión y liquidación de compra.
    const [guide, setGuide] = useState(blankGuide);
    const [supplier, setSupplier] = useState({ idType: '05', id: '', name: '', address: '', email: '' });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const attempt = useRef<{ body: string; key: string } | null>(null);
    useEffect(() => { setError(null); }, [kind]);

    const activePoints = (points.data ?? []).filter((p) => p.active);
    useEffect(() => { if (!issuerId && issuers.data?.length === 1) setIssuerId(issuers.data[0].id); }, [issuers.data, issuerId]);
    useEffect(() => { if (!pointId && activePoints.length === 1) setPointId(activePoints[0].id); // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [points.data, pointId]);

    const support = invoice ? supportFromAccessKey(invoice.accessKey) : null;
    const debit = positive(amount) ? previewTotals([{ ...blankLine(), unitPrice: amount, vat }]) : null;
    const retained = positive(sustento.subtotal) ? previewTotals([{ ...blankLine(), unitPrice: sustento.subtotal, vat: sustento.vat }]) : null;
    const linesValid = lines.every((l) => l.mainCode.trim() && l.description.trim() && positive(l.quantity) && DECIMAL.test(l.unitPrice) && DECIMAL.test(l.discount || '0'));
    const docNumber = sustento.docNumber.replace(/\D/g, '');

    const data = (): unknown => {
        const issueDate = ecuadorToday();
        if (kind === 'withholdings') {
            if (!retained || !subject.id.trim() || !subject.name.trim() || docNumber.length !== 15) return null;
            if (!retentions.every((r) => r.withholdingCode.trim() && positive(r.base) && DECIMAL.test(r.percent))) return null;
            const [year, month] = issueDate.split('-');
            return {
                issueDate, subjectIdType: subject.idType, subjectId: subject.id.trim(), subjectName: subject.name.trim(), fiscalPeriod: `${month}/${year}`,
                supports: [{
                    supportCode: sustento.supportCode, docCode: '01', docNumber, issueDate: sustento.issueDate,
                    totalWithoutTaxes: retained.subtotal, total: retained.total,
                    taxes: [{ taxCode: '2', percentCode: VAT_PERCENT_CODES[sustento.vat].code, base: retained.subtotal, rate: VAT_PERCENT_CODES[sustento.vat].rate, amount: retained.taxes[0]?.amount ?? '0.00' }],
                    withholdings: retentions.map((r) => ({ ...r, withholdingCode: r.withholdingCode.trim() })),
                    paymentMethod: method,
                }],
            };
        }
        if (kind === 'dispatch-guides') return guidePayload(guide, issueDate);
        if (kind === 'purchase-settlements') {
            const totals = linesValid ? previewTotals(lines) : null;
            if (!totals || !supplier.id.trim() || !supplier.name.trim()) return null;
            return {
                issueDate,
                supplier: { idType: supplier.idType, id: supplier.id.trim(), name: supplier.name.trim(), address: supplier.address.trim() || null, email: supplier.email.trim() || null },
                lines: lines.map((l) => ({ ...l, mainCode: l.mainCode.trim(), description: l.description.trim(), discount: l.discount || '0' })),
                payments: [{ method, total: totals.total }],
            };
        }
        if (!invoice || !support) return null;
        const buyer = { idType: invoice.buyerIdType, id: invoice.buyerId, name: invoice.buyerName };
        if (kind === 'credit-notes') {
            if (!reason.trim() || !linesValid) return null;
            return { issueDate, buyer, support, reason: reason.trim(), lines: lines.map((l) => ({ ...l, mainCode: l.mainCode.trim(), description: l.description.trim(), discount: l.discount || '0' })) };
        }
        if (!reason.trim() || !debit) return null;
        return { issueDate, buyer, support, reasons: [{ reason: reason.trim(), amount }], vat, payments: [{ method, total: debit.total }] };
    };

    const payload = data();
    const emit = async () => {
        if (!payload || !pointId || busy) return;
        const body = decimalsAsNumbers({ emissionPointId: pointId, data: payload });
        const key = attempt.current?.body === kind + body ? attempt.current.key : newIdempotencyKey();
        attempt.current = { body: kind + body, key };
        setBusy(true); setError(null);
        try {
            const doc = await api.postIdempotentRaw<FiscalDocument>(`api/v1/${kind}`, body, key);
            attempt.current = null;
            navigate(`/documents/${doc.id}`);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };

    const setLine = (i: number, patch: Partial<InvoiceLine>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
    const setRetention = (i: number, patch: Partial<ReturnType<typeof blankRetention>>) => setRetentions(retentions.map((r, j) => (j === i ? { ...r, ...patch } : r)));
    const vatSelect = (value: string, onChange: (v: string) => void) => (
        <NativeSelect value={value} onChange={(e) => onChange(e.target.value)}>{Object.entries(VAT_RATES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect>
    );
    const paymentSelect = (
        <Field label={tr('Forma de pago')}><NativeSelect value={method} onChange={(e) => setMethod(e.target.value)}>{Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{k} · {v}</option>)}</NativeSelect></Field>
    );

    return (
        <>
            <PageHeader title={TITLES[kind]} description={kind === 'purchase-settlements' && linesValid ? `Total ${money(previewTotals(lines)?.total)}` : undefined} />
            <QueryState loading={issuers.loading} error={issuers.error} onRetry={issuers.reload}>
                {issuers.data?.length === 0 ? <Alert>{tr('Registre un emisor en Emisores antes de emitir.')}</Alert> : <div className="grid gap-4">
                    <Card>
                        <CardContent className="grid gap-3 md:grid-cols-3">
                            <Field label={tr('Tipo')}><NativeSelect value={kind} onChange={(e) => { setSearch({ type: e.target.value }, { replace: true }); }}>{Object.entries(TITLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect></Field>
                            <Field label={tr('Emisor')}><NativeSelect value={issuerId} onChange={(e) => { setIssuerId(e.target.value); setPointId(''); }}><option value="">{tr('Selecciona…')}</option>{(issuers.data ?? []).map((i) => <option key={i.id} value={i.id}>{i.taxId} · {i.legalName}</option>)}</NativeSelect></Field>
                            <Field label={tr('Punto de emisión')}><NativeSelect value={pointId} onChange={(e) => setPointId(e.target.value)}><option value="">{tr('Selecciona…')}</option>{activePoints.map((p) => <option key={p.id} value={p.id}>{p.establishmentCode}-{p.code}</option>)}</NativeSelect></Field>
                        </CardContent>
                    </Card>

                    {isNote(kind) && <Card>
                        <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-sm">{tr('Factura que se modifica')}</CardTitle><Button size="sm" variant="outline" onClick={() => setPicking(true)}>{tr('Elegir factura')}</Button></CardHeader>
                        <CardContent className="grid gap-3 text-sm">
                            {invoice && support ? <p><span className="font-medium">{support.number}</span> · {invoice.buyerName} ({invoice.buyerId}) · {money(invoice.total)}</p> : <p className="text-muted-foreground">{tr('Solo facturas autorizadas por el SRI.')}</p>}
                            <Field label={tr('Motivo')}><Input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} /></Field>
                        </CardContent>
                    </Card>}

                    {kind === 'dispatch-guides' && <GuideForm value={guide} onChange={setGuide} />}

                    {kind === 'purchase-settlements' && <Card>
                        <CardHeader><CardTitle className="text-sm">{tr('Proveedor')}</CardTitle></CardHeader>
                        <CardContent className="grid gap-3 md:grid-cols-3">
                            <Field label={tr('Tipo de identificación')}><NativeSelect value={supplier.idType} onChange={(e) => setSupplier({ ...supplier, idType: e.target.value })}>{Object.entries(BUYER_ID_TYPES).filter(([k]) => k !== '07').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect></Field>
                            <Field label={tr('Identificación')}><Input value={supplier.id} maxLength={20} onChange={(e) => setSupplier({ ...supplier, id: e.target.value.trim() })} /></Field>
                            <Field label={tr('Nombres o razón social')}><Input value={supplier.name} maxLength={300} onChange={(e) => setSupplier({ ...supplier, name: e.target.value })} /></Field>
                            <div className="empty:hidden md:col-span-3"><TaxpayerLookup identification={supplier.id} onFound={(t) => setSupplier((c) => ({ ...c, name: t.legalName, address: t.address ?? c.address }))} /></div>
                            <Field label={tr('Dirección')}><Input value={supplier.address} maxLength={300} onChange={(e) => setSupplier({ ...supplier, address: e.target.value })} /></Field>
                            <Field label={tr('Correo (opcional)')}><Input type="email" value={supplier.email} maxLength={300} onChange={(e) => setSupplier({ ...supplier, email: e.target.value.trim() })} /></Field>
                            {paymentSelect}
                        </CardContent>
                    </Card>}

                    {(kind === 'credit-notes' || kind === 'purchase-settlements') && <Card>
                        <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-sm">{kind === 'credit-notes' ? tr('Detalle a acreditar') : tr('Detalle de la compra')}</CardTitle><Button size="sm" variant="outline" onClick={() => setLines([...lines, blankLine()])}><Plus />{tr('Línea')}</Button></CardHeader>
                        <CardContent className="grid gap-3">
                            {lines.map((l, i) => (
                                <div key={i} className="grid gap-2 rounded border p-3 md:grid-cols-12">
                                    <div className="md:col-span-2"><Field label={tr('Código')}><Input value={l.mainCode} maxLength={25} onChange={(e) => setLine(i, { mainCode: e.target.value })} /></Field></div>
                                    <div className="md:col-span-4"><Field label={tr('Descripción')}><Input value={l.description} maxLength={300} onChange={(e) => setLine(i, { description: e.target.value })} /></Field></div>
                                    <div className="md:col-span-1"><Field label={tr('Cant.')}><Input inputMode="decimal" value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value.trim() })} /></Field></div>
                                    <div className="md:col-span-2"><Field label={tr('Precio')}><Input inputMode="decimal" value={l.unitPrice} onChange={(e) => setLine(i, { unitPrice: e.target.value.trim() })} /></Field></div>
                                    <div className="md:col-span-1"><Field label={tr('Desc.')}><Input inputMode="decimal" value={l.discount} onChange={(e) => setLine(i, { discount: e.target.value.trim() })} /></Field></div>
                                    <div className="md:col-span-2 flex items-end gap-1">
                                        <Field label={tr('IVA')}>{vatSelect(l.vat, (v) => setLine(i, { vat: v }))}</Field>
                                        {lines.length > 1 && <Button size="icon" variant="ghost" aria-label={tr('Quitar línea')} onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 /></Button>}
                                    </div>
                                </div>
                            ))}
                            <p className="text-right text-sm font-semibold">{tr('Total:')}{' '}{money(previewTotals(lines)?.total)}</p>
                        </CardContent>
                    </Card>}

                    {kind === 'debit-notes' && <Card>
                        <CardHeader><CardTitle className="text-sm">{tr('Cargo adicional')}</CardTitle></CardHeader>
                        <CardContent className="grid gap-3 md:grid-cols-3">
                            <Field label={tr('Valor sin IVA')}><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.trim())} /></Field>
                            <Field label={tr('IVA')}>{vatSelect(vat, setVat)}</Field>
                            {paymentSelect}
                            <p className="text-right text-sm font-semibold md:col-span-3">{tr('Total:')}{' '}{money(debit?.total)}</p>
                        </CardContent>
                    </Card>}

                    {kind === 'withholdings' && <>
                        <Card>
                            <CardHeader><CardTitle className="text-sm">{tr('Proveedor y documento sustento')}</CardTitle></CardHeader>
                            <CardContent className="grid gap-3 md:grid-cols-3">
                                <Field label={tr('Tipo de identificación')}><NativeSelect value={subject.idType} onChange={(e) => setSubject({ ...subject, idType: e.target.value })}>{Object.entries(BUYER_ID_TYPES).filter(([k]) => k !== '07').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect></Field>
                                <Field label={tr('Identificación')}><Input value={subject.id} maxLength={20} onChange={(e) => setSubject({ ...subject, id: e.target.value.trim() })} /></Field>
                                <Field label={tr('Razón social')}><Input value={subject.name} maxLength={300} onChange={(e) => setSubject({ ...subject, name: e.target.value })} /></Field>
                                <Field label={tr('Número de factura (15 dígitos)')}><Input value={sustento.docNumber} placeholder="001-001-000000001" maxLength={17} onChange={(e) => setSustento({ ...sustento, docNumber: e.target.value })} /></Field>
                                <Field label={tr('Fecha de la factura')}><Input type="date" value={sustento.issueDate} onChange={(e) => setSustento({ ...sustento, issueDate: e.target.value })} /></Field>
                                <Field label={tr('Código de sustento (Tabla 5)')}><Input value={sustento.supportCode} maxLength={2} inputMode="numeric" onChange={(e) => setSustento({ ...sustento, supportCode: e.target.value.replace(/\D/g, '') })} /></Field>
                                <Field label={tr('Subtotal sin IVA')}><Input inputMode="decimal" value={sustento.subtotal} onChange={(e) => setSustento({ ...sustento, subtotal: e.target.value.trim() })} /></Field>
                                <Field label={tr('IVA')}>{vatSelect(sustento.vat, (v) => setSustento({ ...sustento, vat: v }))}</Field>
                                {paymentSelect}
                                <p className="text-right text-sm font-semibold md:col-span-3">{tr('Total de la factura:')}{' '}{money(retained?.total)}</p>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-sm">{tr('Retenciones')}</CardTitle><Button size="sm" variant="outline" onClick={() => setRetentions([...retentions, blankRetention()])}><Plus />{tr('Retención')}</Button></CardHeader>
                            <CardContent className="grid gap-3">
                                {retentions.map((r, i) => (
                                    <div key={i} className="grid gap-2 rounded border p-3 md:grid-cols-4">
                                        <Field label={tr('Impuesto')}><NativeSelect value={r.taxCode} onChange={(e) => setRetention(i, { taxCode: e.target.value })}><option value="1">{tr('Renta')}</option><option value="2">{tr('IVA')}</option><option value="6">{tr('ISD')}</option></NativeSelect></Field>
                                        <Field label={tr('Código de retención')}><Input value={r.withholdingCode} maxLength={5} onChange={(e) => setRetention(i, { withholdingCode: e.target.value })} /></Field>
                                        <Field label={tr('Base')}><Input inputMode="decimal" value={r.base} onChange={(e) => setRetention(i, { base: e.target.value.trim() })} /></Field>
                                        <div className="flex items-end gap-1">
                                            <Field label={tr('Porcentaje')}><Input inputMode="decimal" value={r.percent} onChange={(e) => setRetention(i, { percent: e.target.value.trim() })} /></Field>
                                            {retentions.length > 1 && <Button size="icon" variant="ghost" aria-label={tr('Quitar retención')} onClick={() => setRetentions(retentions.filter((_, j) => j !== i))}><Trash2 /></Button>}
                                        </div>
                                        <span className="text-right text-sm text-muted-foreground md:col-span-4">{tr('Retenido:')}{' '}{money(withheld(r.base, r.percent))}</span>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </>}

                    {error && <Alert variant="destructive">{error}</Alert>}
                    <Button disabled={busy || !pointId || !payload} onClick={emit}>{busy ? tr('Emitiendo…') : tr('Emitir {t}', { t: TITLES[kind].toLowerCase() })}</Button>
                </div>}
            </QueryState>
            <InvoicePicker open={picking} onClose={() => setPicking(false)} onPick={(d) => { setInvoice(d); setPicking(false); }} />
        </>
    );
}

function InvoicePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (d: DocumentRow) => void }) {
    const [q, setQ] = useState('');
    const [query, setQuery] = useState('');
    const page = useApi<DocumentSearchPage>(open ? 'api/v1/documents/search' : null, { q: query, type: '01', state: 'AUTHORIZED', limit: 20 });
    return (
        <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
            <DialogContent>
                <DialogHeader><DialogTitle>{tr('Facturas autorizadas')}</DialogTitle></DialogHeader>
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); }}><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Número, clave, RUC o cliente')} /><Button type="submit">{tr('Buscar')}</Button></form>
                <QueryState loading={page.loading} error={page.error} onRetry={page.reload}>
                    <div className="max-h-80 divide-y overflow-y-auto rounded border">
                        {(page.data?.items ?? []).length === 0 && <p className="p-2 text-sm text-muted-foreground">{tr('Sin facturas autorizadas')}</p>}
                        {(page.data?.items ?? []).map((d) => (
                            <button key={d.id} type="button" onClick={() => onPick(d)} className="grid w-full p-2 text-left text-sm hover:bg-muted/50">
                                <span className="font-medium">{d.number} · {money(d.total)}</span><span className="text-muted-foreground">{d.buyerName}</span>
                            </button>
                        ))}
                    </div>
                </QueryState>
            </DialogContent>
        </Dialog>
    );
}
