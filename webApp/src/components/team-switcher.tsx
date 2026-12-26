import { Check, ChevronsUpDown, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/ui/sidebar';
import { useIsMobile } from '@/hooks/use-mobile';
import { useSession } from '@/hooks/use-session';
import { organizationName } from '@/lib/sso';
import { tr } from '@/i18n/tr';

const Initial = ({ name }: { name: string }) => (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sm font-semibold uppercase text-sidebar-primary-foreground">{name.slice(0, 1)}</span>
);

/** Selector de equipo del estándar STUVVION (como en StuvGraph). Una cuenta pertenece a una sola organización. */
export function TeamSwitcher() {
    const signedIn = useSession()?.status === 'SIGNED_IN';
    const isMobile = useIsMobile();
    const { state } = useSidebar();
    const [name, setName] = useState('');
    const [query, setQuery] = useState('');
    useEffect(() => { if (signedIn) void organizationName().then((n) => n && setName(n)); }, [signedIn]);
    const current = name || 'STUVVION';
    const visible = current.toLowerCase().includes(query.trim().toLowerCase());

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu onOpenChange={(open) => { if (!open) setQuery(''); }}>
                    <SidebarMenuButton asChild size="lg" className="data-[state=open]:bg-sidebar-accent">
                        <DropdownMenuTrigger>
                            <Initial name={current} />
                            <span className="truncate text-sm font-medium">{current}</span>
                            <ChevronsUpDown className="ml-auto size-4 text-muted-foreground" />
                        </DropdownMenuTrigger>
                    </SidebarMenuButton>
                    <DropdownMenuContent className="min-w-64 rounded-lg" align="start" side={isMobile ? 'bottom' : state === 'collapsed' ? 'right' : 'bottom'}>
                        <div className="flex items-center gap-2 border-b px-2 pb-2">
                            <Search className="size-4 shrink-0 text-muted-foreground" />
                            <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.stopPropagation()}
                                placeholder={tr('Buscar equipo')} aria-label={tr('Buscar equipo')} className="h-8 w-full bg-transparent text-sm outline-none" />
                        </div>
                        <DropdownMenuLabel className="text-xs text-muted-foreground">{tr('Equipos')}</DropdownMenuLabel>
                        {visible && <DropdownMenuItem className="gap-2"><Initial name={current} /><span className="truncate">{current}</span><Check className="ml-auto size-4" /></DropdownMenuItem>}
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}
