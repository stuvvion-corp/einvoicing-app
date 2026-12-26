import { previewInvoiceTotals } from 'sharedLogic';
import { ApiError } from './api';
import type { CertificateStatus, InvoiceLine, Totals } from './invoicing-types';
import { gateway } from './session';
import { tr } from '@/i18n/tr';

export const DOCUMENT_TYPES: Record<string, string> = {
    '01': tr('Factura'), '03': tr('Liquidación de compra'), '04': tr('Nota de crédito'), '05': tr('Nota de débito'), '06': tr('Guía de remisión'), '07': tr('Comprobante de retención'),
};
export const BUYER_ID_TYPES: Record<string, string> = { '04': 'RUC', '05': tr('Cédula'), '06': tr('Pasaporte'), '07': tr('Consumidor final'), '08': tr('Identificación del exterior') };
export const CONSUMER_FINAL = { idType: '07', id: '9999999999999', name: 'CONSUMIDOR FINAL' };
export const VAT_RATES: Record<string, string> = {
    ZERO: '0 %', FIVE: '5 %', TWELVE: '12 %', THIRTEEN: '13 %', FOURTEEN: '14 %', FIFTEEN: '15 %', NOT_SUBJECT: tr('No objeto de IVA'), EXEMPT: tr('Exento de IVA'),
};
/** Formas de pago SRI más usadas. El catálogo está "por validar" en el backend: se admite cualquier código de 2 dígitos. */
export const PAYMENT_METHODS: Record<string, string> = {
    '01': tr('Sin utilización del sistema financiero'), '16': tr('Tarjeta de débito'), '19': tr('Tarjeta de crédito'), '20': tr('Otros con utilización del sistema financiero'),
};
export const STATE_LABELS: Record<string, string> = {
    AUTHORIZED: tr('Autorizado'), PROCESSING: tr('En proceso SRI'), SUBMITTED: tr('Recibido por el SRI'), SUBMISSION_UNCERTAIN: tr('Envío incierto'),
    RETURNED: tr('Devuelto'), NOT_AUTHORIZED: tr('No autorizado'), VALIDATION_FAILED: tr('Datos inválidos'), FAILED: tr('Fallido'),
};
export const FINAL_STATES = new Set(['VALIDATION_FAILED', 'AUTHORIZED', 'NOT_AUTHORIZED', 'RETURNED', 'FAILED']);
export const DECIMAL = /^\d+(\.\d+)?$/;

/** Mismo cálculo que el backend (InvoiceCalculator), implementado una sola vez en sharedLogic. null si hay datos inválidos. */
export function previewTotals(lines: InvoiceLine[], tip = '0'): Totals | null {
    const json = previewInvoiceTotals(JSON.stringify(lines), tip);
    return json ? (JSON.parse(json) as Totals) : null;
}

/** Fecha civil de Ecuador continental (AAAA-MM-DD) para la fecha de emisión. */
export function ecuadorToday(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

/** GET de contenido no JSON (RIDE HTML, XML, CSV) con el Bearer de la sesión. */
export async function fetchText(path: string, accept: string): Promise<string> {
    const r = await gateway.requestText(path, accept);
    if (r.status < 200 || r.status >= 300) throw new ApiError(r.status, r.errorMessage ?? `Error HTTP ${r.status}`);
    return r.body;
}

export function downloadText(content: string, filename: string, type: string) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Descarga un archivo binario (RIDE en PDF) con la sesión actual. */
export async function downloadBinary(path: string, filename: string, type: string) {
    const r = await gateway.download(path, type);
    if (r.status < 200 || r.status >= 300) throw new ApiError(r.status, r.errorMessage ?? `Error HTTP ${r.status}`);
    const url = URL.createObjectURL(new Blob([new Uint8Array(r.bytes)], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Carga del certificado .p12 (multipart vía sharedLogic). La contraseña no se guarda en el navegador. */
export async function uploadCertificate(issuerId: string, file: File, password: string): Promise<CertificateStatus> {
    const bytes = new Int8Array(await file.arrayBuffer());
    const r = await gateway.uploadCertificate(issuerId, bytes, password);
    if (r.status < 200 || r.status >= 300) throw new ApiError(r.status, r.errorMessage ?? `Error HTTP ${r.status}`);
    return JSON.parse(r.body) as CertificateStatus;
}

/** Cédula (05) o RUC (04) según los dígitos escritos; los demás tipos no cambian. */
export function idTypeFor(identification: string, current: string): string {
    if ((current !== '04' && current !== '05') || !/^\d+$/.test(identification)) return current;
    return identification.length === 13 ? '04' : identification.length === 10 ? '05' : current;
}

/** El backend recibe números (BigDecimal): se envían como literales JSON sin pasar por float. */
export function invoiceJson(value: unknown): string {
    return JSON.stringify(value).replace(/"(quantity|unitPrice|discount|total|rate|bottles)":"(-?\d+(?:\.\d+)?)"/g, '"$1":$2');
}

export const FREQUENCIES: Record<string, string> = { WEEKLY: tr('Cada semana'), MONTHLY: tr('Cada mes'), YEARLY: tr('Cada año') };

/** Fecha `AAAA-MM-DD` a `days` días de hoy en Ecuador. */
export function inDays(days: number): string {
    const d = new Date(`${ecuadorToday()}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
}
