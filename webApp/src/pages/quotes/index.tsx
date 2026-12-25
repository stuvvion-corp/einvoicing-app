import { FileDown, FileText, Mail, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Field, FormDialog } from '@/components/shared/form-dialog';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useApi } from '@/hooks/use-api';
import { api, errorMessage } from '@/lib/api';
import { date, money } from '@/lib/format';
import { downloadBinary, ecuadorToday } from '@/lib/invoicing';
import { tr } from '@/i18n/tr';

type Quote = { id: string; number: number; buyerName: string; total: number; validUntil: string; documentId: string | null };

/** Proformas (`/quotes`). Se crean desde «Nueva factura» y se convierten en factura con un botón. */
export default function Quotes() {
    const list = useApi<Quote[]>('api/v1/quotes');
    const navigate = useNavigate();
    const [error, setError] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [mailing, setMailing] = useState<Quote | null>(null);
    const [to, setTo] = useState('');
    const [converting, setConverting] = useState<Quote | null>(null);
    const [removing, setRemoving] = useState<Quote | null>(null);

    return (
        <>
            <PageHeader title={tr('Proformas')} description={tr('Para crear una, llena una factura y pulsa «Guardar como proforma».')}
                actions={<Button asChild variant="outline"><Link to="/invoices/new">{tr('Nueva proforma')}</Link></Button>} />
            {error && <Alert variant="destructive">{error}</Alert>}
            {message && <Alert>{message}</Alert>}
            <QueryState loading={list.loading && !list.data} error={list.error} onRetry={list.reload}>
                <Card><CardContent className="divide-y">
                    {list.data?.length === 0 && <p className="py-2 text-sm text-muted-foreground">{tr('Aún no hay proformas.')}</p>}
                    {(list.data ?? []).map((q) => (
                        <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                            <div className="grid">
                                <span className="font-medium">N.º {q.number} · {q.buyerName}</span>
                                <span className="text-muted-foreground">{money(q.total)} · {q.documentId ? 'facturada' : q.validUntil < ecuadorToday() ? `venció el ${date(q.validUntil)}` : `válida hasta ${date(q.validUntil)}`}</span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Button size="sm" variant="ghost" onClick={() => { setError(null); void downloadBinary(`api/v1/quotes/${q.id}/pdf`, `proforma-${q.number}.pdf`, 'application/pdf').catch((e) => setError(errorMessage(e))); }}><FileDown />PDF</Button>
                                <Button size="sm" variant="ghost" onClick={() => { setTo(''); setMessage(null); setMailing(q); }}><Mail />{tr('Enviar')}</Button>
                                {q.documentId
                                    ? <Button asChild size="sm" variant="outline"><Link to={`/documents/${q.documentId}`}>{tr('Ver factura')}</Link></Button>
                                    : <>
                                        <Button size="sm" onClick={() => setConverting(q)}><FileText />{tr('Facturar')}</Button>
                                        <Button size="icon" variant="ghost" aria-label={tr('Eliminar')} onClick={() => setRemoving(q)}><Trash2 /></Button>
                                    </>}
                            </div>
                        </div>
                    ))}
                </CardContent></Card>
            </QueryState>
            {mailing && <FormDialog open onOpenChange={(o) => { if (!o) setMailing(null); }} title={tr('Enviar proforma {n}', { n: mailing.number })}
                description={tr('Déjalo vacío para usar el correo del cliente.')} submitLabel={tr('Enviar')}
                onSubmit={async () => { await api.post(`api/v1/quotes/${mailing.id}/email`, { to: to.trim() || null }); setMessage(tr('Correo enviado')); }}>
                <Field label={tr('Correo')}><Input type="email" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
            </FormDialog>}
            <ConfirmDialog open={!!converting} onOpenChange={(o) => { if (!o) setConverting(null); }} title={tr('Facturar proforma {n}', { n: converting?.number ?? '' })}
                description={tr('Se emitirá la factura con fecha de hoy y se enviará al SRI.')} confirmLabel={tr('Emitir factura')}
                onConfirm={async () => { if (converting) { const r = await api.post<{ documentId: string }>(`api/v1/quotes/${converting.id}/invoice`, {}); navigate(`/documents/${r.documentId}`); } }} />
            <ConfirmDialog open={!!removing} onOpenChange={(o) => { if (!o) setRemoving(null); }} title={tr('Eliminar proforma {n}', { n: removing?.number ?? '' })}
                description={tr('No se puede deshacer.')} confirmLabel={tr('Eliminar')} destructive
                onConfirm={async () => { if (removing) { await api.del(`api/v1/quotes/${removing.id}`); await list.reload(); } }} />
        </>
    );
}
