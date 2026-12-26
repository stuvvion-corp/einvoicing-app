import type { ColumnDef } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ExcelImport } from '@/components/shared/excel-import';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Field, FormDialog } from '@/components/shared/form-dialog';
import { NativeSelect } from '@/components/shared/native-select';
import { TaxpayerLookup } from '@/components/shared/taxpayer-lookup';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { Actions, Muted, NameCell } from '@/components/table/cells';
import { DataTable } from '@/components/table/datatable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApi } from '@/hooks/use-api';
import { api } from '@/lib/api';
import { BUYER_ID_TYPES, idTypeFor } from '@/lib/invoicing';
import type { Contact, Page } from '@/lib/invoicing-types';
import { Pager } from './pager';
import { tr } from '@/i18n/tr';

const KINDS: Record<string, string> = { CUSTOMER: tr('Cliente'), SUPPLIER: tr('Proveedor'), BOTH: tr('Cliente y proveedor') };
const EMPTY = { kind: 'CUSTOMER', idType: '05', identification: '', legalName: '', tradeName: '', email: '', phone: '', address: '' };
const LIMIT = 25;

/** Contactos (`/contacts`): búsqueda, alta, edición y baja. */
export default function Contacts() {
    const [q, setQ] = useState('');
    const [query, setQuery] = useState('');
    const [offset, setOffset] = useState(0);
    const page = useApi<Page<Contact>>('api/v1/contacts', { q: query, limit: LIMIT, offset });
    const [editing, setEditing] = useState<Contact | null>(null);
    const [open, setOpen] = useState(false);
    const [deleting, setDeleting] = useState<Contact | null>(null);
    const [f, setF] = useState(EMPTY);

    const edit = (c: Contact | null) => {
        setEditing(c);
        setF(c ? { kind: c.kind, idType: c.idType, identification: c.identification, legalName: c.legalName, tradeName: c.tradeName ?? '', email: c.email ?? '', phone: c.phone ?? '', address: c.address ?? '' } : EMPTY);
        setOpen(true);
    };
    const columns = useMemo<ColumnDef<Contact>[]>(() => [
        { id: 'n', header: tr('Contacto'), cell: ({ row }) => <NameCell title={row.original.legalName} subtitle={row.original.tradeName} /> },
        { id: 'i', header: tr('Identificación'), cell: ({ row }) => <Muted>{BUYER_ID_TYPES[row.original.idType] ?? row.original.idType} {row.original.identification}</Muted> },
        { id: 'k', header: tr('Tipo'), cell: ({ row }) => <Muted>{KINDS[row.original.kind] ?? row.original.kind}</Muted>, meta: { className: 'hidden md:table-cell' } },
        { id: 'e', header: tr('Correo'), cell: ({ row }) => <Muted>{row.original.email ?? '—'}</Muted>, meta: { className: 'hidden md:table-cell' } },
        { id: 'a', header: '', cell: ({ row }) => <Actions><Button size="sm" variant="outline" onClick={() => edit(row.original)}>{tr('Editar')}</Button><Button size="sm" variant="ghost" onClick={() => setDeleting(row.original)}>{tr('Eliminar')}</Button></Actions> },
    ], []);
    const nul = (v: string) => v.trim() || null;
    const valid = !!f.identification.trim() && !!f.legalName.trim() && (!f.email || f.email.includes('@'));

    return (
        <>
            <PageHeader title={tr('Contactos')} description={page.data ? `${page.data.total} registrados` : undefined} actions={<div className="flex flex-wrap gap-2"><ExcelImport resource="contacts" title={tr('Importar contactos')} onImported={page.reload} /><Button onClick={() => edit(null)}><Plus />{tr('Nuevo contacto')}</Button></div>} />
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setOffset(0); setQuery(q.trim()); }}><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Nombre o identificación')} /><Button type="submit">{tr('Buscar')}</Button></form>
            <QueryState loading={page.loading} error={page.error} onRetry={page.reload}><DataTable columns={columns} data={page.data?.items ?? []} emptyState={tr('Sin contactos')} /></QueryState>
            <Pager offset={offset} total={page.data?.total ?? 0} limit={LIMIT} onOffset={setOffset} />
            <FormDialog open={open} onOpenChange={setOpen} title={editing ? tr('Editar contacto') : tr('Nuevo contacto')} submitLabel={tr('Guardar')} canSubmit={valid}
                onSubmit={async () => {
                    const body = { kind: f.kind, idType: f.idType, identification: f.identification.trim(), legalName: f.legalName.trim(), tradeName: nul(f.tradeName), email: nul(f.email), phone: nul(f.phone), address: nul(f.address) };
                    if (editing) await api.put(`api/v1/contacts/${encodeURIComponent(editing.id)}`, body); else await api.post('api/v1/contacts', body);
                    await page.reload();
                }}>
                <div className="grid grid-cols-2 gap-3">
                    {open && (f.idType === '04' || f.idType === '05') && <div className="col-span-2 empty:hidden"><TaxpayerLookup key={editing?.id ?? 'new'} identification={f.identification} onFound={(t) => setF((c) => ({
                        ...c, legalName: t.legalName, tradeName: t.tradeName ?? c.tradeName, address: t.address ?? c.address,
                    }))} /></div>}
                    <div className="col-span-2"><Field label={tr('Cédula o RUC')}><Input autoFocus value={f.identification} onChange={(e) => { const identification = e.target.value.trim(); setF((c) => ({ ...c, identification, idType: idTypeFor(identification, c.idType) })); }} /></Field></div>
                    <Field label={tr('Tipo de contacto')}><NativeSelect value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect></Field>
                    <Field label={tr('Tipo de identificación')}><NativeSelect value={f.idType} onChange={(e) => setF({ ...f, idType: e.target.value })}>{Object.entries(BUYER_ID_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect></Field>
                    <Field label={tr('Razón social')}><Input value={f.legalName} onChange={(e) => setF({ ...f, legalName: e.target.value })} /></Field>
                    <Field label={tr('Nombre comercial')}><Input value={f.tradeName} onChange={(e) => setF({ ...f, tradeName: e.target.value })} /></Field>
                    <Field label={tr('Correo')}><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value.trim() })} /></Field>
                    <Field label={tr('Teléfono')}><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
                    <Field label={tr('Dirección')}><Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
                </div>
            </FormDialog>
            <ConfirmDialog open={!!deleting} onOpenChange={(o) => { if (!o) setDeleting(null); }} title={tr('Eliminar contacto')}
                description={tr('Se eliminará {n}. Los comprobantes ya emitidos no cambian.', { n: deleting?.legalName ?? '' })} confirmLabel={tr('Eliminar')} destructive
                onConfirm={async () => { if (deleting) { await api.del(`api/v1/contacts/${encodeURIComponent(deleting.id)}`); await page.reload(); } }} />
        </>
    );
}
