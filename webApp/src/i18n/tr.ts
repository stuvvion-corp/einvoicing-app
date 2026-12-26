import { en } from './en';

export type Language = 'auto' | 'es' | 'en';
const LANGUAGE_KEY = 'stuvvion.language';

export function storedLanguage(): Language {
    try { const v = localStorage.getItem(LANGUAGE_KEY); if (v === 'es' || v === 'en') return v; } catch { /* sin storage */ }
    return 'auto';
}

/** Los textos se resuelven al cargar: cambiar de idioma recarga la página. */
export function setLanguage(language: Language): void {
    try { if (language === 'auto') localStorage.removeItem(LANGUAGE_KEY); else localStorage.setItem(LANGUAGE_KEY, language); } catch { /* sin storage */ }
    location.reload();
}

const chosen = storedLanguage();
const spanish = chosen === 'es' || (chosen === 'auto' && typeof navigator !== 'undefined' && !!navigator.language?.toLowerCase().startsWith('es'));

export const locale = spanish ? 'es-EC' : 'en-US';
if (typeof document !== 'undefined') document.documentElement.lang = spanish ? 'es' : 'en';

/** Texto del panel: español o inglés según la preferencia o el navegador. Reemplaza `{var}`. El compilador exige la traducción. */
export function tr(es: keyof typeof en, vars?: Record<string, string | number>): string {
  let s: string = spanish ? es : en[es];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}
