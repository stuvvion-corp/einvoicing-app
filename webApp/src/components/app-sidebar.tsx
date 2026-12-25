import { KeyRound, ChartColumn, Inbox, ClipboardList, BookOpen, Building2, FileDiff, FilePlus2, FileText, Home, Repeat, Sheet as SheetIcon, Users as UsersIcon, Webhook } from 'lucide-react';
import { Link } from 'react-router-dom';
import AppLogo from '@/components/app-logo';
import { NavMain, type NavItem } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { usePermissions } from '@/hooks/use-permissions';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { tr } from '@/i18n/tr';

export function AppSidebar() {
    const { owner } = usePermissions();
    const billing: NavItem[] = [
        { title: tr('Inicio'), to: '/', icon: Home },
        { title: tr('Nueva factura'), to: '/invoices/new', icon: FilePlus2 },
        { title: tr('Otros comprobantes'), to: '/vouchers/new', icon: FileDiff },
        { title: tr('Emisión masiva'), to: '/invoices/bulk', icon: SheetIcon },
        { title: tr('Proformas'), to: '/quotes', icon: ClipboardList },
        { title: tr('Recurrentes'), to: '/recurring', icon: Repeat },
        { title: tr('Comprobantes'), to: '/documents', icon: FileText },
        { title: tr('Compras recibidas'), to: '/purchases', icon: Inbox },
        { title: tr('Reportes'), to: '/reports', icon: ChartColumn },
    ];
    const data: NavItem[] = [
        { title: tr('Contactos'), to: '/contacts', icon: UsersIcon },
        { title: tr('Catálogo'), to: '/catalog', icon: BookOpen },
        { title: tr('Emisores'), to: '/issuers', icon: Building2 },
        ...(owner ? [{ title: 'Webhooks', to: '/webhooks', icon: Webhook }, { title: tr('Claves de API'), to: '/api-keys', icon: KeyRound }] : []),
    ];
    return (
        <Sidebar collapsible="icon" variant="sidebar">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link to="/">
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>
            <SidebarContent>
                <NavMain label={tr('Facturación')} items={billing} />
                <NavMain label={tr('Datos')} items={data} />
            </SidebarContent>
            <SidebarFooter><NavUser /></SidebarFooter>
        </Sidebar>
    );
}
