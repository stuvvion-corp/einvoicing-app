import type { ColumnDef } from '@tanstack/react-table';
import { Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { ExcelImport } from '@/components/shared/excel-import';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { StatusBadge } from '@/components/shared/status-badge';
import { Actions, Muted, NameCell } from '@/components/table/cells';
import { DataTable } from '@/components/table/datatable';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApi } from '@/hooks/use-api';
import { api, errorMessage } from '@/lib/api';
import { dateTime, money } from '@/lib/format';
import { VAT_RATES } from '@/lib/invoicing';
import type { CatalogItem, Page } from '@/lib/invoicing-types';
import { tr } from '@/i18n/tr';
import { Pager } from './pager';
import { KINDS, ProductSheet } from './product-sheet';
import { ProductThumbnail } from './product-thumbnail';

const LIMIT = 25;
const FILTERS: Array<[string, string]> = [['ALL', tr('Todos')], ['ACTIVE', tr('Activos')], ['ARCHIVED', tr('Archivados')]];

/** Catálogo de productos y servicios (`/catalog`). */
export default function Catalog() {
    const [q, setQ] = useState('');
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState('ACTIVE');
    const [offset, setOffset] = useState(0);
    const page = useApi<Page<CatalogItem>>('api/v1/catalog', { q: query, status, limit: LIMIT, offset });
    const [sheet, setSheet] = useState<{ item: CatalogItem | null } | null>(null);
    const [archiving, setArchiving] = useState<CatalogItem | null>(null);
    const [error, setError] = useState<string | null>(null);

    const restore = async (i: CatalogItem) => {
        setError(null);
        try { await api.postEmpty(`api/v1/catalog/${encodeURIComponent(i.id)}/restore`); await page.reload(); }
        catch (e) { setError(errorMessage(e)); }
    };
    const columns = useMemo<ColumnDef<CatalogItem>[]>(() => [
        { id: 'n', header: tr('Nombre'), cell: ({ row }) => (
            <button type="button" className="flex max-w-xs items-center gap-3 text-left" onClick={() => setSheet({ item: row.original })}>
                <ProductThumbnail item={row.original} /><NameCell title={row.original.name} subtitle={row.original.code} />
            </button>) },
        { id: 'p', header: tr('Precio'), cell: ({ row }) => <div><div>{money(row.original.unitPrice)}</div><div className="text-xs text-muted-foreground">+ IVA {VAT_RATES[row.original.vatRate] ?? row.original.vatRate}</div></div> },
        { id: 'k', header: tr('Tipo'), cell: ({ row }) => <Muted>{KINDS[row.original.kind] ?? row.original.kind}</Muted>, meta: { className: 'hidden md:table-cell' } },
        { id: 'u', header: tr('Actualizado'), cell: ({ row }) => <Muted>{dateTime(row.original.updatedAt)}</Muted>, meta: { className: 'hidden lg:table-cell' } },
        { id: 's', header: tr('Estado'), cell: ({ row }) => <StatusBadge value={row.original.active ? 'ACTIVE' : 'ARCHIVED'} />, meta: { className: 'hidden sm:table-cell' } },
        { id: 'a', header: '', cell: ({ row }) => <Actions>
            <Button size="sm" variant="outline" onClick={() => setSheet({ item: row.original })}>{tr('Editar')}</Button>
            {row.original.active
                ? <Button size="sm" variant="ghost" onClick={() => setArchiving(row.original)}>{tr('Archivar')}</Button>
                : <Button size="sm" variant="ghost" onClick={() => void restore(row.original)}>{tr('Restaurar')}</Button>}
        </Actions> },
        // eslint-disable-next-line react-hooks/exhaustive-deps
    ], [page.reload]);

    return (
        <>
            <PageHeader title={tr('Catálogo de productos')} description={page.data ? tr('{n} ítems', { n: page.data.total }) : undefined}
                actions={<div className="flex flex-wrap gap-2"><ExcelImport resource="catalog" title={tr('Importar catálogo')} onImported={page.reload} /><Button onClick={() => setSheet({ item: null })}><Plus />{tr('Crear producto')}</Button></div>} />
            <div className="flex flex-wrap gap-2" role="group" aria-label={tr('Estado')}>
                {FILTERS.map(([value, label]) => <Button key={value} size="sm" variant={status === value ? 'default' : 'outline'} aria-pressed={status === value}
                    onClick={() => { setStatus(value); setOffset(0); }}>{label}</Button>)}
            </div>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setOffset(0); setQuery(q.trim()); }}><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Código o nombre')} /><Button type="submit" variant="outline"><Search />{tr('Buscar')}</Button></form>
            {error && <Alert variant="destructive">{error}</Alert>}
            <QueryState loading={page.loading} error={page.error} onRetry={page.reload}><DataTable columns={columns} data={page.data?.items ?? []} emptyState={tr('Sin ítems')} /></QueryState>
            <Pager offset={offset} total={page.data?.total ?? 0} limit={LIMIT} onOffset={setOffset} />
            {sheet && <ProductSheet key={sheet.item?.id ?? 'new'} item={sheet.item} onClose={() => setSheet(null)} onSaved={page.reload} />}
            <ConfirmDialog open={!!archiving} onOpenChange={(o) => { if (!o) setArchiving(null); }} title={tr('Archivar producto')}
                description={tr('{n} dejará de aparecer al facturar. Puedes restaurarlo desde Archivados.', { n: archiving?.name ?? '' })} confirmLabel={tr('Archivar')}
                onConfirm={async () => { if (archiving) { await api.del(`api/v1/catalog/${encodeURIComponent(archiving.id)}`); await page.reload(); } }} />
        </>
    );
}
