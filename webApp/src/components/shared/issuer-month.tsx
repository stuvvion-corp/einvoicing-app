import { useState } from 'react';
import { Field } from '@/components/shared/form-dialog';
import { NativeSelect } from '@/components/shared/native-select';
import { Input } from '@/components/ui/input';
import { useApi } from '@/hooks/use-api';
import { ecuadorToday } from '@/lib/invoicing';
import type { Issuer } from '@/lib/invoicing-types';
import { tr } from '@/i18n/tr';

/** Emisor y mes que comparten Compras y Reportes; con un solo emisor queda elegido. */
export function useIssuerMonth() {
    const issuers = useApi<Issuer[]>('api/v1/issuers');
    const [chosen, setIssuerId] = useState('');
    const [month, setMonth] = useState(() => ecuadorToday().slice(0, 7));
    const issuerId = chosen || (issuers.data?.length === 1 ? issuers.data[0].id : '');
    const query = issuerId && month ? `issuerId=${issuerId}&month=${month}` : null;
    const fields = (
        <>
            <Field label={tr('Emisor')}><NativeSelect value={issuerId} onChange={(e) => setIssuerId(e.target.value)}><option value="">{tr('Selecciona…')}</option>{(issuers.data ?? []).map((i) => <option key={i.id} value={i.id}>{i.taxId} · {i.legalName}</option>)}</NativeSelect></Field>
            <Field label={tr('Mes')}><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></Field>
        </>
    );
    return { issuerId, month, query, fields, issuers };
}
