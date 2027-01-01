import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { tr } from '@/i18n/tr';

type Tone = 'success' | 'warning' | 'danger' | 'muted' | 'neutral';
const TONE: Record<Tone, string> = {
    success: 'border-transparent bg-success/15 text-success',
    warning: 'border-transparent bg-warning/20 text-foreground',
    danger: 'border-transparent bg-destructive/10 text-destructive',
    muted: 'border-transparent bg-muted text-muted-foreground',
    neutral: 'border-border text-foreground',
};
const MAP: Record<string, [string, Tone]> = {
    VALIDATING: [tr('Validando'), 'muted'], VALIDATION_FAILED: [tr('Datos inválidos'), 'danger'], GENERATED: [tr('Generado'), 'muted'], SIGNED: [tr('Firmado'), 'muted'],
    SUBMITTING: [tr('Enviando'), 'warning'], SUBMISSION_UNCERTAIN: [tr('Envío incierto'), 'warning'], SUBMITTED: [tr('Recibido por el SRI'), 'warning'],
    PROCESSING: [tr('En proceso SRI'), 'warning'], AUTHORIZED: [tr('Autorizado'), 'success'], NOT_AUTHORIZED: [tr('No autorizado'), 'danger'],
    RETURNED: [tr('Devuelto'), 'danger'], FILED_IN_SRI: [tr('Presentada en SRI'), 'warning'], CONFIRMED: [tr('Confirmada'), 'success'],
    NORMAL: [tr('SRI operativo'), 'success'], CONTINGENCY: [tr('SRI sin respuesta'), 'danger'], RECEIVED: [tr('Recibido'), 'warning'], NONE: [tr('Sin enviar'), 'muted'],
    VOIDED: [tr('Anulado'), 'danger'],
    TERMINATED: [tr('Desvinculado'), 'muted'], CALCULATED: [tr('Calculado'), 'warning'],
    PRESENT: [tr('Presente'), 'success'], LATE: [tr('Atraso'), 'warning'], ABSENT: [tr('Ausente'), 'danger'], INCOMPLETE: [tr('Incompleto'), 'warning'],
    HOLIDAY: [tr('Feriado'), 'neutral'], REST_DAY: [tr('Descanso'), 'muted'], NO_SCHEDULE: [tr('Sin jornada'), 'muted'], ON_LEAVE: [tr('Permiso'), 'neutral'],
    ACTIVE: [tr('Activo'), 'success'], ARCHIVED: [tr('Archivado'), 'muted'], SUSPENDED: [tr('Suspendido'), 'danger'], RETIRED: [tr('Retirada'), 'muted'],
    TRIAL: [tr('Prueba'), 'warning'], PAST_DUE: [tr('En mora'), 'warning'], CANCELED: [tr('Cancelada'), 'muted'],
    DRAFT: [tr('Borrador'), 'muted'], PUBLISHED: [tr('Publicada'), 'success'],
    ISSUED: [tr('Emitida'), 'warning'], PAID: [tr('Pagada'), 'success'], VOID: [tr('Anulada'), 'danger'],
    SUCCESS: [tr('Éxito'), 'success'], FAILURE: [tr('Fallo'), 'danger'], DENIED: [tr('Denegado'), 'danger'],
    PUBLIC: [tr('Pública'), 'neutral'], PRIVATE: [tr('Privada'), 'neutral'], OWNER: [tr('Propietario'), 'neutral'], MEMBER: [tr('Miembro'), 'neutral'],
    PENDING: [tr('Pendiente'), 'warning'], APPROVED: [tr('Aprobada'), 'success'], REJECTED: [tr('Rechazada'), 'danger'], EXPIRED: [tr('Vencida'), 'muted'],
    CONSUMED: [tr('Consumida'), 'muted'], ENDED: [tr('Finalizada'), 'muted'], REVOKED: [tr('Revocada'), 'danger'],
    OPEN: [tr('Abierto'), 'danger'], ACK: [tr('Reconocido'), 'warning'], INVESTIGATING: [tr('Investigando'), 'warning'], MITIGATED: [tr('Mitigado'), 'neutral'],
    RESOLVED: [tr('Resuelto'), 'success'], CLOSED: [tr('Cerrado'), 'muted'],
    SEV1: ['SEV1', 'danger'], SEV2: ['SEV2', 'danger'], SEV3: ['SEV3', 'warning'], SEV4: ['SEV4', 'muted'],
    REQUESTED: [tr('Solicitada'), 'warning'], PENDING_PAYMENT: [tr('Pago pendiente'), 'warning'], DISABLED: [tr('Deshabilitada'), 'muted'],
    SUCCEEDED: [tr('Exitoso'), 'success'], FAILED: [tr('Fallido'), 'danger'], CANCELLED: [tr('Cancelado'), 'muted'], MANUAL_REQUIRED: [tr('Manual'), 'warning'],
};

export const statusLabel = (value: string) => MAP[value]?.[0] ?? value;

/** Valores desconocidos se muestran tal cual (el backend puede añadir estados). */
export function StatusBadge({ value }: { value: string }) {
    const [label, tone] = MAP[value] ?? [value, 'neutral' as Tone];
    return <Badge variant="outline" className={cn(TONE[tone])}>{label}</Badge>;
}