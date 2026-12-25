import { Monitor, Moon, Sun } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { type Appearance, useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';
import { tr } from '@/i18n/tr';

const opts: { v: Appearance; t: string; icon: typeof Sun }[] = [
    { v: 'light', t: tr('Claro'), icon: Sun }, { v: 'dark', t: tr('Oscuro'), icon: Moon }, { v: 'system', t: tr('Sistema'), icon: Monitor },
];

export default function AppearancePage() {
    const { appearance, setAppearance } = useAppearance();
    return (
        <Card>
            <CardHeader><CardTitle>{tr('Apariencia')}</CardTitle><CardDescription>{tr('Liquid Glass se adapta al modo claro u oscuro.')}</CardDescription></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">
                {opts.map(({ v, t, icon: Icon }) => (
                    <button key={v} type="button" onClick={() => setAppearance(v)} aria-pressed={appearance === v}
                        className={cn('glass-inset flex flex-col items-center gap-2 p-5 text-sm transition', appearance === v && 'outline-2 outline-primary')}>
                        <Icon className="size-5 text-primary" />{t}
                    </button>
                ))}
            </CardContent>
        </Card>
    );
}
