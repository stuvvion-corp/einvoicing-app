import type { ColumnDef } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Field, FormDialog } from '@/components/shared/form-dialog';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { Muted, NameCell } from '@/components/table/cells';
import { DataTable } from '@/components/table/datatable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { management, useManagement } from '@/lib/management';
import { tr } from '@/i18n/tr';

type Member = { id: string; email: string; displayName: string; role: string; enabled: boolean; invitationPending: boolean };

/** Equipo de la organización (Management `/api/v1/tenant/members`); solo quien administra puede verlo e invitar. */
export default function Users() {
    const members = useManagement<Member[]>('/api/v1/tenant/members');
    const [open, setOpen] = useState(false);
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const columns = useMemo<ColumnDef<Member>[]>(() => [
        { id: 'n', header: tr('Usuario'), cell: ({ row }) => <NameCell title={row.original.displayName} subtitle={row.original.email} /> },
        { id: 'r', header: tr('Rol'), cell: ({ row }) => <Muted>{row.original.role === 'OWNER' ? tr('Administrador') : tr('Operador')}</Muted> },
        { id: 's', header: tr('Estado'), cell: ({ row }) => <Badge variant="secondary">{row.original.invitationPending ? tr('Invitación pendiente') : row.original.enabled ? tr('Activo') : tr('Inactivo')}</Badge> },
    ], []);

    return (
        <>
            <PageHeader title={tr('Usuarios')} description={tr('Las personas de tu organización. El acceso vale para todas las aplicaciones STUVVION.')}
                actions={<Button onClick={() => { setName(''); setEmail(''); setOpen(true); }}><Plus />{tr('Invitar usuario')}</Button>} />
            <QueryState loading={members.loading} error={members.error} onRetry={members.reload}>
                <DataTable columns={columns} data={members.data ?? []} emptyState={tr('Sin usuarios')} />
            </QueryState>
            <FormDialog open={open} onOpenChange={setOpen} title={tr('Invitar usuario')} description={tr('Recibirá un correo para crear su contraseña.')}
                submitLabel={tr('Enviar invitación')} canSubmit={!!name.trim() && /^\S+@\S+\.\S+$/.test(email.trim())}
                onSubmit={async () => {
                    await management('/api/v1/tenant/members', { method: 'POST', body: { email: email.trim(), displayName: name.trim() } });
                    toast.success(tr('Invitación enviada'));
                    await members.reload();
                }}>
                <Field label={tr('Nombre')}><Input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></Field>
                <Field label={tr('Correo')}><Input type="email" value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} /></Field>
            </FormDialog>
        </>
    );
}
