import { ArrowRight01Icon, LaptopPhoneSyncIcon, Moon02Icon, Sun03Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useSidebar } from '@/components/ui/sidebar';
import { type Appearance, useAppearance } from '@/hooks/use-appearance';
import { tr } from '@/i18n/tr';

export const THEMES: { value: Appearance; label: string; icon: typeof Sun03Icon }[] = [
    { value: 'light', label: tr('Claro'), icon: Sun03Icon },
    { value: 'dark', label: tr('Oscuro'), icon: Moon02Icon },
    { value: 'system', label: tr('Sistema'), icon: LaptopPhoneSyncIcon },
];

export function ThemeSwitcher() {
    const { appearance, setAppearance } = useAppearance();
    const { isMobile } = useSidebar();
    const current = THEMES.find((t) => t.value === appearance) ?? THEMES[0];
    return (
        <DropdownMenu>
            <DropdownMenuTrigger className="group/theme mt-0.5 flex w-full items-center gap-2 rounded-md p-2 text-left text-sm text-sidebar-foreground hover:bg-sidebar-accent data-[state=open]:bg-sidebar-accent group-data-[collapsible=icon]:size-8">
                <HugeiconsIcon icon={current.icon} size={16} className="shrink-0" />
                <span className="flex-1 truncate group-data-[collapsible=icon]:hidden">{current.label}</span>
                <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="size-3.5 transition-transform group-data-[state=open]/theme:rotate-90 group-data-[collapsible=icon]:hidden" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="min-w-56 rounded-lg" side={isMobile ? 'bottom' : 'right'} align="start" sideOffset={4}>
                <DropdownMenuLabel className="text-sm font-medium">{tr('Apariencia')}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {THEMES.map((t) => (
                    <DropdownMenuItem key={t.value} className="cursor-pointer gap-2 p-2" onSelect={() => setAppearance(t.value)}>
                        <HugeiconsIcon icon={t.icon} size={16} />
                        {t.label}
                        {t.value === appearance && <HugeiconsIcon icon={Tick02Icon} size={14} className="ml-auto" />}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
