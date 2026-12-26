import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useApi } from '@/hooks/use-api';
import { MANAGER_URL } from '@/lib/access';
import { date } from '@/lib/format';
import type { EmissionPoint, Issuer } from '@/lib/invoicing-types';
import { useManagement, type TenantProfile } from '@/lib/management';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Row } from './row';
import { tr } from '@/i18n/tr';

const APP = 'stuvfact';
type Entitlements = { planKey: string; status: string; periodEnd?: string | null; trialEnd?: string | null; grants: { key: string; intValue?: number | null }[] };
type Usage = { metrics: { metric: string; quantity: number }[] };
/** Mes calendario de Ecuador, el mismo con el que se cuenta el cupo. */
const month = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);

/** Plan contratado y cupos. El pago y los cambios de plan se hacen en el portal del cliente. */
export default function Billing() {
    const me = useManagement<TenantProfile>('/api/v1/tenant/me');
    const org = me.data ? `/api/v1/organizations/${me.data.organizationId}` : null;
    const plan = useManagement<Entitlements>(org && `${org}/entitlements?appKey=${APP}`);
    const usage = useManagement<Usage>(org && `${org}/usage?appKey=${APP}&period=${month()}`);
    const issuers = useApi<Issuer[]>('api/v1/issuers');
    const [points, setPoints] = useState<number | null>(null);
    useEffect(() => {
        if (!issuers.data) return;
        void Promise.all(issuers.data.map((i) => api.get<EmissionPoint[]>(`api/v1/issuers/${encodeURIComponent(i.id)}/emission-points`)))
            .then((all) => setPoints(all.flat().length), () => setPoints(null));
    }, [issuers.data]);

    const of = (used: number | null | undefined, key: string) => {
        const max = plan.data?.grants.find((g) => g.key === key)?.intValue;
        return `${used ?? '—'} / ${max ?? tr('sin límite')}`;
    };
    const documents = usage.data ? usage.data.metrics.find((m) => m.metric === 'einvoicing.documents.authorized')?.quantity ?? 0 : null;
    const end = plan.data?.trialEnd ?? plan.data?.periodEnd;

    return (
        <>
            <PageHeader title={tr('Plan y facturación')} description={tr('Tu plan y sus cupos. Los pagos se gestionan en el portal del cliente.')} />
            <QueryState loading={me.loading || plan.loading} error={me.error ?? plan.error} onRetry={() => { void me.reload(); void plan.reload(); }}>
                <Card>
                    <CardContent>
                        <Row label={tr('Plan')} value={plan.data?.planKey} />
                        <Row label={tr('Estado')} value={plan.data && <StatusBadge value={plan.data.status} />} />
                        <Row label={tr('Vigente hasta')} value={end && date(end.slice(0, 10))} />
                        <Row label={tr('Comprobantes de este mes')} value={of(documents, 'einvoicing.documents.monthly')} />
                        <Row label={tr('Emisores')} value={of(issuers.data?.length, 'einvoicing.issuers.max')} />
                        <Row label={tr('Puntos de emisión')} value={of(points, 'einvoicing.emission_points.max')} />
                    </CardContent>
                </Card>
            </QueryState>
            <Button asChild className="w-fit"><a href={MANAGER_URL} target="_blank" rel="noreferrer">{tr('Administrar plan y pagos')}</a></Button>
        </>
    );
}
