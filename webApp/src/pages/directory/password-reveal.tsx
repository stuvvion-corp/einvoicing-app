import { useState } from 'react';
import { Field } from '@/components/shared/form-dialog';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api, errorMessage } from '@/lib/api';
import { tr } from '@/i18n/tr';

/**
 * Contraseña de la firma guardada: código de 6 dígitos al correo verificado del OWNER y, con él, la contraseña.
 * Nada se conserva al cerrar el diálogo.
 */
export function PasswordReveal({ base, open, onClose }: { base: string; open: boolean; onClose: () => void }) {
    const [sentTo, setSentTo] = useState<string | null>(null);
    const [minutes, setMinutes] = useState(10);
    const [code, setCode] = useState('');
    const [password, setPassword] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const run = async (fn: () => Promise<void>) => {
        setBusy(true); setError(null);
        try { await fn(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
    };
    const send = () => run(async () => {
        const r = await api.postEmpty<{ sentTo: string; expiresInMinutes: number }>(`${base}/certificate/password-challenge`);
        setSentTo(r.sentTo); setMinutes(r.expiresInMinutes); setCode('');
    });
    const reveal = () => run(async () => {
        const r = await api.post<{ password: string }>(`${base}/certificate/password-reveal`, { code });
        setPassword(r.password);
    });
    const close = () => { setSentTo(null); setCode(''); setPassword(null); setError(null); onClose(); };

    return (
        <Dialog open={open} onOpenChange={(o) => { if (!o && !busy) close(); }}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{tr('Contraseña de la firma')}</DialogTitle>
                    <DialogDescription>{tr('Por seguridad te enviamos un código de 6 dígitos al correo de tu cuenta.')}</DialogDescription>
                </DialogHeader>
                {password !== null ? (
                    <div className="grid gap-3">
                        <Field label={tr('Contraseña')}><Input readOnly value={password} autoComplete="off" onFocus={(e) => e.target.select()} /></Field>
                        <Button onClick={close}>{tr('Listo')}</Button>
                    </div>
                ) : sentTo === null ? (
                    <Button disabled={busy} onClick={() => void send()}>{busy ? tr('Enviando…') : tr('Enviar código')}</Button>
                ) : (
                    <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (!busy && code.length === 6) void reveal(); }}>
                        <p className="text-sm text-muted-foreground">{tr('Enviado a')}{' '}{sentTo}{tr('. Vence en')}{' '}{minutes}{' '}{tr('minutos.')}</p>
                        <Field label={tr('Código')}><Input value={code} inputMode="numeric" autoComplete="one-time-code" maxLength={6} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /></Field>
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="ghost" disabled={busy} onClick={() => void send()}>{tr('Reenviar')}</Button>
                            <Button type="submit" disabled={busy || code.length !== 6}>{busy ? tr('Comprobando…') : tr('Ver contraseña')}</Button>
                        </div>
                    </form>
                )}
                {error && <Alert variant="destructive">{error}</Alert>}
            </DialogContent>
        </Dialog>
    );
}
