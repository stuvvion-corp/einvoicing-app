import { Activity, AlertTriangle, KeyRound, Route } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Empty, Legend, num, Panel, Segmented, StackedArea, Stat } from '@/components/glass';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useApi } from '@/hooks/use-api';
import { usePermissions } from '@/hooks/use-permissions';
import { api, errorMessage } from '@/lib/api';
import { date, dateTime } from '@/lib/format';
import type { ApiRequestLog, LogPage, ObservabilityOverview, ObservabilityPeriod, WebhookDelivery } from '@/lib/invoicing-types';
import { cn } from '@/lib/utils';

const PERIODS = ['24h', '7d', '30d'] as const;
const PERIOD_LABEL: Record<ObservabilityPeriod, string> = { '24h': '24 horas', '7d': '7 días', '30d': '30 días' };
const VIEWS = ['overview', 'requests', 'webhooks'] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABEL: Record<View, string> = { overview: 'Resumen', requests: 'API', webhooks: 'Webhooks' };
const BASE = 'api/v1/observability';

/** Salud de la facturación: resultado de los comprobantes, uso de la API y entrega de webhooks. Solo OWNER. */
export default function Observability() {
    const { owner } = usePermissions();
    const [period, setPeriod] = useState<ObservabilityPeriod>('7d');
    const [view, setView] = useState<View>('overview');
    if (!owner) return <Alert>Solo el propietario de la organización puede ver la observabilidad.</Alert>;

    return (
        <>
            <PageHeader title="Observabilidad" description="Qué pasa con tus comprobantes, tu integración y tus webhooks" />
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Segmented label="Sección" value={view} options={VIEWS} onChange={setView} format={(v) => VIEW_LABEL[v]} />
                <Segmented label="Periodo" value={period} options={PERIODS} onChange={setPeriod} format={(p) => PERIOD_LABEL[p]} />
            </div>
            {view === 'overview' && <Overview period={period} />}
            {view === 'requests' && <Requests key={period} period={period} />}
            {view === 'webhooks' && <Webhooks key={period} period={period} />}
        </>
    );
}

const seconds = (s: number | null) =>
    s === null ? '—' : s < 60 ? `${s} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`;

function change(now: number, before: number): string {
    if (before === 0) return 'Sin datos del periodo anterior';
    const pct = Math.round(((now - before) / before) * 100);
    return pct === 0 ? 'Igual que el periodo anterior' : `${pct > 0 ? '+' : ''}${pct} % frente al periodo anterior`;
}

function Overview({ period }: { period: ObservabilityPeriod }) {
    const { data, loading, error, reload } = useApi<ObservabilityOverview>(`${BASE}/overview`, { period });
    return <QueryState loading={loading && !data} error={error} onRetry={reload}>{data && <OverviewContent data={data} />}</QueryState>;
}

