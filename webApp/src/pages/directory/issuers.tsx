import { Eye, KeyRound, Plus, Palette } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Field, FormDialog } from '@/components/shared/form-dialog';
import { NativeSelect } from '@/components/shared/native-select';
import { TaxpayerLookup } from '@/components/shared/taxpayer-lookup';
import { PageHeader } from '@/components/shared/page-header';
import { QueryState } from '@/components/shared/query-state';
import { StatusBadge } from '@/components/shared/status-badge';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useApi } from '@/hooks/use-api';
import { usePermissions } from '@/hooks/use-permissions';
import { api } from '@/lib/api';
import { date } from '@/lib/format';
import { uploadCertificate } from '@/lib/invoicing';
import { PasswordReveal } from './password-reveal';
import type { CertificateStatus, EmissionPoint, Establishment, Issuer } from '@/lib/invoicing-types';
import { tr } from '@/i18n/tr';

const CODE3 = /^\d{3}$/;

/** Emisores, establecimientos, puntos de emisión y certificado de firma. Las altas y la carga del .p12 requieren OWNER. */
export default function Issuers() {
    const { owner } = usePermissions();
    const issuers = useApi<Issuer[]>('api/v1/issuers');
    const [open, setOpen] = useState(false);
    const [f, setF] = useState({ taxId: '', legalName: '', tradeName: '', matrixAddress: '', accountingRequired: 'false', rimpeLegend: '' });

    return (
        <>
            <PageHeader title={tr('Emisores')} description={tr('Datos tributarios y firma electrónica')}
                actions={owner && <Button onClick={() => { setF({ taxId: '', legalName: '', tradeName: '', matrixAddress: '', accountingRequired: 'false', rimpeLegend: '' }); setOpen(true); }}><Plus />{tr('Nuevo emisor')}</Button>} />
            <QueryState loading={issuers.loading} error={issuers.error} onRetry={issuers.reload}>
                {issuers.data?.length === 0 && <Alert>{tr('Sin emisores registrados.')}</Alert>}
                <div className="grid gap-4">{(issuers.data ?? []).map((i) => <IssuerCard key={i.id} issuer={i} owner={owner} onChanged={issuers.reload} />)}</div>
            </QueryState>
            <FormDialog open={open} onOpenChange={setOpen} title={tr('Nuevo emisor')} description={tr('Se crea en ambiente de pruebas.')} submitLabel={tr('Crear')}
                canSubmit={/^\d{13}$/.test(f.taxId) && !!f.legalName.trim() && !!f.matrixAddress.trim()}
                onSubmit={async () => {
                    await api.post('api/v1/issuers', {
                        jurisdiction: 'EC', taxId: f.taxId, legalName: f.legalName.trim(), tradeName: f.tradeName.trim() || null, matrixAddress: f.matrixAddress.trim(),
                        accountingRequired: f.accountingRequired === 'true', rimpeLegend: f.rimpeLegend.trim() || null, environment: 1,
                    });
                    await issuers.reload();
                }}>
                <div className="grid grid-cols-2 gap-3">
                    {open && <div className="col-span-2 empty:hidden"><TaxpayerLookup identification={f.taxId.length === 13 ? f.taxId : ''} onFound={(t) => setF((c) => ({
                        ...c, legalName: t.legalName, tradeName: t.tradeName ?? c.tradeName, matrixAddress: t.address ?? c.matrixAddress,
                        accountingRequired: t.accountingRequired === null ? c.accountingRequired : String(t.accountingRequired),
                    }))} /></div>}
                    <Field label="RUC"><Input value={f.taxId} inputMode="numeric" maxLength={13} onChange={(e) => setF({ ...f, taxId: e.target.value.replace(/\D/g, '') })} /></Field>
                    <Field label={tr('Obligado a contabilidad')}><NativeSelect value={f.accountingRequired} onChange={(e) => setF({ ...f, accountingRequired: e.target.value })}><option value="false">{tr('No')}</option><option value="true">{tr('Sí')}</option></NativeSelect></Field>
                    <div className="col-span-2"><Field label={tr('Razón social')}><Input value={f.legalName} onChange={(e) => setF({ ...f, legalName: e.target.value })} /></Field></div>
                    <Field label={tr('Nombre comercial')}><Input value={f.tradeName} onChange={(e) => setF({ ...f, tradeName: e.target.value })} /></Field>
                    <Field label={tr('Leyenda RIMPE (si aplica)')}><Input value={f.rimpeLegend} onChange={(e) => setF({ ...f, rimpeLegend: e.target.value })} /></Field>
                    <div className="col-span-2"><Field label={tr('Dirección matriz')}><Input value={f.matrixAddress} onChange={(e) => setF({ ...f, matrixAddress: e.target.value })} /></Field></div>
                </div>
            </FormDialog>
        </>
    );
}

