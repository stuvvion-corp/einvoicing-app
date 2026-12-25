import { Plus, Trash2 } from 'lucide-react';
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
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';

type ApiKey = { id: string; name: string; hint: string; createdAt: string; lastUsedAt: string | null };

/** Claves para que otros sistemas emitan por API. Solo administradores; la clave completa se muestra una vez. */
export default function ApiKeys() {
    const list = useApi<ApiKey[]>('api/v1/api-keys');
    const [name, setName] = useState<string | null>(null);
    const [created, setCreated] = useState<string | null>(null);
    const [removing, setRemoving] = useState<ApiKey | null>(null);

    return (
        <>
            <PageHeader title="Claves de API" description="Permiten que tu tienda, ERP o sistema propio emita y consulte comprobantes. No pueden administrar la cuenta."
                actions={<Button onClick={() => setName('')}><Plus />Nueva clave</Button>} />
            {created && <Alert>
                <div className="grid gap-2 text-sm">
                    <span>Copia la clave ahora, no se volverá a mostrar:</span>
                    <code className="break-all rounded bg-muted p-2">{created}</code>
                    <span>Envíala como <code>Authorization: Bearer &lt;clave&gt;</code>. Para emitir: <code>POST {window.location.origin}/api/v1/invoices</code> con la cabecera <code>Idempotency-Key</code>.</span>
                </div>
            </Alert>}
            <QueryState loading={list.loading && !list.data} error={list.error} onRetry={list.reload}>
                <Card><CardContent className="divide-y">
                    {list.data?.length === 0 && <p className="py-2 text-sm text-muted-foreground">Aún no hay claves.</p>}
                    {(list.data ?? []).map((k) => (
                        <div key={k.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                            <div className="grid">
                                <span className="font-medium">{k.name} · …{k.hint}</span>
                                <span className="text-muted-foreground">Creada {dateTime(k.createdAt)} · {k.lastUsedAt ? `último uso ${dateTime(k.lastUsedAt)}` : 'sin usar'}</span>
                            </div>
                            <Button size="icon" variant="ghost" aria-label="Revocar" onClick={() => setRemoving(k)}><Trash2 /></Button>
                        </div>
                    ))}
                </CardContent></Card>
            </QueryState>
            {name !== null && <FormDialog open onOpenChange={(o) => { if (!o) setName(null); }} title="Nueva clave" description="Ponle el nombre del sistema que la usará."
                submitLabel="Crear" canSubmit={!!name.trim()}
                onSubmit={async () => { const r = await api.post<{ key: string }>('api/v1/api-keys', { name: name.trim() }); setCreated(r.key); await list.reload(); }}>
                <Field label="Nombre"><Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></Field>
            </FormDialog>}
            <ConfirmDialog open={!!removing} onOpenChange={(o) => { if (!o) setRemoving(null); }} title="Revocar clave"
                description={`El sistema que usa «${removing?.name}» dejará de funcionar de inmediato.`} confirmLabel="Revocar" destructive
                onConfirm={async () => { if (removing) { await api.del(`api/v1/api-keys/${removing.id}`); await list.reload(); } }} />
        </>
    );
}
