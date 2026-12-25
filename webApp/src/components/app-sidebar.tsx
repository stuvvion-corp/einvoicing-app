import { KeyRound, ChartColumn, Inbox, ClipboardList, BookOpen, Building2, FileDiff, FilePlus2, FileText, Home, Repeat, Sheet as SheetIcon, Users as UsersIcon, Webhook } from 'lucide-react';
import { Link } from 'react-router-dom';
import AppLogo from '@/components/app-logo';
import { NavMain, type NavItem } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { usePermissions } from '@/hooks/use-permissions';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';

export function AppSidebar() {
    const { owner } = usePermissions();
    const billing: NavItem[] = [
        { title: 'Inicio', to: '/', icon: Home },
        { title: 'Nueva factura', to: '/invoices/new', icon: FilePlus2 },
        { title: 'Otros comprobantes', to: '/vouchers/new', icon: FileDiff },
        { title: 'Emisión masiva', to: '/invoices/bulk', icon: SheetIcon },
        { title: 'Proformas', to: '/quotes', icon: ClipboardList },
        { title: 'Recurrentes', to: '/recurring', icon: Repeat },
        { title: 'Comprobantes', to: '/documents', icon: FileText },
        { title: 'Compras recibidas', to: '/purchases', icon: Inbox },
        { title: 'Reportes', to: '/reports', icon: ChartColumn },
    ];
    const data: NavItem[] = [
        { title: 'Contactos', to: '/contacts', icon: UsersIcon },
        { title: 'Catálogo', to: '/catalog', icon: BookOpen },
        { title: 'Emisores', to: '/issuers', icon: Building2 },
        ...(owner ? [{ title: 'Webhooks', to: '/webhooks', icon: Webhook }, { title: 'Claves de API', to: '/api-keys', icon: KeyRound }] : []),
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
                <NavMain label="Facturación" items={billing} />
                <NavMain label="Datos" items={data} />
            </SidebarContent>
            <SidebarFooter><NavUser /></SidebarFooter>
        </Sidebar>
    );
}
