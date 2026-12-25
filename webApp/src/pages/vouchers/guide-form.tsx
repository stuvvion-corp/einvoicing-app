import { Plus, Trash2 } from 'lucide-react';
import { Field } from '@/components/shared/form-dialog';
import { NativeSelect } from '@/components/shared/native-select';
import { TaxpayerLookup } from '@/components/shared/taxpayer-lookup';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { BUYER_ID_TYPES, DECIMAL, ecuadorToday } from '@/lib/invoicing';
import { tr } from '@/i18n/tr';

const blankItem = () => ({ code: '', description: '', quantity: '1' });
export const blankGuide = () => ({
    originAddress: '', carrierName: '', carrierIdType: '04', carrierId: '', plate: '', startDate: ecuadorToday(), endDate: ecuadorToday(),
    recipientId: '', recipientName: '', recipientAddress: '', transferReason: '', items: [blankItem()],
});
export type Guide = ReturnType<typeof blankGuide>;

/** Cuerpo `data` de `POST /dispatch-guides`, o null mientras falte algún dato obligatorio. */
export function guidePayload(g: Guide, issueDate: string) {
    const required = [g.originAddress, g.carrierName, g.carrierId, g.plate, g.recipientId, g.recipientName, g.recipientAddress, g.transferReason];
    if (required.some((v) => !v.trim()) || g.endDate < g.startDate) return null;
    if (!g.items.every((i) => i.code.trim() && i.description.trim() && DECIMAL.test(i.quantity) && Number(i.quantity) > 0)) return null;
    return { issueDate, ...g, plate: g.plate.trim().toUpperCase(), support: null };
}

export function GuideForm({ value: g, onChange }: { value: Guide; onChange: (g: Guide) => void }) {
    const set = (patch: Partial<Guide>) => onChange({ ...g, ...patch });
    const setItem = (i: number, patch: Partial<Guide['items'][number]>) => set({ items: g.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
    const text = (label: string, key: 'originAddress' | 'carrierName' | 'carrierId' | 'plate' | 'recipientId' | 'recipientName' | 'recipientAddress' | 'transferReason', max = 300) => (
        <Field label={label}><Input value={g[key]} maxLength={max} onChange={(e) => set({ [key]: e.target.value })} /></Field>
    );
    return (
        <>
            <Card>
                <CardHeader><CardTitle className="text-sm">{tr('Transporte')}</CardTitle></CardHeader>
                <CardContent className="grid gap-3 md:grid-cols-3">
                    <Field label={tr('Identificación del transportista')}><NativeSelect value={g.carrierIdType} onChange={(e) => set({ carrierIdType: e.target.value })}>{Object.entries(BUYER_ID_TYPES).filter(([k]) => k !== '07').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect></Field>
                    {text(tr('RUC o cédula'), 'carrierId', 20)}
                    {text(tr('Nombre del transportista'), 'carrierName')}
                    <div className="empty:hidden md:col-span-3"><TaxpayerLookup identification={g.carrierId} onFound={(t) => set({ carrierName: t.legalName })} /></div>
                    {text(tr('Placa'), 'plate', 20)}
                    <Field label={tr('Inicio del traslado')}><Input type="date" value={g.startDate} onChange={(e) => set({ startDate: e.target.value })} /></Field>
                    <Field label={tr('Fin del traslado')}><Input type="date" value={g.endDate} onChange={(e) => set({ endDate: e.target.value })} /></Field>
                    <div className="md:col-span-3">{text(tr('Dirección de partida'), 'originAddress')}</div>
                </CardContent>
            </Card>
            <Card>
                <CardHeader><CardTitle className="text-sm">{tr('Destinatario')}</CardTitle></CardHeader>
                <CardContent className="grid gap-3 md:grid-cols-2">
                    {text(tr('RUC o cédula'), 'recipientId', 20)}
                    {text(tr('Razón social'), 'recipientName')}
                    <div className="empty:hidden md:col-span-2"><TaxpayerLookup identification={g.recipientId} onFound={(t) => set({ recipientName: t.legalName, recipientAddress: t.address ?? g.recipientAddress })} /></div>
                    {text(tr('Dirección de destino'), 'recipientAddress')}
                    {text(tr('Motivo del traslado'), 'transferReason')}
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-sm">{tr('Mercadería')}</CardTitle><Button size="sm" variant="outline" onClick={() => set({ items: [...g.items, blankItem()] })}><Plus />{tr('Línea')}</Button></CardHeader>
                <CardContent className="grid gap-3">
                    {g.items.map((it, i) => (
                        <div key={i} className="grid gap-2 rounded border p-3 md:grid-cols-12">
                            <div className="md:col-span-3"><Field label={tr('Código')}><Input value={it.code} maxLength={25} onChange={(e) => setItem(i, { code: e.target.value })} /></Field></div>
                            <div className="md:col-span-7"><Field label={tr('Descripción')}><Input value={it.description} maxLength={300} onChange={(e) => setItem(i, { description: e.target.value })} /></Field></div>
                            <div className="flex items-end gap-1 md:col-span-2">
                                <Field label={tr('Cant.')}><Input inputMode="decimal" value={it.quantity} onChange={(e) => setItem(i, { quantity: e.target.value.trim() })} /></Field>
                                {g.items.length > 1 && <Button size="icon" variant="ghost" aria-label={tr('Quitar línea')} onClick={() => set({ items: g.items.filter((_, j) => j !== i) })}><Trash2 /></Button>}
                            </div>
                        </div>
                    ))}
                </CardContent>
            </Card>
        </>
    );
}
