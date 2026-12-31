import { useEffect, useRef, useState, type FormEvent } from 'react';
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
type ExtensionMessage = {
    type?: string;
    requestId?: string;
    ok?: boolean;
    message?: string;
};
const BASE = 'api/v1/sri/received-documents/credentials';
const EXTENSION_TIMEOUT_MS = 170_000;

/** Configuración SRI. La extensión captura la contraseña y la entrega directamente al backend. */
export default function Sri() {
    const issuers = useApi<Issuer[]>('api/v1/issuers');
    const [selected, setSelected] = useState('');
    const issuerId = selected || issuers.data?.[0]?.id || '';
    const status = useApi<Credential>(issuerId ? `${BASE}?issuerId=${issuerId}` : null);
    const [additionalId, setAdditionalId] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const extensionTimeout = useRef<number | undefined>(undefined);
    const activeRequestId = useRef<string | null>(null);

    const clearExtensionWait = () => {
        if (extensionTimeout.current !== undefined) {
            window.clearTimeout(extensionTimeout.current);
            extensionTimeout.current = undefined;
        }
        activeRequestId.current = null;
    };

    useEffect(() => {
        const receive = (event: MessageEvent<ExtensionMessage>) => {
            if (event.source !== window || event.origin !== window.location.origin) return;
            const data = event.data;
            if (!data || typeof data !== 'object') return;

            if (data.type === 'stuvvion:sri:challenge-ack') {
                if (data.requestId !== activeRequestId.current || data.ok) return;
                clearExtensionWait();
                setBusy(false);
                setMessage(data.message || 'No se pudo comunicar con la extensión STUVVION SRI.');
                return;
            }

            if (data.type !== 'stuvvion:sri:credential-result' || data.requestId !== activeRequestId.current) return;
            clearExtensionWait();
            setBusy(false);
            if (data.ok) {
                setMessage('Credenciales recibidas. El backend verificará la conexión con el SRI.');
                void status.reload();
            } else {
                setMessage(data.message || 'No se pudo entregar la credencial al backend.');
            }
        };

        window.addEventListener('message', receive);
        return () => {
            window.removeEventListener('message', receive);
            clearExtensionWait();
        };
    }, [status.reload]);

    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (!issuerId || !password) return;
        setBusy(true);
        setMessage('');
        try {
            const { challenge } = await api.post<{ challenge: string }>(`${BASE}/challenges`, { issuerId });
            await api.post(BASE, { challenge, additionalId, password });
            setPassword('');
            setMessage(tr('Clave guardada.'));
            await status.reload();
        } catch (e) {
            setMessage(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };

    const connectWithExtension = async () => {
        if (!issuerId || busy) return;
        setBusy(true);
        setMessage('Solicitando un desafío seguro al backend…');
        clearExtensionWait();

        try {
            const { challenge, expiresAt } = await api.post<{ challenge: string; expiresAt: string }>(
                `${BASE}/challenges`,
                { issuerId },
            );
            const issuer = issuers.data?.find((item) => item.id === issuerId);
            const requestId = crypto.randomUUID();
            activeRequestId.current = requestId;

            window.postMessage({
                type: 'stuvvion:sri:challenge',
                requestId,
                challenge,
                issuerId,
                issuerLabel: issuer ? `${issuer.taxId} · ${issuer.legalName}` : 'Emisor seleccionado',
                expiresAt,
            }, window.location.origin);

            setMessage('Solicitud enviada a la extensión. Ingresa la clave del SRI en el panel de STUVVION.');
            extensionTimeout.current = window.setTimeout(() => {
                if (activeRequestId.current !== requestId) return;
                clearExtensionWait();
                setBusy(false);
                setMessage('La solicitud expiró o la extensión no respondió. Vuelve a conectar para generar un nuevo desafío.');
            }, EXTENSION_TIMEOUT_MS);
        } catch (e) {
            clearExtensionWait();
            setBusy(false);
            setMessage(errorMessage(e));
        }
    };

    return (
        <>
            <PageHeader title="SRI" description={tr('Clave de SRI en línea para consultar tus compras.')} />
            <Card>
                <CardContent>
                    <div className="grid max-w-md gap-4">
                        <Field label={tr('Emisor')}>
                            <NativeSelect value={issuerId} disabled={busy} onChange={(e) => setSelected(e.target.value)}>
                                {issuers.data?.map((i) => <option key={i.id} value={i.id}>{i.taxId} · {i.legalName}</option>)}
                            </NativeSelect>
                        </Field>

                        <p className="text-sm text-muted-foreground">
                            {status.data?.configured
                                ? `${tr('Estado')}: ${status.data.status}`
                                : tr('Sin clave guardada')}
                        </p>

                        <div className="rounded-md border p-3">
                            <p className="text-sm font-medium">Conexión segura con la extensión</p>
                            <p className="mt-1 text-sm text-muted-foreground">
                                La contraseña se introduce en el panel de la extensión y se envía directamente al backend. No pasa por el código de esta página.
                            </p>
                            <Button
                                type="button"
                                className="mt-3 w-full"
                                disabled={busy || !issuerId}
                                onClick={() => void connectWithExtension()}
                            >
                                {busy ? 'Esperando respuesta…' : 'Conectar con extensión STUVVION'}
                            </Button>
                        </div>

                        {message && <Alert>{message}</Alert>}

                        <div className="border-t pt-4">
                            <p className="mb-3 text-sm text-muted-foreground">
                                Método alternativo: guardar las credenciales desde esta página.
                            </p>
                            <form onSubmit={(event) => void save(event)} className="grid gap-4">
                                <Field label={tr('Cédula adicional (opcional)')}>
                                    <Input value={additionalId} onChange={(e) => setAdditionalId(e.target.value)} disabled={busy} />
                                </Field>
                                <Field label={tr('Clave del SRI')}>
                                    <Input
                                        type="password"
                                        autoComplete="new-password"
                                        required
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        disabled={busy}
                                    />
                                </Field>
                                <Button type="submit" variant="outline" disabled={busy || !issuerId || !password}>
                                    {tr('Guardar')}
                                </Button>
                            </form>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </>
    );
}
