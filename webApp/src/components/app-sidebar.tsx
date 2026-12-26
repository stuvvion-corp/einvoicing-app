import {
    ApiIcon, ArrowLeft01Icon, Building02Icon, BookOpen02Icon, ChartColumnIcon, DashboardSpeed02Icon, DeliveryTruck01Icon, File01Icon, FileAddIcon,
    FileMinusIcon, InboxIcon, Invoice01Icon, LegalDocument01Icon, RepeatIcon, Settings02Icon, ShoppingBag01Icon, TableIcon,
    TaskDaily01Icon, UserMultipleIcon, WebhookIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, useLocation } from 'react-router-dom';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import type { NavEntry } from '@/components/sidebar-links';
import { TeamSwitcher } from '@/components/team-switcher';
import { ThemeSwitcher } from '@/components/theme-switcher';
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { usePermissions } from '@/hooks/use-permissions';
import { settingsPages } from '@/layouts/settings/nav';
import { tr } from '@/i18n/tr';

export function AppSidebar() {
    const { pathname } = useLocation();
    if (pathname === '/settings' || pathname.startsWith('/settings/')) return <SettingsSidebar />;
    return <MainSidebar />;
}

function MainSidebar() {
    const { owner } = usePermissions();
    const items: NavEntry[] = [
        { title: 'Dashboard', to: '/', icon: DashboardSpeed02Icon },
        {
            title: tr('Emitir'), icon: FileAddIcon,
            children: [
                { title: tr('Factura'), to: '/invoices/new', icon: Invoice01Icon },
                { title: tr('Nota de crédito'), to: '/vouchers/new?type=credit-notes', icon: FileMinusIcon },
                { title: tr('Nota de débito'), to: '/vouchers/new?type=debit-notes', icon: FileAddIcon },
                { title: tr('Guía de remisión'), to: '/vouchers/new?type=dispatch-guides', icon: DeliveryTruck01Icon },
                { title: tr('Retención'), to: '/vouchers/new?type=withholdings', icon: LegalDocument01Icon },
                { title: tr('Liquidación'), to: '/vouchers/new?type=purchase-settlements', icon: ShoppingBag01Icon },
                { title: tr('Emisión masiva'), to: '/invoices/bulk', icon: TableIcon },
            ],
        },
        { title: tr('Comprobantes'), to: '/documents', icon: File01Icon },
        { title: tr('Compras recibidas'), to: '/purchases', icon: InboxIcon },
        { title: tr('Proformas'), to: '/quotes', icon: TaskDaily01Icon },
        { title: tr('Recurrentes'), to: '/recurring', icon: RepeatIcon },
        { title: tr('Reportes'), to: '/reports', icon: ChartColumnIcon },
        { title: tr('Contactos'), to: '/contacts', icon: UserMultipleIcon },
        { title: tr('Catálogo'), to: '/catalog', icon: BookOpen02Icon },
        { title: tr('Emisores'), to: '/issuers', icon: Building02Icon },
        ...(owner ? [{ title: 'Webhooks', to: '/webhooks', icon: WebhookIcon }, { title: tr('Claves de API'), to: '/api-keys', icon: ApiIcon }] : []),
        { title: tr('Ajustes'), to: '/settings/appearance', icon: Settings02Icon },
    ];
    return (
        <Frame header={<TeamSwitcher />}>
            <div className="px-2">
                <NavMain items={items} />
                <ThemeSwitcher />
            </div>
        </Frame>
    );
}

/** En Ajustes el menú principal se reemplaza, como en StuvGraph. */
function SettingsSidebar() {
    return (
        <Frame header={(
            <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton asChild tooltip={tr('Volver')}>
                        <Link to="/"><HugeiconsIcon icon={ArrowLeft01Icon} size={16} /><span>{tr('Volver')}</span></Link>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>
        )}>
            <SidebarGroup>
                <TeamSwitcher />
                <div className="mt-1">
                    <NavMain items={settingsPages} />
                </div>
            </SidebarGroup>
        </Frame>
    );
}

function Frame({ header, children }: { header: React.ReactNode; children: React.ReactNode }) {
    return (
        <Sidebar collapsible="icon" variant="sidebar">
            <SidebarHeader className="mb-2 border-b border-sidebar-border/50">{header}</SidebarHeader>
            <SidebarContent>{children}</SidebarContent>
            <SidebarFooter className="mt-2 border-t border-sidebar-border/50"><NavUser /></SidebarFooter>
        </Sidebar>
    );
}
