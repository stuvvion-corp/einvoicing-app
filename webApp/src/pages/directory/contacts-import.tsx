import { FileDown, Upload } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api, errorMessage } from '@/lib/api';
import { downloadText, fetchText } from '@/lib/invoicing';
import { tr } from '@/i18n/tr';

type ImportResult = { created: number; updated: number; errors: string[] };

/** Importación masiva desde CSV (`POST /contacts/import`) con la plantilla del servidor. */
export function ContactsImport({ onImported }: { onImported: () => Promise<void> }) {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState<ImportResult | null>(null);
    const [error, setError] = useState<string | null>(null);

    const template = async () => {
        setError(null);
        try { downloadText(await fetchText('api/v1/contacts/import/template', 'text/csv'), 'contactos.csv', 'text/csv'); }
        catch (e) { setError(errorMessage(e)); }
    };
    const upload = async (file: File) => {
        setBusy(true); setError(null); setResult(null);
        try {
            setResult(await api.post<ImportResult>('api/v1/contacts/import', { csv: await file.text() }));
            await onImported();
        } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
    };

    return (
        <>
            <Button variant="outline" onClick={() => { setResult(null); setError(null); setOpen(true); }}><Upload />{tr('Importar')}</Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <DialogHeader><DialogTitle>{tr('Importar contactos')}</DialogTitle><DialogDescription>{tr('Archivo CSV con las columnas de la plantilla.')}</DialogDescription></DialogHeader>
                    <Button variant="outline" className="w-fit" onClick={template}><FileDown />{tr('Descargar plantilla')}</Button>
                    <Input type="file" accept=".csv,text/csv" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void upload(f); }} />
                    {busy && <p className="text-sm text-muted-foreground">{tr('Importando…')}</p>}
                    {error && <Alert variant="destructive">{error}</Alert>}
                    {result && <Alert>{result.created}{' '}{tr('creados ·')}{' '}{result.updated}{' '}{tr('actualizados ·')}{' '}{result.errors.length}{' '}{tr('con error')}</Alert>}
                    {!!result?.errors.length && <ul className="max-h-40 overflow-y-auto text-sm text-destructive">{result.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
                </DialogContent>
            </Dialog>
        </>
    );
}