function IssuerCard({ issuer, owner, onChanged }: { issuer: Issuer; owner: boolean; onChanged: () => Promise<void> }) {
    const base = `api/v1/issuers/${encodeURIComponent(issuer.id)}`;
    const establishments = useApi<Establishment[]>(`${base}/establishments`);
    const points = useApi<EmissionPoint[]>(`${base}/emission-points`);
    const cert = useApi<CertificateStatus>(issuer.hasCertificate ? `${base}/certificate` : null);
    const [dialog, setDialog] = useState<'cert' | 'est' | Establishment | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [address, setAddress] = useState('');
    const [revealing, setRevealing] = useState(false);
    const [branding, setBranding] = useState(false);
    const [switching, setSwitching] = useState(false);
    const production = issuer.environment === 2;
    const c = cert.data;

    return (
        <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-2">
                <div><CardTitle>{issuer.legalName}</CardTitle><p className="text-sm text-muted-foreground">{issuer.taxId} · {issuer.environment === 2 ? tr('Producción') : tr('Pruebas')}</p></div>
                {owner && <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => { setFile(null); setPassword(''); setDialog('cert'); }}><KeyRound />{issuer.hasCertificate ? tr('Reemplazar firma') : tr('Cargar firma')}</Button>
                    {issuer.hasCertificate && <Button size="sm" variant="outline" onClick={() => setRevealing(true)}><Eye />{tr('Ver contraseña')}</Button>}
                    <Button size="sm" variant="outline" onClick={() => { setCode(''); setAddress(''); setDialog('est'); }}><Plus />{tr('Establecimiento')}</Button>
                    {(production || issuer.hasCertificate) && <Button size="sm" variant={production ? 'outline' : 'default'} onClick={() => setSwitching(true)}>{production ? tr('Volver a pruebas') : tr('Pasar a producción')}</Button>}
                    <Button size="sm" variant="outline" onClick={() => setBranding(true)}><Palette />{tr('Logo y datos')}</Button>
                </div>}
            </CardHeader>
            <ConfirmDialog open={switching} onOpenChange={setSwitching} title={production ? tr('Volver a pruebas') : tr('Pasar a producción')}
                description={production ? tr('Los comprobantes nuevos se emitirán en pruebas y no tendrán validez tributaria.') : tr('Desde ahora los comprobantes tendrán validez tributaria ante el SRI. Antes, el RUC debe estar habilitado para producción en el SRI.')}
                confirmLabel={tr('Confirmar')} onConfirm={async () => { await api.put(`${base}/environment`, { environment: production ? 1 : 2 }); await onChanged(); }} />
            <CardContent className="grid gap-3 text-sm">
                {!issuer.hasCertificate && <Alert variant="destructive">{tr('Sin certificado de firma: no se pueden firmar comprobantes.')}</Alert>}
                {cert.error && <Alert variant="destructive">{cert.error}</Alert>}
                {c && <div className="grid gap-1">
                    <span>{tr('Titular:')}{' '}{c.subject}</span>
                    <span className="text-muted-foreground">{tr('Vigencia')}{' '}{date(c.notBefore.slice(0, 10))} → {date(c.notAfter.slice(0, 10))} · {c.daysToExpiry}{' '}{tr('días')}</span>
                    {c.expiringSoon && <Alert variant="destructive">{tr('El certificado vence pronto.')}</Alert>}
                </div>}
                <QueryState loading={establishments.loading} error={establishments.error} onRetry={establishments.reload}>
                    <div className="divide-y rounded border">
                        {(establishments.data ?? []).length === 0 && <p className="p-2 text-muted-foreground">{tr('Sin establecimientos')}</p>}
                        {(establishments.data ?? []).map((e) => {
                            const ps = (points.data ?? []).filter((p) => p.establishmentId === e.id);
                            return (
                                <div key={e.id} className="flex items-center justify-between gap-2 p-2">
                                    <span className="grid"><span className="font-medium">{e.code} · {e.address}</span><span className="text-muted-foreground">{ps.map((p) => `${p.establishmentCode}-${p.code}`).join(', ') || tr('Sin puntos de emisión')}</span></span>
                                    <span className="flex items-center gap-2">{!e.active && <StatusBadge value="DISABLED" />}{owner && <Button size="sm" variant="ghost" onClick={() => { setCode(''); setDialog(e); }}>{tr('+ Punto')}</Button>}</span>
                                </div>
                            );
                        })}
                    </div>
                </QueryState>
            </CardContent>
            <FormDialog open={dialog === 'cert'} onOpenChange={(o) => { if (!o) { setDialog(null); setPassword(''); } }} title={tr('Certificado de firma (.p12)')}
                description={tr('La contraseña se valida en el servidor y no se guarda en este navegador.')} submitLabel={tr('Cargar')} canSubmit={!!file && !!password}
                onSubmit={async () => { if (file) { await uploadCertificate(issuer.id, file, password); setPassword(''); await onChanged(); await cert.reload(); } }}>
                <Field label={tr('Archivo')}><Input type="file" accept=".p12,.pfx,application/x-pkcs12" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></Field>
                <Field label={tr('Contraseña')}><Input type="password" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
            </FormDialog>
            {branding && <BrandingDialog base={base} onClose={() => setBranding(false)} />}
            <PasswordReveal base={base} open={revealing} onClose={() => setRevealing(false)} />
            <FormDialog open={dialog === 'est'} onOpenChange={(o) => { if (!o) setDialog(null); }} title={tr('Nuevo establecimiento')} submitLabel={tr('Crear')} canSubmit={CODE3.test(code) && !!address.trim()}
                onSubmit={async () => { await api.post(`${base}/establishments`, { code, address: address.trim() }); await establishments.reload(); }}>
                <Field label={tr('Código (001)')}><Input value={code} inputMode="numeric" maxLength={3} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /></Field>
                <Field label={tr('Dirección')}><Input value={address} onChange={(e) => setAddress(e.target.value)} /></Field>
            </FormDialog>
            <FormDialog open={typeof dialog === 'object' && dialog !== null} onOpenChange={(o) => { if (!o) setDialog(null); }}
                title={typeof dialog === 'object' && dialog ? tr('Nuevo punto de emisión en {c}', { c: dialog.code }) : tr('Nuevo punto de emisión')} submitLabel={tr('Crear')} canSubmit={CODE3.test(code)}
                onSubmit={async () => { if (typeof dialog === 'object' && dialog) { await api.post(`${base}/establishments/${encodeURIComponent(dialog.id)}/emission-points`, { code }); await points.reload(); } }}>
                <Field label={tr('Código (001)')}><Input value={code} inputMode="numeric" maxLength={3} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /></Field>
            </FormDialog>
        </Card>
    );
}

