import { useState, type FormEvent } from 'react';
import { Field } from '@/components/shared/form-dialog';
import { NativeSelect } from '@/components/shared/native-select';
import { PageHeader } from '@/components/shared/page-header';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useApi } from '@/hooks/use-api';
import { api, errorMessage } from '@/lib/api';
import { tr } from '@/i18n/tr';

type Issuer = { id: string; taxId: string; legalName: string };
type Credential = { configured: boolean; status: string | null };
const BASE = 'api/v1/sri/received-documents/credentials';

/** Clave de SRI en línea por emisor. El backend la guarda cifrada. */
export default function Sri() {
    const issuers = useApi<Issuer[]>('api/v1/issuers');
    const [selected, setSelected] = useState('');
    const issuerId = selected || issuers.data?.[0]?.id || '';
    const status = useApi<Credential>(issuerId ? `${BASE}?issuerId=${issuerId}` : null);
    const [additionalId, setAdditionalId] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');

    const save = async (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);
        setMessage('');
        try {
            const { challenge } = await api.post<{ challenge: string }>(`${BASE}/challenges`, { issuerId });
            await api.post(BASE, { challenge, additionalId, password });
            setPassword('');
            setMessage(tr('Clave guardada.'));
            await status.reload();
        } catch (e) { setMessage(errorMessage(e)); }
        setBusy(false);
    };

    return (
        <>
            <PageHeader title="SRI" description={tr('Clave de SRI en línea para consultar tus compras.')} />
            <Card>
                <CardContent>
                    <form onSubmit={save} className="grid max-w-md gap-4">
                        <Field label={tr('Emisor')}>
                            <NativeSelect value={issuerId} onChange={(e) => setSelected(e.target.value)}>
                                {issuers.data?.map((i) => <option key={i.id} value={i.id}>{i.taxId} · {i.legalName}</option>)}
                            </NativeSelect>
                        </Field>
                        <p className="text-sm text-muted-foreground">{status.data?.configured ? `${tr('Estado')}: ${status.data.status}` : tr('Sin clave guardada')}</p>
                        <Field label={tr('Cédula adicional (opcional)')}><Input value={additionalId} onChange={(e) => setAdditionalId(e.target.value)} /></Field>
                        <Field label={tr('Clave del SRI')}><Input type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
                        {message && <Alert>{message}</Alert>}
                        <Button type="submit" disabled={busy || !issuerId}>{tr('Guardar')}</Button>
                    </form>
                </CardContent>
            </Card>
        </>
    );
}
