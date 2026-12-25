import { FileDown } from 'lucide-react';
import { useState } from 'react';
import { useIssuerMonth } from '@/components/shared/issuer-month';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useApi } from '@/hooks/use-api';
import { errorMessage } from '@/lib/api';
import { money } from '@/lib/format';
import { downloadText, fetchText } from '@/lib/invoicing';

type TaxLine = { percentCode: string; base: number; vat: number };
type Retention = { taxCode: string; code: string; percent: number; base: number; value: number };
type Summary = {
    sales: TaxLine[]; purchases: TaxLine[]; salesVat: number; purchasesVat: number; vatWithheldFromUs: number; estimatedVat: number;
    retentionsIssued: Retention[]; incomeWithheldFromUs: number; voided: number;
};

const RATES: Record<string, string> = { '0': 'Tarifa 0 %', '2': 'IVA 12 %', '3': 'IVA 14 %', '4': 'IVA 15 %', '5': 'IVA 5 %', '6': 'No objeto de IVA', '7': 'Exento', '10': 'IVA 13 %' };
const TAXES: Record<string, string> = { '1': 'Renta', '2': 'IVA', '6': 'ISD' };

/** IVA y retenciones del mes, y el archivo ATS para el SRI. */
export default function Reports() {
    const filter = useIssuerMonth();
    const summary = useApi<Summary>(filter.query ? `api/v1/reports/summary?${filter.query}` : null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const s = summary.data;

    const ats = async () => {
        setError(null);
        setBusy(true);
        try {
            const [year, month] = filter.month.split('-');
            downloadText(await fetchText(`api/v1/reports/ats?${filter.query}`, 'application/xml'), `AT-${month}${year}.xml`, 'application/xml');
        } catch (e) { setError(errorMessage(e)); }
        setBusy(false);
    };

    return (
        <>
            <PageHeader title="Reportes e impuestos" description="Lo emitido en este sistema más las compras importadas. Revísalo con tu contador antes de declarar."
                actions={<Button disabled={!filter.query || busy} onClick={() => void ats()}><FileDown />{busy ? 'Generando…' : 'Descargar ATS'}</Button>} />
            <Card><CardContent className="grid gap-3 md:grid-cols-2">{filter.fields}</CardContent></Card>
            {error && <Alert variant="destructive">{error}</Alert>}
            {filter.query && <QueryState loading={summary.loading} error={summary.error} onRetry={summary.reload}>
                {s && <div className="grid gap-4 md:grid-cols-2">
                    <Lines title="Ventas" lines={s.sales} />
                    <Lines title="Compras" lines={s.purchases} />
                    <Card><CardHeader><CardTitle>IVA estimado</CardTitle></CardHeader><CardContent className="grid gap-1 text-sm">
                        <Row label="IVA de ventas" value={s.salesVat} />
                        <Row label="Menos IVA de compras" value={s.purchasesVat} />
                        <Row label="Menos IVA que te retuvieron" value={s.vatWithheldFromUs} />
                        <div className="flex justify-between border-t pt-1 font-semibold"><span>{s.estimatedVat < 0 ? 'Saldo a favor' : 'IVA a pagar'}</span><span>{money(Math.abs(s.estimatedVat))}</span></div>
                        <Row label="Renta que te retuvieron" value={s.incomeWithheldFromUs} />
                        {s.voided > 0 && <p className="text-muted-foreground">{s.voided} comprobantes anulados.</p>}
                    </CardContent></Card>
                    <Card><CardHeader><CardTitle>Retenciones que hiciste</CardTitle></CardHeader><CardContent className="grid gap-1 text-sm">
                        {s.retentionsIssued.length === 0 && <p className="text-muted-foreground">Sin retenciones este mes.</p>}
                        {s.retentionsIssued.map((r) => <Row key={`${r.taxCode}-${r.code}-${r.percent}`} label={`${TAXES[r.taxCode] ?? r.taxCode} · código ${r.code} · ${r.percent} % de ${money(r.base)}`} value={r.value} />)}
                    </CardContent></Card>
                </div>}
            </QueryState>}
        </>
    );
}

function Row({ label, value }: { label: string; value: number }) {
    return <div className="flex justify-between gap-3"><span>{label}</span><span>{money(value)}</span></div>;
}

function Lines({ title, lines }: { title: string; lines: TaxLine[] }) {
    return (
        <Card><CardHeader><CardTitle>{title}</CardTitle></CardHeader><CardContent className="grid gap-1 text-sm">
            {lines.length === 0 && <p className="text-muted-foreground">Sin movimientos.</p>}
            {lines.map((l) => <div key={l.percentCode} className="grid grid-cols-3 gap-2"><span>{RATES[l.percentCode] ?? l.percentCode}</span><span className="text-right">Base {money(l.base)}</span><span className="text-right">IVA {money(l.vat)}</span></div>)}
        </CardContent></Card>
    );
}
