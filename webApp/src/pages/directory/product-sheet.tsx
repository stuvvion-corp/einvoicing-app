import { Upload, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Field } from '@/components/shared/form-dialog';
import { NativeSelect } from '@/components/shared/native-select';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { useApi } from '@/hooks/use-api';
import { api, errorMessage } from '@/lib/api';
import { money } from '@/lib/format';
import { DECIMAL, VAT_RATES, previewTotals } from '@/lib/invoicing';
import type { CatalogItem } from '@/lib/invoicing-types';
import { organizationName } from '@/lib/sso';
import { tr } from '@/i18n/tr';
import { toDetails, toForm, validDetails } from './catalog-details-model';
import { shrinkImage } from './catalog-image';
import { ProductDetails } from './product-details';

const VAT_PERCENT: Record<string, number> = { FIVE: 5, TWELVE: 12, THIRTEEN: 13, FOURTEEN: 14, FIFTEEN: 15 };

export const KINDS: Record<string, string> = { PRODUCT: tr('Producto'), SERVICE: tr('Servicio') };

/** Alta y edición de un producto, con vista previa de lo que se cobraría (como el catálogo de Stripe). */
export function ProductSheet({ item, onClose, onSaved }: { item: CatalogItem | null; onClose: () => void; onSaved: () => Promise<unknown> }) {
    const [f, setF] = useState({
        code: item?.code ?? '', name: item?.name ?? '', description: item?.description ?? '', kind: item?.kind ?? 'PRODUCT',
        unitPrice: item ? String(item.unitPrice) : '', vatRate: item?.vatRate ?? 'FIFTEEN',
    });
    const [details, setDetails] = useState(() => toForm(item?.details));
    // Se escribe el PVP y se despeja el neto; null = se muestra el calculado.
    const [pvp, setPvp] = useState<string | null>(null);
    // undefined = sin cambios; '' = quitar; base64 = nueva.
    const [image, setImage] = useState<string | undefined>(undefined);
    const stored = useApi<{ image: string; type: string }>(item?.hasImage ? `api/v1/catalog/${encodeURIComponent(item.id)}/image` : null, { v: item?.updatedAt });
    const [quantity, setQuantity] = useState('1');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const preview = image !== undefined ? (image ? `data:image/jpeg;base64,${image}` : null)
        : stored.data ? `data:${stored.data.type};base64,${stored.data.image}` : null;
    const priceOk = DECIMAL.test(f.unitPrice);
    const valid = (!item || !!f.code.trim()) && !!f.name.trim() && priceOk && validDetails(details);
    const rate = 1 + (VAT_PERCENT[f.vatRate] ?? 0) / 100;
    const priceWithVat = pvp ?? (priceOk ? (Number(f.unitPrice) * rate).toFixed(2) : '');
    // Mismo cálculo que la factura.
    const totals = priceOk && DECIMAL.test(quantity)
        ? previewTotals([{ mainCode: 'X', description: 'X', quantity, unitPrice: f.unitPrice, discount: '0', vat: f.vatRate }]) : null;

    const pick = async (file: File) => {
        setError(null);
        try { setImage(await shrinkImage(file)); } catch (e) { setError(errorMessage(e)); }
    };
    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (busy || !valid) return;
        setBusy(true); setError(null);
        try {
            // unitPrice como número JSON exacto (BigDecimal en el backend)
            const body = { code: f.code.trim(), name: f.name.trim(), description: f.description.trim(), kind: f.kind, unitPrice: Number(f.unitPrice), vatRate: f.vatRate, image, details: toDetails(details) };
            if (item) await api.put(`api/v1/catalog/${encodeURIComponent(item.id)}`, body); else await api.post('api/v1/catalog', { ...body, companyName: await organizationName() });
            await onSaved();
            onClose();
        } catch (err) { setError(errorMessage(err)); setBusy(false); }
    };

    return (
        <Sheet open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
            <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:max-w-3xl">
                <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
                    <SheetHeader className="border-b">
                        <SheetTitle>{item ? tr('Editar producto') : tr('Agregar un producto')}</SheetTitle>
                        <SheetDescription>{tr('Quedará disponible al crear facturas y proformas.')}</SheetDescription>
                    </SheetHeader>
                    <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                        <div className="grid content-start gap-4 p-4">
                            <Field label={tr('Nombre')}><Input autoFocus value={f.name} maxLength={300} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
                            <Field label={tr('Descripción (opcional)')}><Textarea rows={3} value={f.description} maxLength={2000} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
                            <div className="grid gap-1.5">
                                <span className="text-sm font-medium">{tr('Imagen (opcional)')}</span>
                                <div className="flex items-center gap-3">
                                    {preview && <img alt="" src={preview} className="size-16 rounded-lg border object-cover" />}
                                    <Button type="button" variant="outline" size="sm" asChild>
                                        <label className="cursor-pointer"><Upload />{tr('Subir')}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only"
                                            onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void pick(file); }} /></label>
                                    </Button>
                                    {preview && <Button type="button" variant="ghost" size="sm" onClick={() => setImage('')}><X />{tr('Quitar')}</Button>}
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3 border-t pt-4">
                                <Field label={tr('Precio unitario (sin IVA)')}><Input inputMode="decimal" placeholder="0.00" value={f.unitPrice} onChange={(e) => { setPvp(null); setF({ ...f, unitPrice: e.target.value.trim() }); }} /></Field>
                                <Field label={tr('Precio con IVA (PVP)')}><Input inputMode="decimal" placeholder="0.00" value={priceWithVat} onChange={(e) => {
                                    const v = e.target.value.trim(); setPvp(v);
                                    setF({ ...f, unitPrice: DECIMAL.test(v) ? String(Number((Number(v) / rate).toFixed(6))) : '' });
                                }} /></Field>
                                <Field label={tr('IVA')}><NativeSelect value={f.vatRate} onChange={(e) => { setPvp(null); setF({ ...f, vatRate: e.target.value }); }}>{Object.entries(VAT_RATES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect></Field>
                                <Field label={tr('Tipo')}><NativeSelect value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect></Field>
                                <Field label={tr('Código')}><Input value={f.code} maxLength={25} placeholder={item ? undefined : tr('Automático')} onChange={(e) => setF({ ...f, code: e.target.value })} /></Field>
                            </div>
                            <ProductDetails value={details} onChange={setDetails} />
                        </div>
                        <aside className="grid content-start gap-4 border-t bg-muted/40 p-4 md:border-t-0 md:border-l">
                            <h3 className="text-base font-semibold">{tr('Vista previa')}</h3>
                            <div className="grid gap-1">
                                <span className="font-medium break-words">{f.name.trim() || tr('Nombre del producto')}</span>
                                {f.description.trim() && <span className="text-sm break-words text-muted-foreground">{f.description.trim()}</span>}
                            </div>
                            <Field label={tr('Cantidad')}><Input inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value.trim())} /></Field>
                            <div className="grid gap-2 border-t pt-3 text-sm">
                                <div className="flex justify-between"><span>{tr('Subtotal')}</span><span>{money(totals?.subtotal ?? 0)}</span></div>
                                {totals?.taxes.map((t) => <div key={t.rate} className="flex justify-between"><span>{t.label}</span><span>{money(t.amount)}</span></div>)}
                                <div className="flex justify-between border-t pt-2 text-base font-semibold"><span>{tr('Total')}</span><span>{money(totals?.total ?? 0)}</span></div>
                            </div>
                        </aside>
                    </div>
                    <SheetFooter className="border-t">
                        {error && <Alert variant="destructive">{error}</Alert>}
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{tr('Cancelar')}</Button>
                            <Button type="submit" disabled={busy || !valid}>{busy ? tr('Guardando…') : item ? tr('Guardar') : tr('Agregar producto')}</Button>
                        </div>
                    </SheetFooter>
                </form>
            </SheetContent>
        </Sheet>
    );
}
