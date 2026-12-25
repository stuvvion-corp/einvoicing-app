import type { InvoiceLine } from './invoicing-types';
import { tr } from '@/i18n/tr';

export const BULK_COLUMNS = ['factura', 'tipo_id', 'identificacion', 'razon_social', 'email', 'direccion', 'codigo', 'descripcion', 'cantidad', 'precio', 'descuento', 'iva', 'forma_pago'] as const;

export const BULK_TEMPLATE = `${BULK_COLUMNS.join(';')}\r\n1;05;1710034065;Juan Pérez;juan@example.com;Quito;SERV-1;Mensualidad;1;25,00;0;15;01\r\n`;

const VAT: Record<string, string> = { '0': 'ZERO', '5': 'FIVE', '12': 'TWELVE', '13': 'THIRTEEN', '14': 'FOURTEEN', '15': 'FIFTEEN', no_objeto: 'NOT_SUBJECT', exento: 'EXEMPT' };

export type BulkInvoice = {
    ref: string;
    buyer: { idType: string; id: string; name: string; email: string | null; address: string | null };
    lines: InvoiceLine[];
    method: string;
};

/** CSV con comas o punto y coma y comillas dobles; admite saltos de línea dentro de comillas. */
export function parseCsv(text: string): string[][] {
    const source = text.replace(/^\uFEFF/, '');
    const header = source.slice(0, source.indexOf('\n') + 1 || source.length);
    const separator = header.split(';').length > header.split(',').length ? ';' : ',';
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < source.length; i++) {
        const c = source[i];
        if (quoted) {
            if (c !== '"') cell += c;
            else if (source[i + 1] === '"') { cell += '"'; i++; }
            else quoted = false;
        } else if (c === '"') quoted = true;
        else if (c === separator) { row.push(cell); cell = ''; }
        else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
        else if (c !== '\r') cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((v) => v.trim()));
}

const decimal = (v: string) => v.trim().replace(',', '.');

/** Las filas con el mismo valor en `factura` son líneas de una sola factura; los datos del cliente salen de la primera. */
export function readBulk(text: string): { invoices: BulkInvoice[]; errors: string[] } {
    const [header, ...rows] = parseCsv(text);
    if (!header) return { invoices: [], errors: [tr('El archivo está vacío.')] };
    const names = header.map((h) => h.trim().toLowerCase());
    const missing = BULK_COLUMNS.filter((c) => !names.includes(c));
    if (missing.length) return { invoices: [], errors: [tr('Faltan columnas: {c}', { c: missing.join(', ') })] };

    const invoices = new Map<string, BulkInvoice>();
    const errors: string[] = [];
    rows.forEach((values, i) => {
        const get = (c: (typeof BULK_COLUMNS)[number]) => (values[names.indexOf(c)] ?? '').trim();
        const at = tr('Fila {n}', { n: i + 2 });
        const ref = get('factura');
        const vat = VAT[get('iva').toLowerCase().replace('%', '')];
        const line: InvoiceLine = { mainCode: get('codigo'), description: get('descripcion'), quantity: decimal(get('cantidad')), unitPrice: decimal(get('precio')), discount: decimal(get('descuento')) || '0', vat };
        const number = /^\d+(\.\d{1,6})?$/;
        if (!ref) errors.push(`${at}: ${tr('falta el valor de «factura»')}`);
        else if (!vat) errors.push(`${at}: ${tr('IVA no reconocido (use 0, 5, 12, 13, 14, 15, no_objeto o exento)')}`);
        else if (!line.mainCode || !line.description) errors.push(`${at}: ${tr('falta código o descripción')}`);
        else if (![line.quantity, line.unitPrice, line.discount].every((v) => number.test(v))) errors.push(`${at}: ${tr('cantidad, precio o descuento no válidos (sin separador de miles)')}`);
        else {
            const found = invoices.get(ref);
            if (found) found.lines.push(line);
            else {
                // Excel quita el cero inicial de cédulas y RUC: se repone según el tipo.
                const idType = get('tipo_id').padStart(2, '0');
                const width = idType === '05' ? 10 : idType === '04' ? 13 : 0;
                const id = get('identificacion').padStart(width, '0');
                if (!get('razon_social') || !id) errors.push(`${at}: ${tr('falta la identificación o la razón social')}`);
                else invoices.set(ref, { ref, buyer: { idType, id, name: get('razon_social'), email: get('email') || null, address: get('direccion') || null }, lines: [line], method: get('forma_pago').padStart(2, '0') || '01' });
            }
        }
    });
    return { invoices: [...invoices.values()], errors };
}

/** Excel en español suele guardar el CSV en Windows-1252. */
export function decodeCsv(bytes: ArrayBuffer): string {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { return new TextDecoder('windows-1252').decode(bytes); }
}
