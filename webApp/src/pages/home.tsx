import { ChartColumn, FilePlus2, PieChart, Receipt } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Panel, Segmented, SegmentBar, StackedArea, Stat } from '@/components/glass';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { StatusBadge, statusLabel } from '@/components/shared/status-badge';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useApi } from '@/hooks/use-api';
import { dateTime, money } from '@/lib/format';
import { DOCUMENT_TYPES, ecuadorToday } from '@/lib/invoicing';
import type { ContingencyStatus, DocumentSearchPage } from '@/lib/invoicing-types';
import { tr } from '@/i18n/tr';

type Stats = Array<{ day: string; documentType: string; state: string; environment: number; count: number; total: number }>;
const PERIODS = ['7', '30', '90'] as const;
const PALETTE = ['var(--ok)', 'var(--warn)', 'var(--bad)', 'var(--primary)', 'var(--muted-foreground)', 'var(--ring)'];
const REJECTED = new Set(['NOT_AUTHORIZED', 'RETURNED', 'FAILED', 'VALIDATION_FAILED']);

/** Días (AAAA-MM-DD, hora de Ecuador) del periodo, del más antiguo a hoy. */
const lastDays = (n: number) => {
    const today = new Date(`${ecuadorToday()}T12:00:00Z`).getTime();
    return Array.from({ length: n }, (_, i) => new Date(today - (n - 1 - i) * 86_400_000).toISOString().slice(0, 10));
};

/** Panel: totales del periodo, evolución, estado del SRI y últimos comprobantes. */
export default function Dashboard() {
    const navigate = useNavigate();
    const [period, setPeriod] = useState<(typeof PERIODS)[number]>('30');
    const days = useMemo(() => lastDays(Number(period)), [period]);
    const stats = useApi<Stats>(`api/v1/documents/stats?from=${days[0]}`);
    const contingency = useApi<ContingencyStatus>('api/v1/contingency/status');
    const recent = useApi<DocumentSearchPage>('api/v1/documents/search', { limit: 8 });
    const c = contingency.data;

    const all = stats.data ?? [];
    // Los valores de prueba no se mezclan con los reales: si ya hay producción, el panel muestra solo producción.
    const production = all.some((r) => r.environment === 2);
    const rows = all.filter((r) => r.environment === (production ? 2 : 1));
    const sum = (list: Stats) => list.reduce((s, r) => s + r.count, 0);
    const issued = sum(rows);
    const authorized = rows.filter((r) => r.state === 'AUTHORIZED');
    const rejected = sum(rows.filter((r) => REJECTED.has(r.state)));
    const billed = authorized.filter((r) => r.documentType === '01').reduce((s, r) => s + Number(r.total), 0);
    const perDay = (ok: boolean) => days.map((d) => sum(rows.filter((r) => r.day === d && (r.state === 'AUTHORIZED') === ok)));
    const group = (key: 'documentType' | 'state', label: (v: string) => string) =>
        [...new Set(rows.map((r) => r[key]))].map((v, i) => ({ label: label(v), value: sum(rows.filter((r) => r[key] === v)), color: PALETTE[i % PALETTE.length] }));

    return (
        <>
            <PageHeader title="Dashboard" description={production ? tr('Producción') : tr('Pruebas')}
                actions={<Button asChild><Link to="/invoices/new"><FilePlus2 />{tr('Nueva factura')}</Link></Button>} />
            <div className="flex justify-end">
                <Segmented value={period} options={PERIODS} onChange={setPeriod} label={tr('Periodo')} format={(v) => `${v}D`} />
            </div>
            <QueryState loading={stats.loading} error={stats.error} onRetry={stats.reload}>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <Stat label={tr('Facturado (autorizado)')} value={money(billed)} hint={tr('Facturas autorizadas del periodo')} />
                    <Stat label={tr('Comprobantes emitidos')} value={issued} />
                    <Stat label={tr('Autorizados')} value={sum(authorized)} hint={issued ? `${Math.round((sum(authorized) * 100) / issued)} %` : undefined} />
                    <Stat label={tr('Rechazados o fallidos')} value={rejected} />
                </div>
                <Panel icon={<ChartColumn className="size-4" />} title={tr('Comprobantes por día')}>
                    <StackedArea labels={days.map((d) => d.slice(5))} series={[
                        { name: tr('Autorizados'), color: 'var(--ok)', values: perDay(true) },
                        { name: tr('Otros estados'), color: 'var(--warn)', values: perDay(false) },
                    ]} />
                </Panel>
                <div className="grid gap-4 lg:grid-cols-2">
                    {([[tr('Por tipo'), group('documentType', (v) => DOCUMENT_TYPES[v] ?? v)], [tr('Por estado'), group('state', statusLabel)]] as const).map(([title, parts]) => (
                        <Panel key={title} icon={<PieChart className="size-4" />} title={title}>
                            {parts.length === 0 ? <p className="text-sm text-muted-foreground">{tr('Aún no hay comprobantes')}</p> : <>
                                <SegmentBar parts={parts} />
                                <ul className="mt-3 grid gap-1 text-sm">{parts.map((p) => (
                                    <li key={p.label} className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: p.color }} />{p.label}<span className="ml-auto tabular-nums">{p.value}</span></li>
                                ))}</ul>
                            </>}
                        </Panel>
                    ))}
                </div>
            </QueryState>
            <div className="grid gap-4 md:grid-cols-3">
                <Stat label={tr('Servicio del SRI')} value={c ? <StatusBadge value={c.mode} /> : '…'} hint={c?.sriUnavailableSince ? `${tr('Sin respuesta desde')} ${dateTime(c.sriUnavailableSince)}` : contingency.error} />
                <Stat label={tr('Pendientes de autorización')} value={c?.pendingDocuments ?? '—'} />
                <Stat label={tr('Plazo de autorización')} value={c ? `${c.maxHoursToAuthorize} h` : '—'} />
            </div>
            {c?.mode === 'CONTINGENCY' && <Alert>{c.note}</Alert>}
            <Panel icon={<Receipt className="size-4" />} title={tr('Últimos comprobantes')}>
                <QueryState loading={recent.loading} error={recent.error} onRetry={recent.reload}>
                    <div className="divide-y rounded-lg border">
                        {(recent.data?.items ?? []).length === 0 && <p className="p-4 text-sm text-muted-foreground">{tr('Aún no hay comprobantes')}</p>}
                        {(recent.data?.items ?? []).map((d) => (
                            <button key={d.id} type="button" onClick={() => navigate(`/documents/${d.id}`)}
                                className="flex w-full items-center justify-between gap-3 p-3 text-left text-sm hover:bg-muted/50">
                                <span className="grid"><span className="font-medium">{d.number} · {d.buyerName}</span><span className="text-muted-foreground">{dateTime(d.createdAt)}</span></span>
                                <span className="flex items-center gap-3">{money(d.total)}<StatusBadge value={d.state} /></span>
                            </button>
                        ))}
                    </div>
                </QueryState>
            </Panel>
        </>
    );
}
