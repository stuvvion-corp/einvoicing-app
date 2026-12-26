import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { isActiveLink, type NavEntry, type NavLeaf } from '@/components/sidebar-links';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useSidebar } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';

const ITEM = 'group/nav-item flex w-full items-center gap-2 overflow-hidden rounded-md p-2 text-left text-sm transition-colors text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:size-8';
const ACTIVE = 'bg-sidebar-accent font-medium text-sidebar-accent-foreground';

const Icon = ({ icon, active, size = 16 }: { icon: NavEntry['icon']; active?: boolean; size?: number }) => (
    <HugeiconsIcon icon={icon} size={size} className={cn('shrink-0 transition-colors group-hover/nav-item:text-primary', active && 'text-primary')} />
);

/** Menú principal con el mismo dibujo que StuvGraph Studio: lista plana con grupos plegables. */
export function NavMain({ items }: { items: NavEntry[] }) {
    return (
        <ul className="flex w-full min-w-0 flex-col gap-0.5">
            {items.map((item) => 'children' in item ? <Group key={item.title} {...item} /> : <Leaf key={item.to} item={item} />)}
        </ul>
    );
}

function useActive() {
    const { pathname, search } = useLocation();
    return (to: string) => isActiveLink(to, pathname, search);
}

function Leaf({ item, child = false }: { item: NavLeaf; child?: boolean }) {
    const active = useActive()(item.to);
    const { setOpenMobile } = useSidebar();
    return (
        <li>
            <Link to={item.to} title={item.title} aria-current={active ? 'page' : undefined} onClick={() => setOpenMobile(false)}
                className={cn(ITEM, child && 'px-2 py-1.5', active && ACTIVE)}>
                <Icon icon={item.icon} active={active} size={child ? 14 : 16} />
                <span className="truncate group-data-[collapsible=icon]:hidden">{item.title}</span>
            </Link>
        </li>
    );
}

function Group({ title, icon, children }: { title: string; icon: NavEntry['icon']; children: NavLeaf[] }) {
    const isActive = useActive();
    const active = children.some((c) => isActive(c.to));
    const [open, setOpen] = useState(active);
    const { state, isMobile } = useSidebar();
    useEffect(() => { if (active) setOpen(true); }, [active]);

    if (state === 'collapsed' && !isMobile) {
        return (
            <li>
                <DropdownMenu>
                    <DropdownMenuTrigger className={cn(ITEM, active && ACTIVE)} aria-label={title}><Icon icon={icon} active={active} /></DropdownMenuTrigger>
                    <DropdownMenuContent side="right" align="start" className="min-w-56">
                        <DropdownMenuLabel>{title}</DropdownMenuLabel>
                        {children.map((c) => <DropdownMenuItem key={c.to} asChild><Link to={c.to}><HugeiconsIcon icon={c.icon} size={14} />{c.title}</Link></DropdownMenuItem>)}
                    </DropdownMenuContent>
                </DropdownMenu>
            </li>
        );
    }

    return (
        <li>
            <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={cn(ITEM, active && 'font-medium text-sidebar-accent-foreground')}>
                <Icon icon={icon} active={active} />
                <span className="flex-1 truncate">{title}</span>
                <HugeiconsIcon icon={ArrowRight01Icon} size={14} className={cn('size-3.5 shrink-0 transition-transform', open && 'rotate-90')} />
            </button>
            {open && <ul className="ml-4 mt-0.5 flex flex-col gap-0.5 border-l border-sidebar-border pl-3">{children.map((c) => <Leaf key={c.to} item={c} child />)}</ul>}
        </li>
    );
}
