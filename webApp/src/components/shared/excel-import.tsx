import { FileDown, Upload } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ApiError, errorMessage } from '@/lib/api';
import { downloadBinary } from '@/lib/invoicing';
import { gateway } from '@/lib/session';
import { organizationName } from '@/lib/sso';
import { tr } from '@/i18n/tr';

type ImportResult = { created: number; updated: number; errors: string[] };
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Carga masiva desde Excel o CSV (`POST /{resource}/import/file`) con la plantilla del servidor. */
export function ExcelImport({ resource, title, onImported }: { resource: 'catalog' | 'contacts'; title: string; onImported: () => Promise<void> }) {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState<ImportResult | null>(null);
    const [error, setError] = useState<string | null>(null);

    const template = async () => {
        setError(null);
        try { await downloadBinary(`api/v1/${resource}/import/template.xlsx`, resource === 'catalog' ? 'catalogo.xlsx' : 'contactos.xlsx', XLSX); }
        catch (e) { setError(errorMessage(e)); }
    };
    const upload = async (file: File) => {
        setBusy(true); setError(null); setResult(null);
        try {
            if (file.size > 2_000_000) throw new Error(tr('El archivo admite hasta 2 MB.'));
            const company = resource === 'catalog' ? await organizationName() : null;
            const r = await gateway.importFile(resource, new Int8Array(await file.arrayBuffer()), company);
            if (r.status !== 200) throw new ApiError(r.status, r.errorMessage ?? `Error HTTP ${r.status}`);
            setResult(JSON.parse(r.body) as ImportResult);
            await onImported();
        } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
    };

    return (
        <>
            <Button variant="outline" onClick={() => { setResult(null); setError(null); setOpen(true); }}><Upload />{tr('Importar Excel')}</Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{tr('1. Descarga la plantilla. 2. Llénala en Excel. 3. Súbela aquí.')}</DialogDescription></DialogHeader>
                    <Button variant="outline" className="w-fit" onClick={template}><FileDown />{tr('Descargar plantilla')}</Button>
                    <Input type="file" accept=".xlsx,.csv" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void upload(f); }} />
                    {busy && <p className="text-sm text-muted-foreground">{tr('Importando…')}</p>}
                    {error && <Alert variant="destructive">{error}</Alert>}
                    {result && <Alert>{result.created}{' '}{tr('creados ·')}{' '}{result.updated}{' '}{tr('actualizados ·')}{' '}{result.errors.length}{' '}{tr('con error')}</Alert>}
                    {!!result?.errors.length && <ul className="max-h-40 overflow-y-auto text-sm text-destructive">{result.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
                </DialogContent>
            </Dialog>
        </>
    );
}
