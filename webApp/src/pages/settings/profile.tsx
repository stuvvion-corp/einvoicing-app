import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Field } from '@/components/shared/form-dialog';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { management, useManagement, type TenantProfile } from '@/lib/management';
import { Row } from './row';
import { tr } from '@/i18n/tr';

export default function Profile() {
    const me = useManagement<TenantProfile>('/api/v1/tenant/me');
    const [current, setCurrent] = useState('');
    const [next, setNext] = useState('');
    const [repeat, setRepeat] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const change = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true); setError(null);
        try {
            await management('/api/v1/tenant/me/password', { method: 'PUT', body: { currentPassword: current, newPassword: next } });
            setCurrent(''); setNext(''); setRepeat('');
            toast.success(tr('Contraseña cambiada'));
        } catch (err) { setError((err as Error).message); }
        finally { setBusy(false); }
    };

    return (
        <>
            <PageHeader title={tr('Perfil')} description={tr('Tus datos de acceso, comunes a todas las aplicaciones STUVVION.')} />
            <QueryState loading={me.loading} error={me.error} onRetry={me.reload}>
                <Card>
                    <CardContent>
                        <Row label={tr('Nombre')} value={me.data?.displayName} />
                        <Row label={tr('Correo')} value={me.data?.email} />
                        <Row label={tr('Rol')} value={me.data?.role === 'OWNER' ? tr('Administrador') : tr('Operador')} />
                    </CardContent>
                </Card>
            </QueryState>
            <Card>
                <CardHeader><CardTitle>{tr('Cambiar contraseña')}</CardTitle></CardHeader>
                <CardContent>
                    <form className="grid max-w-md gap-3" onSubmit={change}>
                        <Field label={tr('Contraseña actual')}><Input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
                        <Field label={tr('Nueva contraseña')}><Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
                        <Field label={tr('Repite la nueva contraseña')}><Input type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} /></Field>
                        {repeat && next !== repeat && <Alert variant="destructive">{tr('Las contraseñas no coinciden.')}</Alert>}
                        {error && <Alert variant="destructive">{error}</Alert>}
                        <Button type="submit" className="w-fit" disabled={busy || !current || !next || next !== repeat}>{tr('Guardar')}</Button>
                    </form>
                </CardContent>
            </Card>
        </>
    );
}
