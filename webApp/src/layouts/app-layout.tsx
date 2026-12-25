import { Outlet, useMatches } from 'react-router-dom';
import type { Crumb } from '@/components/app-sidebar-header';
import { Alert } from '@/components/ui/alert';
import AppSidebarLayout from '@/layouts/app/app-sidebar-layout';
import { tr } from '@/i18n/tr';

/** Los breadcrumbs viven en `handle.crumbs` de cada ruta (equivalente a `Page.layout = { breadcrumbs }`). */
export default function AppLayout({ readOnly = false }: { readOnly?: boolean }) {
    const matches = useMatches();
    const crumbs = [...matches].reverse().find((m) => (m.handle as { crumbs?: Crumb[] } | undefined)?.crumbs)?.handle as { crumbs: Crumb[] } | undefined;
    return (
        <AppSidebarLayout breadcrumbs={crumbs?.crumbs ?? []}>
            {readOnly && <Alert variant="destructive">{tr('Tu suscripción no está activa: puedes consultar y descargar tus comprobantes, pero no emitir ni cambiar datos.')}</Alert>}
            <Outlet />
        </AppSidebarLayout>
    );
}