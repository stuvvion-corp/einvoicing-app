import { FileDown, FolderOpen, Loader2, Paperclip, Upload, X } from 'lucide-react';
import { useState, type DragEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ApiError, errorMessage } from '@/lib/api';
import { downloadBinary } from '@/lib/invoicing';
import { gateway } from '@/lib/session';
import { organizationName } from '@/lib/sso';
import { cn } from '@/lib/utils';
import { tr } from '@/i18n/tr';

type ImportResult = { created: number; updated: number; errors: string[] };
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const size = (bytes: number) => bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`;

/** Carga masiva desde Excel o CSV (`POST /{resource}/import/file`) con la plantilla del servidor. */
export function ExcelImport({ resource, title, onImported }: { resource: 'catalog' | 'contacts'; title: string; onImported: () => Promise<void> }) {
    const [open, setOpen] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [dragging, setDragging] = useState(false);
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState<ImportResult | null>(null);
    const [error, setError] = useState<string | null>(null);

    const template = async () => {
        setError(null);
        try { await downloadBinary(`api/v1/${resource}/import/template.xlsx`, resource === 'catalog' ? 'catalogo.xlsx' : 'contactos.xlsx', XLSX); }
        catch (e) { setError(errorMessage(e)); }
    };
    const choose = (chosen?: File) => {
        if (!chosen || busy) return;
        setResult(null);
        const problem = !/\.(xlsx|csv)$/i.test(chosen.name) ? tr('Usa un archivo .xlsx o .csv.') : chosen.size > 2_000_000 ? tr('El archivo admite hasta 2 MB.') : null;
        setError(problem);
        setFile(problem ? null : chosen);
    };
    const drop = (e: DragEvent) => { e.preventDefault(); setDragging(false); choose(e.dataTransfer.files[0]); };
    const upload = async () => {
        if (!file || busy) return;
        setBusy(true); setError(null);
        try {
            const company = resource === 'catalog' ? await organizationName() : null;
            const r = await gateway.importFile(resource, new Int8Array(await file.arrayBuffer()), company);
            if (r.status !== 200) throw new ApiError(r.status, r.errorMessage ?? `Error HTTP ${r.status}`);
            // La respuesta omite los valores por defecto (0 y lista vacía).
            setResult({ created: 0, updated: 0, errors: [], ...(JSON.parse(r.body) as Partial<ImportResult>) });
            await onImported();
        } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
    };

    return (
        <>
            <Button variant="outline" onClick={() => { setFile(null); setResult(null); setError(null); setOpen(true); }}><Upload />{tr('Importar Excel')}</Button>
            <Dialog open={open} onOpenChange={(o) => { if (!busy) setOpen(o); }}>
                <DialogContent className="gap-0 p-0 sm:max-w-lg">
                    <DialogHeader className="px-6 pt-6 pb-4 text-center">
                        <DialogTitle>{title}</DialogTitle>
                        <DialogDescription>{tr('Llena la plantilla y súbela para cargar varios registros a la vez.')}</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-3 px-6 pb-5">
                        {!result && <>
                            <label onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={drop}
                                className={cn('grid cursor-pointer justify-items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors focus-within:border-ring hover:bg-muted/40', dragging && 'border-primary bg-muted/60')}>
                                <FolderOpen className="size-10 text-muted-foreground" aria-hidden />
                                <span className="text-sm font-medium">{tr('Arrastra tu archivo aquí')}</span>
                                <span className="text-xs text-muted-foreground">{tr('o haz clic para buscarlo (.xlsx o .csv, máx. 2 MB)')}</span>
                                <span className="mt-1 rounded-lg border bg-background px-3 py-1.5 text-sm font-medium shadow-xs">{tr('Seleccionar archivo')}</span>
                                <input type="file" accept=".xlsx,.csv" className="sr-only" disabled={busy} onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
                            </label>
                            <Button type="button" variant="link" size="sm" className="w-fit justify-self-center" onClick={template}><FileDown />{tr('Descargar plantilla')}</Button>
                        </>}
                        {file && (
                            <div className="flex items-center gap-3 rounded-lg border bg-muted/30 px-3 py-2.5 text-sm">
                                <Paperclip className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                                <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
                                {busy && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label={tr('Importando…')} />}
                                <span className="shrink-0 text-xs text-muted-foreground">{size(file.size)}</span>
                                {!busy && !result && <Button type="button" variant="ghost" size="icon-sm" aria-label={tr('Quitar')} onClick={() => setFile(null)}><X /></Button>}
                            </div>
                        )}
                        {error && <Alert variant="destructive">{error}</Alert>}
                        {result && <Alert>{result.created}{' '}{tr('creados ·')}{' '}{result.updated}{' '}{tr('actualizados ·')}{' '}{result.errors.length}{' '}{tr('con error')}</Alert>}
                        {!!result?.errors.length && <ul className="max-h-40 overflow-y-auto text-sm text-destructive">{result.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
                    </div>
                    <div className="flex justify-between gap-2 border-t px-6 py-4">
                        {result ? <Button className="ms-auto" onClick={() => setOpen(false)}>{tr('Listo')}</Button> : <>
                            <Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>{tr('Cancelar')}</Button>
                            <Button disabled={!file || busy} onClick={() => void upload()}>{busy ? tr('Importando…') : tr('Importar')}</Button>
                        </>}
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
