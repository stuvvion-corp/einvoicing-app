export type ReceivedSyncStatus = 'PENDING' | 'PROCESSED' | 'ERROR';

export interface SriCredentialsResponse {
  orgId: string;
  ruc: string;
  active: boolean;
  lastSyncAt: string | null;
}

export interface TriggerSyncRequest {
  year?: string;
  month?: string;
  day?: string;
}

export interface TriggerSyncResponse {
  orgId: string;
  year: string;
  month: string;
  day: string;
  newAccessKeysQueued: number;
}

export interface ReceivedDocumentSummary {
  accessKey: string;
  status: ReceivedSyncStatus;
  authorizationNumber: string | null;
  authorizationDate: string | null;
  issuerRuc: string | null;
  issuerName: string | null;
  docCode: string | null;
  totalAmount: number | null;
  attempts: number;
  errorDetail: string | null;
  updatedAt: string;
}

export const SRI_DOC_TYPE_LABELS: Record<string, string> = {
  '01': 'Factura',
  '03': 'Liquidación de Compra',
  '04': 'Nota de Crédito',
  '05': 'Nota de Débito',
  '06': 'Guía de Remisión',
  '07': 'Comprobante de Retención',
};
