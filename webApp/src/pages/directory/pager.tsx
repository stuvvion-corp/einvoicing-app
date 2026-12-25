import { Button } from '@/components/ui/button';
import { tr } from '@/i18n/tr';

export function Pager({ offset, total, limit, onOffset }: { offset: number; total: number; limit: number; onOffset: (o: number) => void }) {
    return (
        <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" disabled={offset === 0} onClick={() => onOffset(Math.max(0, offset - limit))}>{tr('Anterior')}</Button>
            <Button variant="outline" size="sm" disabled={offset + limit >= total} onClick={() => onOffset(offset + limit)}>{tr('Siguiente')}</Button>
        </div>
    );
}
