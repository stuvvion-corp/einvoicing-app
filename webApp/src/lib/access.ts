/** Respuesta de `GET /api/v1/access`: la cuenta STUVVION es común, el producto se contrata aparte. */
export interface PlanAccess { level: 'FULL' | 'READ_ONLY' | 'NONE'; reason?: string | null }

export const MANAGER_URL = (import.meta.env.VITE_STUVVION_MANAGER_URL as string) || 'https://manager.stuvvion.com';
