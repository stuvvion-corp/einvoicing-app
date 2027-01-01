import { FileCode2, FileDown, Mail, Printer, RotateCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Field, FormDialog } from '@/components/shared/form-dialog';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { StatusBadge } from '@/components/shared/status-badge';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useApi } from '@/hooks/use-api';
import { usePermissions } from '@/hooks/use-permissions';
import { api, errorMessage } from '@/lib/api';
import { dateTime, money } from '@/lib/format';
import { DOCUMENT_TYPES, FINAL_STATES, downloadBinary, downloadText, fetchText } from '@/lib/invoicing';
import type { FiscalDocument, VoidEligibility, VoidRequest } from '@/lib/invoicing-types';
import { t } from '@/i18n';
import { tr } from '@/i18n/tr';

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="flex justify-between gap-4 py-1 text-sm"><span className="shrink-0 text-muted-foreground">{label}</span><span className="min-w-0 text-right font-medium break-all">{children}</span></div>
);

/** Detalle: la factura a la vista, estados técnico/SRI con sondeo mientras no es final, reintento, PDF, XML y anulación. */
export default function DocumentDetail() {
    const { id = '' } = useParams();
    const base = `api/v1/invoices/${encodeURIComponent(id)}`;
    const doc = useApi<FiscalDocument>(base);
    const [message, setMessage] = useState<string | null>(null);
    const [ride, setRide] = useState<string | null>(null);
    const [rideError, setRideError] = useState<string | null>(null);
    const [rideHeight, setRideHeight] = useState(900);
    const frame = useRef<HTMLIFrameElement>(null);
    const [mailing, setMailing] = useState(false);
    const [to, setTo] = useState('');
    const d = doc.data;

    useEffect(() => {
        if (!d || FINAL_STATES.has(d.state)) return;
        const t = setTimeout(() => { void doc.reload(); }, 5000);
        return () => clearTimeout(t);
    }, [d, doc]);

    // La vista previa se vuelve a pedir cuando cambia el estado (p. ej. al autorizarse).
    useEffect(() => {
        if (!d?.state) return;
        let current = true;
        fetchText(`${base}/ride`, 'text/html')
            .then((html) => { if (current) { setRide(html); setRideError(null); } })
            .catch((e) => { if (current) setRideError(errorMessage(e)); });
        return () => { current = false; };
    }, [base, d?.state]);

    const run = async (fn: () => Promise<void>) => { setMessage(null); try { await fn(); } catch (e) { setMessage(errorMessage(e)); } };

    return (
        <>
            <PageHeader title={d ? `${DOCUMENT_TYPES[d.documentType] ?? d.documentType} ${String(d.sequential).padStart(9, '0')}` : tr('Comprobante')} description={d?.accessKey}
                actions={d && <div className="flex flex-wrap gap-2">
                    {!FINAL_STATES.has(d.state) && <Button variant="outline" onClick={() => run(async () => { await api.postEmpty(`${base}/retry`); setMessage(tr('Reintento encolado')); await doc.reload(); })}><RotateCw />{tr('Reintentar envío')}</Button>}
                    {ride && <Button variant="outline" onClick={() => frame.current?.contentWindow?.print()}><Printer />{tr('Imprimir')}</Button>}
                    {d.state === 'AUTHORIZED' && <>
                        <Button variant="outline" onClick={() => run(() => downloadBinary(`${base}/ride.pdf`, `${d.accessKey}.pdf`, 'application/pdf'))}><FileDown />PDF</Button>
                        <Button variant="outline" onClick={() => run(async () => downloadText(await fetchText(`${base}/xml?kind=XML_AUTHORIZED`, 'application/xml'), `${d.accessKey}.xml`, 'application/xml'))}><FileCode2 />XML</Button>
                        <Button variant="outline" onClick={() => { setTo(''); setMailing(true); }}><Mail />{tr('Enviar por correo')}</Button>
                    </>}
                </div>} />
            {message && <Alert>{message}</Alert>}
            <FormDialog open={mailing} onOpenChange={setMailing} title={tr('Enviar por correo')} description={tr('Se adjuntan el PDF y el XML autorizado.')} submitLabel={tr('Enviar')}
                onSubmit={async () => { await api.post(`${base}/email`, { to: to.trim() || null }); setMessage(tr('Correo enviado')); }}>
                <Field label={tr('Destinatario (vacío: el correo del comprobante)')}><Input type="email" value={to} onChange={(e) => setTo(e.target.value)} maxLength={254} /></Field>
            </FormDialog>
            <QueryState loading={doc.loading && !d} error={doc.error} onRetry={doc.reload}>
                {d && <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
                    <div className="order-2 overflow-hidden rounded-xl border bg-white lg:order-1">
                        {/* Sin scripts: el HTML del backend no puede ejecutar nada; mismo origen solo para medir su alto e imprimir. */}
                        {ride ? <iframe ref={frame} title={tr('Vista de la factura')} sandbox="allow-same-origin allow-modals" srcDoc={ride} className="block w-full" style={{ height: rideHeight }}
                            onLoad={() => setRideHeight(frame.current?.contentDocument?.body.scrollHeight ? frame.current.contentDocument.body.scrollHeight + 48 : 900)} />
                            : <p className="p-6 text-sm text-neutral-500">{rideError ?? t('loading')}</p>}
                    </div>
                    <div className="order-1 grid gap-4 lg:order-2">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-3xl font-bold tracking-tight">{money(d.total)}</CardTitle>
                                <div className="flex gap-2"><StatusBadge value={d.state} /><StatusBadge value={d.taxStatus} /></div>
                            </CardHeader>
                            <CardContent>
                                <Row label={tr('Ambiente')}>{d.environment === 2 ? tr('Producción') : tr('Pruebas')}</Row>
                                <Row label={tr('Creado')}>{dateTime(d.createdAt)}</Row>
                                <Row label={tr('Autorizado')}>{dateTime(d.authorizedAt)}</Row>
                                <Row label={tr('Autorización')}>{d.authorizationNumber ?? '—'}</Row>
                                {d.lastError && <Alert variant="destructive" className="mt-2">{d.lastError}</Alert>}
                            </CardContent>
                        </Card>
                        {d.state === 'AUTHORIZED' && <VoidCard base={base} />}
                    </div>
                </div>}
            </QueryState>
        </>
    );
}

