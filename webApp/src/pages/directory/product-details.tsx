import { Plus, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Field } from '@/components/shared/form-dialog';
import { NativeSelect } from '@/components/shared/native-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { tr } from '@/i18n/tr';
import { type DetailsForm, UNITS } from './catalog-details-model';

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <details className="rounded-lg border">
            <summary className="cursor-pointer px-3 py-2 text-sm font-medium">{title}</summary>
            <div className="grid gap-3 border-t p-3 sm:grid-cols-2">{children}</div>
        </details>
    );
}

/** Secciones opcionales de la ficha; plegadas, como «más opciones» de Stripe o Shopify. */
export function ProductDetails({ value: d, onChange }: { value: DetailsForm; onChange: (next: DetailsForm) => void }) {
    const text = (k: keyof DetailsForm, label: string, max: number) => (
        <Field label={label}><Input value={d[k] as string} maxLength={max} onChange={(e) => onChange({ ...d, [k]: e.target.value })} /></Field>);
    const number = (k: keyof DetailsForm, label: string) => (
        <Field label={label}><Input inputMode="decimal" value={d[k] as string} onChange={(e) => onChange({ ...d, [k]: e.target.value.trim() })} /></Field>);
    const check = (k: 'allowDiscount' | 'allowPriceChange', label: string) => (
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={d[k]} onChange={(e) => onChange({ ...d, [k]: e.target.checked })} />{label}</label>);
    const list = (index: number, patch: Partial<{ name: string; price: string }>) =>
        onChange({ ...d, priceLists: d.priceLists.map((p, i) => i === index ? { ...p, ...patch } : p) });

    return (
        <div className="grid gap-2">
            <Section title={tr('Identificación')}>
                {text('auxiliaryCode', tr('Código auxiliar'), 25)}
                {text('barcode', tr('Código de barras'), 48)}
                {text('slug', tr('Identificador para la web'), 120)}
            </Section>
            <Section title={tr('Clasificación')}>
                {text('category', tr('Categoría'), 80)}
                {text('subcategory', tr('Subcategoría'), 80)}
                {text('brand', tr('Marca'), 80)}
                {text('businessLine', tr('Línea de negocio'), 80)}
                <div className="sm:col-span-2">{text('tags', tr('Etiquetas (separadas por coma)'), 500)}</div>
            </Section>
            <Section title={tr('Unidades')}>
                <Field label={tr('Unidad de venta')}><NativeSelect value={d.unit} onChange={(e) => onChange({ ...d, unit: e.target.value })}>{UNITS.map((u) => <option key={u} value={u}>{u}</option>)}</NativeSelect></Field>
                <Field label={tr('Decimales en la cantidad')}><NativeSelect value={d.quantityDecimals} onChange={(e) => onChange({ ...d, quantityDecimals: e.target.value })}>{[0, 1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}</NativeSelect></Field>
                <Field label={tr('Unidad de compra')}><NativeSelect value={d.purchaseUnit} onChange={(e) => onChange({ ...d, purchaseUnit: e.target.value })}><option value="">—</option>{UNITS.map((u) => <option key={u} value={u}>{u}</option>)}</NativeSelect></Field>
                {number('purchaseFactor', tr('Unidades por compra'))}
            </Section>
            <Section title={tr('Costos, listas de precio y descuentos')}>
                {number('standardCost', tr('Costo'))}
                {number('marginPct', tr('Margen esperado %'))}
                {number('minimumPrice', tr('Precio mínimo'))}
                {number('maxDiscountPct', tr('Descuento máximo %'))}
                {check('allowDiscount', tr('Permite descuento'))}
                {check('allowPriceChange', tr('Permite cambiar el precio al vender'))}
                <div className="grid gap-2 sm:col-span-2">
                    {d.priceLists.map((p, i) => (
                        <div key={i} className="flex gap-2">
                            <Input aria-label={tr('Nombre de la lista')} placeholder={tr('Nombre de la lista')} value={p.name} maxLength={40} onChange={(e) => list(i, { name: e.target.value })} />
                            <Input aria-label={tr('Precio sin IVA')} placeholder={tr('Precio sin IVA')} inputMode="decimal" value={p.price} onChange={(e) => list(i, { price: e.target.value.trim() })} />
                            <Button type="button" variant="ghost" size="icon" aria-label={tr('Quitar')} onClick={() => onChange({ ...d, priceLists: d.priceLists.filter((_, x) => x !== i) })}><X /></Button>
                        </div>))}
                    {d.priceLists.length < 10 && <Button type="button" variant="outline" size="sm" className="w-fit"
                        onClick={() => onChange({ ...d, priceLists: [...d.priceLists, { name: '', price: '' }] })}><Plus />{tr('Agregar lista de precio')}</Button>}
                </div>
            </Section>
        </div>
    );
}
