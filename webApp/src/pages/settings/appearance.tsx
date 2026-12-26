import { HugeiconsIcon } from '@hugeicons/react';
import { THEMES } from '@/components/theme-switcher';
import { useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';
import { tr } from '@/i18n/tr';

export default function AppearancePage() {
    const { appearance, setAppearance } = useAppearance();
    return (
        <section className="rounded-2xl border border-border/60 p-3 sm:p-4">
            <header className="px-2 pb-3 pt-2">
                <h2 className="text-lg font-semibold">{tr('Tema')}</h2>
                <p className="text-sm text-muted-foreground">{tr('La cuenta y la seguridad se administran en STUVVION Management.')}</p>
            </header>
            <div className="rounded-xl border border-border/60 bg-muted/20 p-4">
                <div className="inline-flex gap-1 rounded-lg bg-muted p-1">
                    {THEMES.map((t) => (
                        <button key={t.value} type="button" aria-pressed={appearance === t.value} onClick={() => setAppearance(t.value)}
                            className={cn('flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm transition-colors', appearance === t.value ? 'bg-background shadow-xs' : 'text-muted-foreground hover:text-foreground')}>
                            <HugeiconsIcon icon={t.icon} size={16} />{t.label}
                        </button>
                    ))}
                </div>
            </div>
        </section>
    );
}