function VoidCard({ base }: { base: string }) {
    const { owner } = usePermissions();
    const eligibility = useApi<VoidEligibility>(`${base}/void-eligibility`);
    const requests = useApi<VoidRequest[]>(`${base}/void-requests`);
    const [requesting, setRequesting] = useState(false);
    const [reason, setReason] = useState('');
    const [filing, setFiling] = useState<VoidRequest | null>(null);
    const [sriRef, setSriRef] = useState('');
    const [decision, setDecision] = useState<{ r: VoidRequest; confirmed: boolean } | null>(null);
    const [cancelling, setCancelling] = useState<VoidRequest | null>(null);
    const reload = async () => { await Promise.all([eligibility.reload(), requests.reload()]); };
    const e = eligibility.data;
    const vr = (r: VoidRequest) => `api/v1/void-requests/${encodeURIComponent(r.id)}`;

    return (
        <Card>
            <CardHeader><CardTitle className="text-sm">{tr('Anulación')}</CardTitle></CardHeader>
            <CardContent className="grid gap-3 text-sm">
                {eligibility.error && <Alert variant="destructive">{eligibility.error}</Alert>}
                {e && <>
                    <p>{e.reason}</p>
                    {e.deadline && <p className="text-muted-foreground">{tr('Plazo:')}{' '}{dateTime(e.deadline)}</p>}
                    {e.alternative && <p className="text-muted-foreground">{e.alternative}</p>}
                    {e.eligible && owner && <Button className="w-fit" variant="outline" onClick={() => { setReason(''); setRequesting(true); }}>{tr('Solicitar anulación')}</Button>}
                </>}
                {(requests.data ?? []).map((r) => (
                    <div key={r.id} className="grid gap-1 rounded border p-2">
                        <div className="flex items-center justify-between"><span className="font-medium">{r.reason}</span><StatusBadge value={r.status} /></div>
                        <span className="text-muted-foreground">{r.nextStep}{' '}{tr('· plazo')}{' '}{dateTime(r.deadline)}</span>
                        {owner && r.status === 'REQUESTED' && <div className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => { setSriRef(''); setFiling(r); }}>{tr('Presentada en SRI')}</Button>
                            <Button size="sm" variant="ghost" onClick={() => setCancelling(r)}>{tr('Cancelar')}</Button>
                        </div>}
                        {owner && r.status === 'FILED_IN_SRI' && <div className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => setDecision({ r, confirmed: true })}>{tr('Receptor aceptó')}</Button>
                            <Button size="sm" variant="ghost" onClick={() => setDecision({ r, confirmed: false })}>{tr('Receptor rechazó')}</Button>
                        </div>}
                    </div>
                ))}
            </CardContent>
            <FormDialog open={requesting} onOpenChange={setRequesting} title={tr('Solicitar anulación')} submitLabel={tr('Solicitar')} canSubmit={reason.trim().length >= 5}
                onSubmit={async () => { await api.post(`${base}/void-requests`, { reason: reason.trim() }); await reload(); }}>
                <Field label={tr('Motivo')}><Input value={reason} onChange={(ev) => setReason(ev.target.value)} /></Field>
            </FormDialog>
            <FormDialog open={!!filing} onOpenChange={(o) => { if (!o) setFiling(null); }} title={tr('Registrar presentación en el SRI')} submitLabel={tr('Guardar')}
                onSubmit={async () => { if (filing) { await api.post(`${vr(filing)}/filed`, { sriReference: sriRef.trim() || null }); await reload(); } }}>
                <Field label={tr('Referencia del SRI (opcional)')}><Input value={sriRef} onChange={(ev) => setSriRef(ev.target.value)} /></Field>
            </FormDialog>
            <ConfirmDialog open={!!decision} onOpenChange={(o) => { if (!o) setDecision(null); }} title={decision?.confirmed ? tr('Confirmar anulación') : tr('Registrar rechazo')}
                description={decision?.confirmed ? tr('El receptor aceptó la anulación en el portal del SRI.') : tr('El receptor rechazó la anulación en el portal del SRI.')}
                confirmLabel={tr('Registrar')} onConfirm={async () => { if (decision) { await api.post(`${vr(decision.r)}/receiver-decision`, { confirmed: decision.confirmed }); await reload(); } }} />
            <ConfirmDialog open={!!cancelling} onOpenChange={(o) => { if (!o) setCancelling(null); }} title={tr('Cancelar solicitud')} description={tr('La solicitud de anulación quedará cancelada.')}
                confirmLabel={tr('Cancelar solicitud')} destructive onConfirm={async () => { if (cancelling) { await api.postEmpty(`${vr(cancelling)}/cancel`); await reload(); } }} />
        </Card>
    );
}
