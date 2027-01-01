import { DECIMAL } from '@/lib/invoicing';
import type { CatalogDetails } from '@/lib/invoicing-types';

export const UNITS = ['UND', 'KG', 'GR', 'LT', 'ML', 'MT', 'M2', 'CAJA', 'PAQ', 'HORA', 'SERV'];

/** La ficha tal como se escribe en el formulario: textos, y los números sin convertir. */
export function toForm(d: CatalogDetails | undefined) {
    const s = (v: unknown) => v === null || v === undefined ? '' : String(v);
    return {
        auxiliaryCode: s(d?.auxiliaryCode), barcode: s(d?.barcode), slug: s(d?.slug), category: s(d?.category), subcategory: s(d?.subcategory),
        brand: s(d?.brand), businessLine: s(d?.businessLine), tags: (d?.tags ?? []).join(', '), unit: d?.unit ?? 'UND', purchaseUnit: s(d?.purchaseUnit),
        purchaseFactor: s(d?.purchaseFactor), quantityDecimals: s(d?.quantityDecimals ?? 2), standardCost: s(d?.standardCost), marginPct: s(d?.marginPct),
        minimumPrice: s(d?.minimumPrice), maxDiscountPct: s(d?.maxDiscountPct), allowDiscount: d?.allowDiscount ?? true,
        allowPriceChange: d?.allowPriceChange ?? false, priceLists: (d?.priceLists ?? []).map((p) => ({ name: p.name, price: s(p.price) })),
    };
}
export type DetailsForm = ReturnType<typeof toForm>;

const NUMERIC = ['purchaseFactor', 'standardCost', 'marginPct', 'minimumPrice', 'maxDiscountPct'] as const;

export function validDetails(f: DetailsForm): boolean {
    return NUMERIC.every((k) => !f[k] || DECIMAL.test(f[k])) && f.priceLists.every((p) => !!p.name.trim() && DECIMAL.test(p.price));
}

export function toDetails(f: DetailsForm): CatalogDetails {
    const n = (v: string) => v ? Number(v) : null;
    return {
        ...f, tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean), quantityDecimals: Number(f.quantityDecimals),
        purchaseFactor: n(f.purchaseFactor), standardCost: n(f.standardCost), marginPct: n(f.marginPct), minimumPrice: n(f.minimumPrice),
        maxDiscountPct: n(f.maxDiscountPct), priceLists: f.priceLists.map((p) => ({ name: p.name.trim(), price: Number(p.price) })),
    };
}
