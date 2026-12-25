import { en } from './en';

const spanish = typeof navigator !== 'undefined' && !!navigator.language?.toLowerCase().startsWith('es');

export const locale = spanish ? 'es-EC' : 'en-US';
if (typeof document !== 'undefined') document.documentElement.lang = spanish ? 'es' : 'en';

/** Texto del panel: español o inglés según el navegador. Reemplaza `{var}`. El compilador exige la traducción. */
export function tr(es: keyof typeof en, vars?: Record<string, string | number>): string {
  let s: string = spanish ? es : en[es];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}
