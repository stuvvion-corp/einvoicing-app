import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Field, FormDialog } from '@/components/shared/form-dialog';
import { NativeSelect } from '@/components/shared/native-select';
import { TaxpayerLookup } from '@/components/shared/taxpayer-lookup';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useApi } from '@/hooks/use-api';
import { api, errorMessage } from '@/lib/api';
import { dateTime, money, newIdempotencyKey } from '@/lib/format';
import { FREQUENCIES, invoiceJson, idTypeFor, BUYER_ID_TYPES, CONSUMER_FINAL, DECIMAL, PAYMENT_METHODS, VAT_RATES, ecuadorToday, inDays, previewTotals } from '@/lib/invoicing';
import type { CatalogItem, Contact, EmissionPoint, EmitInvoiceRequest, FiscalDocument, InvoiceLine, Issuer, Page } from '@/lib/invoicing-types';
import { tr } from '@/i18n/tr';

/** ICE de la línea con el cambio aplicado; si queda sin código ni tarifa, la línea no lleva ICE. */
function iceOf(l: InvoiceLine, patch: Partial<NonNullable<InvoiceLine['ice']>>): InvoiceLine['ice'] {
    const ice = { code: '', rate: '', ...l.ice, ...patch };
    return ice.code || ice.rate ? ice : undefined;
}

const blankLine = (): InvoiceLine => ({ mainCode: '', description: '', quantity: '1', unitPrice: '', discount: '0', vat: 'FIFTEEN' });

/**
 * Emisión de factura (`POST /invoices`, 202). La clave de idempotencia se conserva mientras el contenido no cambie: un
 * reintento tras un fallo de red no duplica el comprobante. Un pago por el total calculado (el backend exige que cuadren).
 */
