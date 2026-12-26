import { useCallback, useEffect, useState } from 'react';
import { useSession } from '@/hooks/use-session';
import { tr } from '@/i18n/tr';

/** Llamadas a Management (la cuenta, el equipo y el plan viven allí) con el token del cliente de esta pestaña. */
const BASE = (import.meta.env.VITE_STUVVION_AUTH_BASE_URL as string) ?? '';
const TOKENS_KEY = 'stuvvion.session.auth.tokens';

export type TenantProfile = {
    userId: string; email: string; displayName: string; role: string; emailVerified: boolean;
    organizationId: string; organizationSlug: string; organizationName: string; lastLoginAt?: string | null;
};

export async function management<T>(path: string, init?: { method: 'POST' | 'PUT'; body: unknown }): Promise<T> {
    let access: string | undefined;
    try { access = JSON.parse(sessionStorage.getItem(TOKENS_KEY) ?? 'null')?.accessToken; } catch { /* sin sesión */ }
    if (!BASE || !access) throw new Error(tr('No se pudo conectar con STUVVION Management.'));
    const res = await fetch(`${BASE}${path}`, {
        method: init?.method ?? 'GET',
        headers: { Authorization: `Bearer ${access}`, ...(init ? { 'Content-Type': 'application/json' } : {}) },
        body: init ? JSON.stringify(init.body) : undefined,
    }).catch(() => { throw new Error(tr('No se pudo conectar con STUVVION Management.')); });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) throw new Error(data?.detail || data?.message || `HTTP ${res.status}`);
    return data as T;
}

/** Lectura con estados de carga y error; `path` null espera. */
export function useManagement<T>(path: string | null) {
    const signedIn = useSession()?.status === 'SIGNED_IN';
    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const reload = useCallback(async () => {
        if (!path || !signedIn) return;
        setLoading(true); setError(null);
        try { setData(await management<T>(path)); }
        catch (e) { setError((e as Error).message); }
        finally { setLoading(false); }
    }, [path, signedIn]);
    useEffect(() => { void reload(); }, [reload]);
    return { data, error, loading, reload };
}
