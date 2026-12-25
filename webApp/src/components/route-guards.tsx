import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useApi } from '@/hooks/use-api';
import { usePermissions } from '@/hooks/use-permissions';
import { useSession } from '@/hooks/use-session';
import { t } from '@/i18n';
import AppLayout from '@/layouts/app-layout';
import { MANAGER_URL, type PlanAccess } from '@/lib/access';
import { signOutEverywhere } from '@/lib/sso';
import { tr } from '@/i18n/tr';

export function Splash() {
    return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">{t('loading')}</div>;
}

/** Sin sesión → /login. Con sesión pero sin el producto → pantalla de contratación. La autorización real la hace el backend. */
export function RequireAuth() {
    const snap = useSession();
    if (!snap || snap.status === 'UNKNOWN' || snap.status === 'SIGNING_IN') return <Splash />;
    if (snap.status !== 'SIGNED_IN') return <Navigate to="/login" replace />;
    return <RequirePlan />;
}

function RequirePlan() {
    const access = useApi<PlanAccess>('api/v1/access');
    if (access.loading && !access.data) return <Splash />;
    // Si la consulta falla (p. ej. un backend anterior) se entra: cada operación sigue controlada en el servidor.
    if (access.data?.level === 'NONE') return <NotSubscribed />;
    return <AppLayout readOnly={access.data?.level === 'READ_ONLY'} />;
}

function NotSubscribed() {
    return (
        <div className="flex min-h-screen items-center justify-center p-6">
            <div className="grid max-w-md gap-4 text-center">
                <h1 className="text-xl font-semibold">{tr('Tu organización no tiene la facturación electrónica contratada')}</h1>
                <p className="text-sm text-muted-foreground">{tr('Tu cuenta STUVVION sirve para todos los productos, pero cada uno se contrata por separado. Elige un plan de StuvFact en Manager y vuelve a entrar.')}</p>
                <div className="flex justify-center gap-2">
                    <Button asChild><a href={MANAGER_URL}>{tr('Ver planes en Manager')}</a></Button>
                    <Button variant="outline" onClick={() => void signOutEverywhere()}>{tr('Cerrar sesión')}</Button>
                </div>
            </div>
        </div>
    );
}

/** Oculta páginas según permisos (pista de UI; el backend responde 403 igualmente). */
export function Gate({ allow, children }: { allow: (p: ReturnType<typeof usePermissions>) => boolean; children: ReactNode }) {
    const p = usePermissions();
    if (!allow(p)) return <Alert variant="destructive">{tr('No tienes permisos para ver esta sección.')}</Alert>;
    return <>{children}</>;
}
