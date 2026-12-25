import { Plus } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Field, FormDialog } from '@/components/shared/form-dialog';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useApi } from '@/hooks/use-api';
import { usePermissions } from '@/hooks/use-permissions';
import { api } from '@/lib/api';
import { tr } from '@/i18n/tr';

type Endpoint = { id: string; url: string };

/** Webhooks salientes: el servidor avisa a tu sistema cuando cambia un comprobante. El secreto de firma se muestra una sola vez. */
export default function Webhooks() {
    const { owner } = usePermissions();
    const endpoints = useApi<Endpoint[]>('api/v1/webhooks');
    const [open, setOpen] = useState(false);
    const [url, setUrl] = useState('');
    const [secret, setSecret] = useState<string | null>(null);
    const [deleting, setDeleting] = useState<Endpoint | null>(null);

    return (
        <>
            <PageHeader title="Webhooks" description={tr('Avisos a tu sistema cuando el SRI responde')}
                actions={owner && <Button onClick={() => { setUrl(''); setOpen(true); }}><Plus />{tr('Nuevo webhook')}</Button>} />
            {secret && <Alert className="break-all">{tr('Copia el secreto de firma ahora, no se vuelve a mostrar:')}{' '}<code className="font-semibold">{secret}</code></Alert>}
            <QueryState loading={endpoints.loading} error={endpoints.error} onRetry={endpoints.reload}>
                <Card><CardContent className="divide-y text-sm">
                    {endpoints.data?.length === 0 && <p className="py-2 text-muted-foreground">{tr('Sin webhooks registrados')}</p>}
                    {(endpoints.data ?? []).map((w) => (
                        <div key={w.id} className="flex items-center justify-between gap-2 py-2">
                            <span className="break-all">{w.url}</span>
                            {owner && <Button size="sm" variant="ghost" onClick={() => setDeleting(w)}>{tr('Eliminar')}</Button>}
                        </div>
                    ))}
                </CardContent></Card>
            </QueryState>
            <FormDialog open={open} onOpenChange={setOpen} title={tr('Nuevo webhook')} description={tr('Debe ser una dirección https pública.')} submitLabel={tr('Crear')} canSubmit={url.startsWith('https://')}
                onSubmit={async () => { setSecret((await api.post<{ secret: string }>('api/v1/webhooks', { url: url.trim() })).secret); await endpoints.reload(); }}>
                <Field label="URL"><Input value={url} placeholder="https://tu-sistema.com/webhooks/sri" onChange={(e) => setUrl(e.target.value.trim())} /></Field>
            </FormDialog>
            <ConfirmDialog open={!!deleting} onOpenChange={(o) => { if (!o) setDeleting(null); }} title={tr('Eliminar webhook')} description={tr('Dejarás de recibir avisos en {u}.', { u: deleting?.url ?? '' })}
                confirmLabel={tr('Eliminar')} destructive onConfirm={async () => { if (deleting) { await api.del(`api/v1/webhooks/${encodeURIComponent(deleting.id)}`); await endpoints.reload(); } }} />
        </>
    );
}
