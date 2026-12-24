/** Utilidades de notas de crédito/débito y retenciones. */

export const VAT_PERCENT_CODES: Record<string, { code: string; rate: string }> = {
    ZERO: { code: '0', rate: '0' }, FIVE: { code: '5', rate: '5' }, TWELVE: { code: '2', rate: '12' }, THIRTEEN: { code: '10', rate: '13' },
    FOURTEEN: { code: '3', rate: '14' }, FIFTEEN: { code: '4', rate: '15' }, NOT_SUBJECT: { code: '6', rate: '0' }, EXEMPT: { code: '7', rate: '0' },
};

/** Número y fecha de la factura sustento, tomados de su clave de acceso (ddMMyyyy, tipo, RUC, ambiente, serie, secuencial…). */
export function supportFromAccessKey(key: string) {
    return {
        docCode: key.slice(8, 10),
        number: `${key.slice(24, 27)}-${key.slice(27, 30)}-${key.slice(30, 39)}`,
        issueDate: `${key.slice(4, 8)}-${key.slice(2, 4)}-${key.slice(0, 2)}`,
    };
}

/** El backend recibe montos como números (BigDecimal): se envían como literales JSON sin pasar por float. */
export function decimalsAsNumbers(value: unknown): string {
    return JSON.stringify(value).replace(/"(quantity|unitPrice|discount|total|amount|base|percent|rate|totalWithoutTaxes)":"(-?\d+(?:\.\d+)?)"/g, '"$1":$2');
}

/** Vista previa del valor retenido; el servidor es quien calcula el definitivo. */
export function withheld(base: string, percent: string): string {
    return ((Math.round(Number(base || 0) * Number(percent || 0)) || 0) / 100).toFixed(2);
}