export default function NewInvoice() {
    const navigate = useNavigate();
    const issuers = useApi<Issuer[]>('api/v1/issuers');
    const [issuerId, setIssuerId] = useState('');
    const points = useApi<EmissionPoint[]>(issuerId ? `api/v1/issuers/${encodeURIComponent(issuerId)}/emission-points` : null);
    const [pointId, setPointId] = useState('');
    const [buyer, setBuyer] = useState({ idType: '05', id: '', name: '', email: '', address: '' });
    const autofilled = useRef(false);
    const pickedId = useRef('');
    const [lines, setLines] = useState<InvoiceLine[]>([blankLine()]);
    const [method, setMethod] = useState('01');
    const [plate, setPlate] = useState('');
    const [quoteUntil, setQuoteUntil] = useState<string | null>(null);
    const [repeat, setRepeat] = useState<{ name: string; frequency: string; start: string } | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [picker, setPicker] = useState<'contacts' | 'catalog' | null>(null);
    const attempt = useRef<{ body: string; key: string } | null>(null);

    const [params, setParams] = useSearchParams();
    const [draftId, setDraftId] = useState(params.get('draft') ?? '');
    const [notice, setNotice] = useState<string | null>(null);
    const [showDrafts, setShowDrafts] = useState(false);

    /** Carga un borrador guardado (`GET /drafts/{id}`): el formulario viaja como JSON en `payload`. */
    const openDraft = async (id: string) => {
        setError(null);
        try {
            const d = await api.get<{ id: string; payload: string }>(`api/v1/drafts/${encodeURIComponent(id)}`);
            const f = JSON.parse(d.payload);
            setIssuerId(f.issuerId ?? ''); setPointId(f.pointId ?? ''); setMethod(f.method ?? '01'); setPlate(f.plate ?? '');
            setBuyer((b) => ({ ...b, ...f.buyer }));
            setLines(f.lines?.length ? f.lines : [blankLine()]);
            setDraftId(d.id); setParams({ draft: d.id }, { replace: true });
        } catch (e) { setError(errorMessage(e)); }
    };
    useEffect(() => { if (params.get('draft')) void openDraft(params.get('draft')!); // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const saveDraft = async () => {
        setError(null); setNotice(null);
        const body = { buyerName: buyer.name.trim() || null, total: Number(totals?.total ?? 0), emissionPointId: pointId || null, payload: JSON.stringify({ issuerId, pointId, method, buyer, lines, plate }) };
        try {
            if (draftId) await api.put(`api/v1/drafts/${encodeURIComponent(draftId)}`, body);
            else { const r = await api.post<{ id: string }>('api/v1/drafts', body); setDraftId(r.id); setParams({ draft: r.id }, { replace: true }); }
            setNotice(tr('Borrador guardado'));
        } catch (e) { setError(errorMessage(e)); }
    };

    const issuer = issuers.data?.find((i) => i.id === issuerId);
    const activePoints = (points.data ?? []).filter((p) => p.active);
    useEffect(() => { if (!issuerId && issuers.data?.length === 1) setIssuerId(issuers.data[0].id); }, [issuers.data, issuerId]);
    useEffect(() => { if (!pointId && activePoints.length === 1) setPointId(activePoints[0].id); // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [points.data, pointId]);

    const totals = useMemo(() => previewTotals(lines), [lines]);
    const consumerFinal = buyer.idType === CONSUMER_FINAL.idType;
    const linesValid = lines.every((l) => !l.ice || (/^3\d{3}$/.test(l.ice.code) && DECIMAL.test(l.ice.rate))) && lines.every((l) => l.mainCode.trim() && l.description.trim() && DECIMAL.test(l.quantity) && Number(l.quantity) > 0
        && DECIMAL.test(l.unitPrice) && DECIMAL.test(l.discount || '0'));
    const canEmit = !busy && !!pointId && !!totals && linesValid && !!buyer.id.trim() && !!buyer.name.trim()
        && /^\d{2}$/.test(method) && (!buyer.email || buyer.email.includes('@'));

    const setLine = (i: number, patch: Partial<InvoiceLine>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
    const setIdType = (idType: string) => setBuyer(idType === CONSUMER_FINAL.idType
        ? { ...buyer, idType, id: CONSUMER_FINAL.id, name: CONSUMER_FINAL.name }
        : { ...buyer, idType, ...(buyer.id === CONSUMER_FINAL.id ? { id: '', name: '' } : {}) });

    const buildRequest = (): EmitInvoiceRequest | null => {
        if (!totals || !canEmit) return null;
        return {
            emissionPointId: pointId,
            issueDate: ecuadorToday(),
            buyer: { idType: buyer.idType, id: buyer.id.trim(), name: buyer.name.trim(), address: buyer.address.trim() || null, email: buyer.email.trim() || null },
            lines: lines.map((l) => ({ ...l, mainCode: l.mainCode.trim(), description: l.description.trim(), discount: l.discount || '0' })),
            payments: [{ method, total: totals.total }],
            plate: plate || null,
        };
    };

    const emit = async () => {
        const request = buildRequest();
        if (!request) return;
        const body = invoiceJson(request);
        const key = attempt.current?.body === body ? attempt.current.key : newIdempotencyKey();
        attempt.current = { body, key };
        setBusy(true); setError(null);
        try {
            const doc = await api.postIdempotentRaw<FiscalDocument>('api/v1/invoices', body, key);
            attempt.current = null;
            // Ya emitida: el borrador sobra. Si el borrado falla, queda en la lista y no afecta al comprobante.
            if (draftId) await api.del(`api/v1/drafts/${encodeURIComponent(draftId)}`).catch(() => undefined);
            navigate(`/documents/${doc.id}`);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <PageHeader title={tr('Nueva factura')} description={issuer ? `${issuer.legalName} · ${issuer.environment === 2 ? tr('Producción') : tr('Pruebas')}` : undefined}
                actions={<Button variant="outline" onClick={() => setShowDrafts(true)}>{tr('Borradores')}</Button>} />
            <QueryState loading={issuers.loading} error={issuers.error} onRetry={issuers.reload}>
                {issuers.data?.length === 0 ? <Alert>{tr('Registre un emisor en Emisores antes de facturar.')}</Alert> : <div className="grid gap-4">
                    <Card>
                        <CardHeader><CardTitle className="text-sm">{tr('Emisor')}</CardTitle></CardHeader>
                        <CardContent className="grid gap-3 md:grid-cols-2">
                            <Field label={tr('Emisor')}><NativeSelect value={issuerId} onChange={(e) => { setIssuerId(e.target.value); setPointId(''); }}><option value="">{tr('Selecciona…')}</option>{(issuers.data ?? []).map((i) => <option key={i.id} value={i.id}>{i.taxId} · {i.legalName}</option>)}</NativeSelect></Field>
                            <Field label={tr('Punto de emisión')}><NativeSelect value={pointId} onChange={(e) => setPointId(e.target.value)}><option value="">{tr('Selecciona…')}</option>{activePoints.map((p) => <option key={p.id} value={p.id}>{p.establishmentCode}-{p.code}</option>)}</NativeSelect></Field>
                            {issuer && !issuer.hasCertificate && <Alert variant="destructive" className="md:col-span-2">{tr('El emisor no tiene certificado de firma cargado.')}</Alert>}
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-sm">{tr('Cliente')}</CardTitle><Button size="sm" variant="outline" onClick={() => setPicker('contacts')}>{tr('Desde contactos')}</Button></CardHeader>
                        <CardContent className="grid gap-3 md:grid-cols-2">
                            <Field label={tr('Tipo de identificación')}><NativeSelect value={buyer.idType} onChange={(e) => setIdType(e.target.value)}>{Object.entries(BUYER_ID_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect></Field>
                            <Field label={tr('Cédula o RUC')}><Input value={buyer.id} readOnly={consumerFinal} maxLength={20} autoFocus onChange={(e) => { const id = e.target.value.trim(); setBuyer((b) => ({ ...b, id, idType: idTypeFor(id, b.idType) })); }} /></Field>
                            {(buyer.idType === '04' || buyer.idType === '05') && <div className="empty:hidden md:col-span-2 md:order-last"><TaxpayerLookup identification={buyer.id} savedFirst
                                onChange={() => {
                                    // Otra identificación: no se arrastran los datos autocompletados de la anterior.
                                    if (autofilled.current && buyer.id !== pickedId.current) { autofilled.current = false; setBuyer((b) => ({ ...b, name: '', email: '', address: '' })); }
                                }}
                                onFound={(t) => { autofilled.current = true; setBuyer((b) => ({ ...b, name: t.legalName, address: t.address ?? '', email: t.email ?? b.email })); }} /></div>}
                            <Field label={tr('Razón social / nombres')}><Input value={buyer.name} maxLength={300} onChange={(e) => setBuyer({ ...buyer, name: e.target.value })} /></Field>
                            <Field label={tr('Correo (opcional)')}><Input type="email" value={buyer.email} maxLength={300} onChange={(e) => setBuyer({ ...buyer, email: e.target.value.trim() })} /></Field>
                            <div className="md:col-span-2"><Field label={tr('Dirección (opcional)')}><Input value={buyer.address} maxLength={300} onChange={(e) => setBuyer({ ...buyer, address: e.target.value })} /></Field></div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-sm">{tr('Detalle')}</CardTitle>
                            <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => setPicker('catalog')}>{tr('Desde catálogo')}</Button><Button size="sm" variant="outline" onClick={() => setLines([...lines, blankLine()])}><Plus />{tr('Línea')}</Button></div>
                        </CardHeader>
                        <CardContent className="grid gap-3">
                            {lines.map((l, i) => (
                                <div key={i} className="grid gap-2 rounded border p-3 md:grid-cols-12">
                                    <div className="md:col-span-2"><Field label={tr('Código')}><Input value={l.mainCode} maxLength={25} onChange={(e) => setLine(i, { mainCode: e.target.value })} /></Field></div>
                                    <div className="md:col-span-4"><Field label={tr('Descripción')}><Input value={l.description} maxLength={300} onChange={(e) => setLine(i, { description: e.target.value })} /></Field></div>
                                    <div className="md:col-span-1"><Field label={tr('Cant.')}><Input inputMode="decimal" value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value.trim() })} /></Field></div>
                                    <div className="md:col-span-2"><Field label={tr('Precio')}><Input inputMode="decimal" value={l.unitPrice} onChange={(e) => setLine(i, { unitPrice: e.target.value.trim() })} /></Field></div>
                                    <div className="md:col-span-1"><Field label={tr('Desc.')}><Input inputMode="decimal" value={l.discount} onChange={(e) => setLine(i, { discount: e.target.value.trim() })} /></Field></div>
                                    <div className="md:col-span-2 flex items-end gap-1">
                                        <Field label={tr('IVA')}><NativeSelect value={l.vat} onChange={(e) => setLine(i, { vat: e.target.value })}>{Object.entries(VAT_RATES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect></Field>
                                        {lines.length > 1 && <Button size="icon" variant="ghost" aria-label={tr('Quitar línea')} onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 /></Button>}
                                    </div>
                                    <details className="md:col-span-12" open={!!(l.ice || l.bottles || l.auxiliaryCode)}>
                                        <summary className="cursor-pointer text-sm text-muted-foreground">{tr('ICE, IRBPNR y transporte')}</summary>
                                        <div className="mt-2 grid gap-2 md:grid-cols-5">
                                            <Field label={tr('Código ICE')}><Input inputMode="numeric" maxLength={4} placeholder="3031" value={l.ice?.code ?? ''} onChange={(e) => setLine(i, { ice: iceOf(l, { code: e.target.value.replace(/\D/g, '') }) })} /></Field>
                                            <Field label={l.ice?.specific ? tr('ICE por unidad (USD)') : tr('Tarifa ICE (%)')}><Input inputMode="decimal" value={l.ice?.rate ?? ''} onChange={(e) => setLine(i, { ice: iceOf(l, { rate: e.target.value.trim() }) })} /></Field>
                                            <Field label={tr('Tipo de ICE')}><NativeSelect value={l.ice?.specific ? '1' : ''} onChange={(e) => setLine(i, { ice: iceOf(l, { specific: e.target.value === '1' }) })}><option value="">{tr('Porcentaje')}</option><option value="1">{tr('Por unidad')}</option></NativeSelect></Field>
                                            <Field label={tr('Botellas (IRBPNR)')}><Input inputMode="numeric" value={l.bottles ?? ''} onChange={(e) => setLine(i, { bottles: e.target.value.replace(/\D/g, '') || undefined })} /></Field>
                                            <Field label={tr('Código auxiliar')}><Input maxLength={25} value={l.auxiliaryCode ?? ''} onChange={(e) => setLine(i, { auxiliaryCode: e.target.value || undefined })} /></Field>
                                        </div>
                                    </details>
                                    <span className="text-right text-sm text-muted-foreground md:col-span-12">{tr('Neto:')}{' '}{money(totals?.lineNets[i])}</span>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader><CardTitle className="text-sm">{tr('Totales y pago')}</CardTitle></CardHeader>
                        <CardContent className="grid gap-2 text-sm">
                            {!totals ? <Alert variant="destructive">{tr('Revise cantidades, precios y descuentos.')}</Alert> : <>
                                <div className="flex justify-between"><span>{tr('Subtotal')}</span><span>{money(totals.subtotal)}</span></div>
                                <div className="flex justify-between"><span>{tr('Descuento')}</span><span>{money(totals.discount)}</span></div>
                                {totals.taxes.map((t) => <div key={t.rate} className="flex justify-between"><span>{t.label}{' '}{tr('(base')}{' '}{money(t.base)})</span><span>{money(t.amount)}</span></div>)}
                                <div className="flex justify-between text-base font-semibold"><span>{tr('Total')}</span><span>{money(totals.total)}</span></div>
                            </>}
                            <Field label={tr('Placa (solo transporte comercial)')}><Input maxLength={10} placeholder="ABC1234" value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} /></Field>
                            <Field label={tr('Forma de pago')}><NativeSelect value={method} onChange={(e) => setMethod(e.target.value)}>{Object.entries(PAYMENT_METHODS).map(([k, v]) => <option key={k} value={k}>{k} · {v}</option>)}</NativeSelect></Field>
                            <p className="text-xs text-muted-foreground">{tr('Catálogo de formas de pago pendiente de validación con la ficha técnica vigente del SRI.')}</p>
                        </CardContent>
                    </Card>
                    {error && <Alert variant="destructive">{error}</Alert>}
                    {notice && <Alert>{notice}</Alert>}
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" disabled={busy} onClick={saveDraft}>{tr('Guardar borrador')}</Button>
                        <Button variant="outline" disabled={!canEmit} onClick={() => { setRepeat({ name: buyer.name.trim(), frequency: 'MONTHLY', start: ecuadorToday() }); }}>{tr('Repetir cada…')}</Button>
                        <Button variant="outline" disabled={!canEmit} onClick={() => setQuoteUntil(inDays(15))}>{tr('Guardar como proforma')}</Button>
                        <Button className="flex-1" disabled={!canEmit} onClick={emit}>{busy ? tr('Emitiendo…') : tr('Emitir factura')}</Button>
                    </div>
                </div>}
            </QueryState>
            {quoteUntil !== null && <FormDialog open onOpenChange={(o) => { if (!o) setQuoteUntil(null); }} title={tr('Proforma')} description={tr('Podrás descargarla, enviarla y convertirla en factura.')}
                submitLabel={tr('Guardar proforma')} canSubmit={quoteUntil >= ecuadorToday()}
                onSubmit={async () => {
                    const invoice = buildRequest();
                    if (!invoice) throw new Error(tr('Complete la factura'));
                    await api.post('api/v1/quotes', JSON.parse(invoiceJson({ validUntil: quoteUntil, invoice })));
                    navigate('/quotes');
                }}>
                <Field label={tr('Válida hasta')}><Input type="date" min={ecuadorToday()} value={quoteUntil} onChange={(e) => setQuoteUntil(e.target.value)} /></Field>
            </FormDialog>}
            {repeat && <FormDialog open onOpenChange={(o) => { if (!o) setRepeat(null); }} title={tr('Factura recurrente')} description={tr('Se emitirá sola con estos datos. La primera sale en la fecha que elijas.')}
                submitLabel={tr('Programar')} canSubmit={!!repeat.name.trim() && repeat.start >= ecuadorToday()}
                onSubmit={async () => {
                    const invoice = buildRequest();
                    if (!invoice) throw new Error(tr('Complete la factura'));
                    await api.post('api/v1/recurring-invoices', JSON.parse(invoiceJson({ ...repeat, name: repeat.name.trim(), invoice })));
                    navigate('/recurring');
                }}>
                <Field label={tr('Nombre')}><Input value={repeat.name} maxLength={120} onChange={(e) => setRepeat({ ...repeat, name: e.target.value })} /></Field>
                <Field label={tr('Frecuencia')}><NativeSelect value={repeat.frequency} onChange={(e) => setRepeat({ ...repeat, frequency: e.target.value })}>{Object.entries(FREQUENCIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect></Field>
                <Field label={tr('Primera emisión')}><Input type="date" min={ecuadorToday()} value={repeat.start} onChange={(e) => setRepeat({ ...repeat, start: e.target.value })} /></Field>
            </FormDialog>}
            <DraftsDialog open={showDrafts} onClose={() => setShowDrafts(false)} onPick={(id) => { setShowDrafts(false); void openDraft(id); }} onDeleted={(id) => { if (id === draftId) { setDraftId(''); setParams({}, { replace: true }); } }} />
            <ContactPicker open={picker === 'contacts'} onClose={() => setPicker(null)} onPick={(c) => {
                autofilled.current = true; pickedId.current = c.identification;
                setBuyer({ idType: c.idType, id: c.identification, name: c.legalName, email: c.email ?? '', address: c.address ?? '' }); setPicker(null);
            }} />
            <CatalogPicker open={picker === 'catalog'} onClose={() => setPicker(null)} onPick={(item) => {
                const line: InvoiceLine = { mainCode: item.code, description: item.name, quantity: '1', unitPrice: String(item.unitPrice), discount: '0', vat: item.vatRate };
                const onlyBlank = lines.length === 1 && !lines[0].mainCode && !lines[0].description && !lines[0].unitPrice;
                setLines(onlyBlank ? [line] : [...lines, line]); setPicker(null);
            }} />
        </>
    );
}

type Draft = { id: string; buyerName: string | null; total: number; updatedAt: string };

function DraftsDialog({ open, onClose, onPick, onDeleted }: { open: boolean; onClose: () => void; onPick: (id: string) => void; onDeleted: (id: string) => void }) {
    const drafts = useApi<Draft[]>(open ? 'api/v1/drafts' : null);
    return (
        <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
            <DialogContent>
                <DialogHeader><DialogTitle>{tr('Borradores')}</DialogTitle></DialogHeader>
                <QueryState loading={drafts.loading} error={drafts.error} onRetry={drafts.reload}>
                    <div className="max-h-80 divide-y overflow-y-auto rounded border">
                        {drafts.data?.length === 0 && <p className="p-2 text-sm text-muted-foreground">{tr('Sin borradores')}</p>}
                        {(drafts.data ?? []).map((d) => (
                            <div key={d.id} className="flex items-center gap-2">
                                <Item title={d.buyerName ?? tr('Sin cliente')} subtitle={`${money(d.total)} · ${dateTime(d.updatedAt)}`} onClick={() => onPick(d.id)} />
                                <Button size="icon" variant="ghost" aria-label={tr('Eliminar borrador')} onClick={async () => { await api.del(`api/v1/drafts/${encodeURIComponent(d.id)}`); onDeleted(d.id); await drafts.reload(); }}><Trash2 /></Button>
                            </div>
                        ))}
                    </div>
                </QueryState>
            </DialogContent>
        </Dialog>
    );
}

function SearchDialog<T>({ open, onClose, title, path, render }: { open: boolean; onClose: () => void; title: string; path: string; render: (items: T[]) => React.ReactNode }) {
    const [q, setQ] = useState('');
    const [query, setQuery] = useState('');
    const page = useApi<Page<T>>(open ? path : null, { q: query, limit: 20 });
    return (
        <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
            <DialogContent>
                <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); }}><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Buscar')} /><Button type="submit">{tr('Buscar')}</Button></form>
                <QueryState loading={page.loading} error={page.error} onRetry={page.reload}>
                    <div className="max-h-80 divide-y overflow-y-auto rounded border">{render(page.data?.items ?? [])}</div>
                </QueryState>
            </DialogContent>
        </Dialog>
    );
}

const Item = ({ title, subtitle, onClick }: { title: string; subtitle: string; onClick: () => void }) => (
    <button type="button" onClick={onClick} className="grid w-full p-2 text-left text-sm hover:bg-muted/50"><span className="font-medium">{title}</span><span className="text-muted-foreground">{subtitle}</span></button>
);

function ContactPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (c: Contact) => void }) {
    return <SearchDialog<Contact> open={open} onClose={onClose} title={tr('Contactos')} path="api/v1/contacts"
        render={(items) => items.filter((c) => c.active).map((c) => <Item key={c.id} title={c.legalName} subtitle={c.identification} onClick={() => onPick(c)} />)} />;
}

function CatalogPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (i: CatalogItem) => void }) {
    return <SearchDialog<CatalogItem> open={open} onClose={onClose} title={tr('Catálogo')} path="api/v1/catalog"
        render={(items) => items.filter((i) => i.active).map((i) => <Item key={i.id} title={i.name} subtitle={`${i.code} · ${money(i.unitPrice)} · IVA ${VAT_RATES[i.vatRate] ?? i.vatRate}`} onClick={() => onPick(i)} />)} />;
}