function OverviewContent({ data }: { data: ObservabilityOverview }) {
    const { documents: d, api: a, webhooks: w } = data;
    const label = (at: string) =>
        new Date(at).toLocaleString('es-EC', data.period === '24h' ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', timeZone: 'America/Guayaquil' });
    const expiring = data.certificates.filter((c) => c.daysLeft <= 30);

    return (
        <div className="grid gap-4">
            {expiring.map((c) => (
                <Alert key={c.issuerId} variant="destructive">
                    {c.daysLeft < 0 ? `La firma de ${c.legalName} venció el ${date(c.notAfter.slice(0, 10))}.` : `La firma de ${c.legalName} vence en ${c.daysLeft} días.`}{' '}
                    <Link to="/issuers" className="font-medium underline underline-offset-4">Reemplazar firma</Link>
                </Alert>
            ))}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat label="Comprobantes" value={num(d.total)} hint={change(d.total, data.previous.total)} />
                <Stat label="Autorizados por el SRI" value={d.authorizationRate === null ? '—' : `${d.authorizationRate} %`} hint={`${num(d.authorized)} autorizados, ${num(d.rejected)} rechazados`} />
                <Stat label="Tiempo hasta la autorización" value={seconds(data.authorizationTime.p50Seconds)} hint={`El 95 % en menos de ${seconds(data.authorizationTime.p95Seconds)}`} />
                <Stat label="En curso" value={num(d.inProgress)} hint={d.failed > 0 ? d.failed === 1 ? '1 no llegó a enviarse' : `${num(d.failed)} no llegaron a enviarse` : 'Esperando respuesta del SRI'} />
            </div>
            <Panel icon={<Activity className="size-4" />} title="Comprobantes"
                action={<Legend items={[{ label: 'Autorizados', color: 'var(--ok)' }, { label: 'Rechazados', color: 'var(--bad)' }, { label: 'Otros', color: 'var(--warn)' }]} />}>
                {d.total === 0 ? <Empty>No se emitieron comprobantes en este periodo.</Empty> : (
                    <StackedArea labels={data.series.map((p) => label(p.at))} series={[
                        { name: 'Autorizados', color: 'var(--ok)', values: data.series.map((p) => p.authorized) },
                        { name: 'Rechazados', color: 'var(--bad)', values: data.series.map((p) => p.rejected) },
                        { name: 'Otros', color: 'var(--warn)', values: data.series.map((p) => p.total - p.authorized - p.rejected) },
                    ]} />
                )}
            </Panel>
            <div className="grid gap-4 xl:grid-cols-2">
                <Panel icon={<AlertTriangle className="size-4" />} title="Motivos de rechazo">
                    {data.rejections.length === 0 ? <Empty>Sin rechazos en este periodo.</Empty> : (
                        <Rows>
                            {data.rejections.map((r) => (
                                <Row key={`${r.code}-${r.message}`} right={num(r.count)}>
                                    <span className="break-words">{r.message}</span>
                                    {r.code && <span className="text-xs text-muted-foreground">Código {r.code} del SRI</span>}
                                </Row>
                            ))}
                        </Rows>
                    )}
                </Panel>
                <Panel icon={<Route className="size-4" />} title="Rutas de la API más usadas" action={`${num(a.requests)} peticiones, ${num(a.errors4xx + a.errors5xx)} con error`}>
                    {a.routes.length === 0 ? <Empty>Sin peticiones en este periodo.</Empty> : (
                        <Rows>
                            {a.routes.map((r) => (
                                <Row key={r.method + r.route} right={num(r.requests)}>
                                    <span className="break-all font-mono text-xs">{r.method} {r.route}</span>
                                    <span className="text-xs text-muted-foreground">p95 {num(r.p95Ms)} ms{r.errors > 0 && <span className="text-destructive"> · {num(r.errors)} con error</span>}</span>
                                </Row>
                            ))}
                        </Rows>
                    )}
                </Panel>
                {data.certificates.length > 0 && (
                    <Panel icon={<KeyRound className="size-4" />} title="Firmas electrónicas">
                        <Rows>{data.certificates.map((c) => <Row key={c.issuerId} right={c.daysLeft < 0 ? 'Vencida' : `${c.daysLeft} días`}><span>{c.legalName}</span><span className="text-xs text-muted-foreground">Vence el {date(c.notAfter.slice(0, 10))}</span></Row>)}</Rows>
                    </Panel>
                )}
                {w.attempts > 0 && <Stat label="Entregas de webhooks" value={num(w.attempts)} hint={w.failed > 0 ? `${num(w.failed)} fallidas; se reintentan solas` : 'Todas entregadas'} />}
            </div>
        </div>
    );
}

const Rows = ({ children }: { children: ReactNode }) => <ul className="divide-y">{children}</ul>;
const Row = ({ children, right }: { children: ReactNode; right: ReactNode }) => (
    <li className="flex items-start justify-between gap-4 py-2.5 text-sm"><span className="grid min-w-0 gap-0.5">{children}</span><span className="shrink-0 tabular-nums">{right}</span></li>
);

const tone = (status: number | null) =>
    status === null || status >= 500 ? 'border-transparent bg-destructive/10 text-destructive' : status >= 400 ? 'border-transparent bg-warning/20 text-foreground' : 'border-transparent bg-success/15 text-success';
const Status = ({ value }: { value: number | null }) => <Badge variant="outline" className={cn('tabular-nums', tone(value))}>{value ?? 'Sin respuesta'}</Badge>;

/** Lista paginada hacia atrás por id: la primera página la trae `useApi` y las siguientes se añaden. */
function LogList<T extends { id: number }>({ path, query, empty, row }: { path: string; query: Record<string, string | boolean>; empty: string; row: (item: T) => ReactNode }) {
    const first = useApi<LogPage<T>>(path, query);
    const [more, setMore] = useState<LogPage<T> | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const items = [...(first.data?.items ?? []), ...(more?.items ?? [])];
    const next = more ? more.nextBefore : first.data?.nextBefore ?? null;

    const loadMore = async () => {
        setBusy(true); setError(null);
        try {
            const page = await api.get<LogPage<T>>(path, { ...query, before: next });
            setMore({ items: [...(more?.items ?? []), ...page.items], nextBefore: page.nextBefore });
        } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
    };

    return (
        <QueryState loading={first.loading} error={first.error} onRetry={first.reload}>
            {items.length === 0 ? <Empty>{empty}</Empty> : <ul className="glass divide-y">{items.map((i) => <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">{row(i)}</li>)}</ul>}
            {error && <Alert variant="destructive">{error}</Alert>}
            {next !== null && <Button variant="outline" className="justify-self-center" disabled={busy} onClick={() => void loadMore()}>{busy ? 'Cargando…' : 'Ver más'}</Button>}
        </QueryState>
    );
}

function Requests({ period }: { period: ObservabilityPeriod }) {
    const [status, setStatus] = useState<'' | '4xx' | '5xx'>('');
    return (
        <div className="grid gap-3">
            <div className="justify-self-start"><Segmented label="Resultado" value={status} options={['', '4xx', '5xx'] as const} onChange={setStatus} format={(s) => ({ '': 'Todas', '4xx': 'Error de la petición', '5xx': 'Error del servidor' })[s]} /></div>
            <LogList<ApiRequestLog> key={status} path={`${BASE}/requests`} query={{ period, status }} empty="Sin peticiones con este filtro." row={(r) => (
                <>
                    <Status value={r.status} />
                    <span className="min-w-0 flex-1 basis-60 break-all font-mono text-xs">{r.method} {r.route}</span>
                    {r.errorCode && <span className="text-xs text-destructive">{r.errorCode}</span>}
                    <span className="text-xs tabular-nums text-muted-foreground">{num(r.durationMs)} ms</span>
                    <time className="text-xs text-muted-foreground" dateTime={r.createdAt} title={`X-Request-Id: ${r.requestId}`}>{dateTime(r.createdAt)}</time>
                </>
            )} />
        </div>
    );
}

function Webhooks({ period }: { period: ObservabilityPeriod }) {
    const [filter, setFilter] = useState<'all' | 'failed'>('all');
    return (
        <div className="grid gap-3">
            <div className="justify-self-start"><Segmented label="Resultado" value={filter} options={['all', 'failed'] as const} onChange={setFilter} format={(f) => (f === 'all' ? 'Todas' : 'Fallidas')} /></div>
            <LogList<WebhookDelivery> key={filter} path={`${BASE}/webhook-deliveries`} query={{ period, failed: filter === 'failed' }} empty="Sin entregas de webhooks con este filtro." row={(d) => (
                <>
                    <Status value={d.status} />
                    <span className="grid min-w-0 flex-1 basis-60">
                        <Link to={`/documents/${d.documentId}`} className="font-medium hover:underline">{d.eventType}</Link>
                        <span className="break-all text-xs text-muted-foreground">{d.url ?? 'Destino eliminado'}</span>
                    </span>
                    {d.error && <span className="text-xs text-destructive">{d.error === 'TimeoutException' ? 'Tiempo agotado' : d.error}</span>}
                    <span className="text-xs tabular-nums text-muted-foreground">{num(d.durationMs)} ms</span>
                    <time className="text-xs text-muted-foreground" dateTime={d.createdAt} title={d.eventId}>{dateTime(d.createdAt)}</time>
                </>
            )} />
        </div>
    );
}
