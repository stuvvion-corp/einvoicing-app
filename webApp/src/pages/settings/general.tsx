import { NativeSelect } from '@/components/shared/native-select';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { Card, CardContent } from '@/components/ui/card';
import { useManagement, type TenantProfile } from '@/lib/management';
import { Row } from './row';
import { setLanguage, storedLanguage, tr, type Language } from '@/i18n/tr';

export default function General() {
    const me = useManagement<TenantProfile>('/api/v1/tenant/me');
    return (
        <>
            <PageHeader title={tr('General')} description={tr('Tu organización y el idioma de la aplicación.')} />
            <QueryState loading={me.loading} error={me.error} onRetry={me.reload}>
                <Card>
                    <CardContent>
                        <Row label={tr('Organización')} value={me.data?.organizationName} />
                        <Row label={tr('Identificador')} value={me.data?.organizationSlug} />
                        <Row label={tr('Idioma')} value={(
                            <NativeSelect value={storedLanguage()} onChange={(e) => setLanguage(e.target.value as Language)} aria-label={tr('Idioma')}>
                                <option value="auto">{tr('El del navegador')}</option>
                                <option value="es">Español</option>
                                <option value="en">English</option>
                            </NativeSelect>
                        )} />
                    </CardContent>
                </Card>
            </QueryState>
        </>
    );
}
