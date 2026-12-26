import type { ReactNode } from 'react';

/** Fila etiqueta/valor separada por línea punteada, como en los ajustes de StuvGraph. */
export function Row({ label, value }: { label: string; value: ReactNode }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dotted py-3 last:border-0">
            <span className="text-muted-foreground">{label}</span>
            <span className="font-medium">{value ?? '—'}</span>
        </div>
    );
}