type Branding = { email: string | null; phone: string | null; website: string | null; logo: string | null; logoType: string | null };
const MAX_LOGO = 150 * 1024;

/** Logo y contacto del emisor: salen en el PDF y en el correo al comprador, no en el XML del SRI. */
function BrandingDialog({ base, onClose }: { base: string; onClose: () => void }) {
    const current = useApi<Branding>(`${base}/branding`);
    const [edit, setEdit] = useState<{ email?: string; phone?: string; website?: string; logo?: string }>({});
    const [fileError, setFileError] = useState<string | null>(null);
    const c = current.data;
    const email = edit.email ?? c?.email ?? '';
    const phone = edit.phone ?? c?.phone ?? '';
    const website = edit.website ?? c?.website ?? '';
    const preview = edit.logo !== undefined ? edit.logo && `data:image/*;base64,${edit.logo}` : c?.logo && `data:${c.logoType};base64,${c.logo}`;

    const pick = (file: File | null) => {
        setFileError(null);
        if (!file) return;
        if (file.size > MAX_LOGO) { setFileError(tr('El logo admite hasta 150 KB.')); return; }
        const reader = new FileReader();
        reader.onload = () => setEdit((e) => ({ ...e, logo: String(reader.result).split(',')[1] }));
        reader.readAsDataURL(file);
    };

    return (
        <FormDialog open onOpenChange={(o) => { if (!o) onClose(); }} title={tr('Logo y datos del emisor')} description={tr('Aparecen en el PDF y en el correo que recibe tu cliente.')}
            submitLabel={tr('Guardar')} canSubmit={!!c}
            onSubmit={async () => { await api.put(`${base}/branding`, { email: email.trim() || null, phone, website, logo: edit.logo }); }}>
            {current.error && <Alert variant="destructive">{current.error}</Alert>}
            {preview ? <img src={preview} alt={tr('Logo del emisor')} className="max-h-20 w-fit" /> : <p className="text-sm text-muted-foreground">{tr('Sin logo')}</p>}
            <Field label={tr('Logo (PNG o JPG, hasta 150 KB)')}><Input type="file" accept="image/png,image/jpeg" onChange={(e) => pick(e.target.files?.[0] ?? null)} /></Field>
            {preview && <Button type="button" variant="ghost" className="w-fit" onClick={() => setEdit((e) => ({ ...e, logo: '' }))}>{tr('Quitar logo')}</Button>}
            {fileError && <Alert variant="destructive">{fileError}</Alert>}
            <Field label={tr('Correo de respuesta')}><Input type="email" value={email} onChange={(e) => setEdit((x) => ({ ...x, email: e.target.value }))} /></Field>
            <Field label={tr('Teléfono')}><Input value={phone} maxLength={40} onChange={(e) => setEdit((x) => ({ ...x, phone: e.target.value }))} /></Field>
            <Field label={tr('Sitio web')}><Input value={website} maxLength={200} onChange={(e) => setEdit((x) => ({ ...x, website: e.target.value }))} /></Field>
        </FormDialog>
    );
}
