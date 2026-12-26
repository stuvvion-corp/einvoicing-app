import { ArrowRight01Icon, LanguageSquareIcon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useSidebar } from '@/components/ui/sidebar';
import { setLanguage, storedLanguage, tr, type Language } from '@/i18n/tr';

export const LANGUAGES: { value: Language; label: string }[] = [
    { value: 'es', label: 'Español' },
    { value: 'en', label: 'English' },
    { value: 'auto', label: tr('El del navegador') },
];

export function LanguageSwitcher() {
    const { isMobile } = useSidebar();
    const stored = storedLanguage();
    const current = stored === 'auto' ? (document.documentElement.lang.startsWith('es') ? 'Español' : 'English') : LANGUAGES.find((l) => l.value === stored)?.label;
    return (
        <DropdownMenu>
            <DropdownMenuTrigger className="group/language mt-0.5 flex w-full items-center gap-2 rounded-md p-2 text-left text-sm text-sidebar-foreground hover:bg-sidebar-accent data-[state=open]:bg-sidebar-accent group-data-[collapsible=icon]:size-8">
                <HugeiconsIcon icon={LanguageSquareIcon} size={16} className="shrink-0" />
                <span className="flex-1 truncate group-data-[collapsible=icon]:hidden">{current}</span>
                <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="size-3.5 transition-transform group-data-[state=open]/language:rotate-90 group-data-[collapsible=icon]:hidden" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="min-w-56 rounded-lg" side={isMobile ? 'bottom' : 'right'} align="start" sideOffset={4}>
                <DropdownMenuLabel className="text-sm font-medium">{tr('Idioma')}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {LANGUAGES.map((l) => (
                    <DropdownMenuItem key={l.value} className="cursor-pointer gap-2 p-2" onSelect={() => setLanguage(l.value)}>
                        {l.label}
                        {l.value === stored && <HugeiconsIcon icon={Tick02Icon} size={14} className="ml-auto" />}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
