import { Pause, Play, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useApi } from '@/hooks/use-api';
import { api, errorMessage } from '@/lib/api';
import { date } from '@/lib/format';
import { FREQUENCIES } from '@/lib/invoicing';
import { tr } from '@/i18n/tr';

type Recurring = { id: string; name: string; frequency: string; nextRun: string; active: boolean; lastDocumentId: string | null; lastError: string | null };

/** Facturas que se emiten solas (`/recurring-invoices`). Se crean desde «Nueva factura». */
export default function RecurringInvoices() {
    const list = useApi<Recurring[]>('api/v1/recurring-invoices');
    const [removing, setRemoving] = useState<Recurring | null>(null);
    const [error, setError] = useState<string | null>(null);
    const toggle = async (r: Recurring) => {
        setError(null);
        try { await api.put(`api/v1/recurring-invoices/${r.id}/active`, { active: !r.active }); await list.reload(); }
        catch (e) { setError(errorMessage(e)); }
    };

    return (
        <>
            <PageHeader title={tr('Facturas recurrentes')} description={tr('Se emiten solas. Para crear una, llena una factura y pulsa «Repetir cada…».')}
                actions={<Button asChild variant="outline"><Link to="/invoices/new">{tr('Nueva factura')}</Link></Button>} />
            {error && <Alert variant="destructive">{error}</Alert>}
            <QueryState loading={list.loading && !list.data} error={list.error} onRetry={list.reload}>
                <Card><CardContent className="divide-y">
                    {list.data?.length === 0 && <p className="py-2 text-sm text-muted-foreground">{tr('Aún no hay facturas recurrentes.')}</p>}
                    {(list.data ?? []).map((r) => (
                        <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                            <div className="grid">
                                <span className="font-medium">{r.name}</span>
                                <span className="text-muted-foreground">{FREQUENCIES[r.frequency]} · {r.active ? `próxima ${date(r.nextRun)}` : tr('en pausa')}</span>
                                {r.lastError && <span className="text-destructive">{r.lastError}</span>}
                            </div>
                            <div className="flex gap-2">
                                {r.lastDocumentId && <Button asChild size="sm" variant="ghost"><Link to={`/documents/${r.lastDocumentId}`}>{tr('Última factura')}</Link></Button>}
                                <Button size="sm" variant="outline" onClick={() => void toggle(r)}>{r.active ? <><Pause />{tr('Pausar')}</> : <><Play />{tr('Reanudar')}</>}</Button>
                                <Button size="icon" variant="ghost" aria-label={tr('Eliminar')} onClick={() => setRemoving(r)}><Trash2 /></Button>
                            </div>
                        </div>
                    ))}
                </CardContent></Card>
            </QueryState>
            <ConfirmDialog open={!!removing} onOpenChange={(o) => { if (!o) setRemoving(null); }} title={tr('Eliminar factura recurrente')}
                description={tr('«{n}» dejará de emitirse. Las facturas ya emitidas no cambian.', { n: removing?.name ?? '' })} confirmLabel={tr('Eliminar')} destructive
                onConfirm={async () => { if (removing) { await api.del(`api/v1/recurring-invoices/${removing.id}`); await list.reload(); } }} />
        </>
    );
}
