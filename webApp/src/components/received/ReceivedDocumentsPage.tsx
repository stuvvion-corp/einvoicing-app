import React, { useState } from 'react';
import { useReceivedDocuments } from '../../hooks/useReceivedDocuments';
import {
  ReceivedSyncStatus,
  SRI_DOC_TYPE_LABELS,
} from '../../types/receivedDocuments';
import { SriCredentialsModal } from './SriCredentialsModal';

interface ReceivedDocumentsPageProps {
  token: string;
}

const MONTHS = [
  { value: '1', label: 'Enero' },
  { value: '2', label: 'Febrero' },
  { value: '3', label: 'Marzo' },
  { value: '4', label: 'Abril' },
  { value: '5', label: 'Mayo' },
  { value: '6', label: 'Junio' },
  { value: '7', label: 'Julio' },
  { value: '8', label: 'Agosto' },
  { value: '9', label: 'Septiembre' },
  { value: '10', label: 'Octubre' },
  { value: '11', label: 'Noviembre' },
  { value: '12', label: 'Diciembre' },
];

export const ReceivedDocumentsPage: React.FC<ReceivedDocumentsPageProps> = ({ token }) => {
  const now = new Date();
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [day, setDay] = useState('0'); // "0" = Todos los días del mes
  const [credentialsOpen, setCredentialsOpen] = useState(false);
  const [configuredRuc, setConfiguredRuc] = useState<string | null>(null);

  const {
    documents,
    statusFilter,
    setStatusFilter,
    page,
    setPage,
    loading,
    syncing,
    error,
    lastSyncMessage,
    fetchDocuments,
    triggerSync,
    retryDocument,
    downloadXml,
  } = useReceivedDocuments(token);

  const years = Array.from({ length: 5 }, (_, idx) => String(now.getFullYear() - idx));
  const days = Array.from({ length: 31 }, (_, idx) => String(idx + 1));

  const statusBadge = (status: ReceivedSyncStatus) => {
    switch (status) {
      case 'PROCESSED':
        return (
          <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
            Autorizado / XML Listo
          </span>
        );
      case 'PENDING':
        return (
          <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
            En cola SOAP...
          </span>
        );
      case 'ERROR':
        return (
          <span className="inline-flex rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800">
            Error
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 p-6">
      {/* Encabezado */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Comprobantes Electrónicos Recibidos (SRI)
          </h1>
          <p className="text-sm text-gray-500">
            Extracción automática de claves de acceso y descarga de XML autorizados desde el SRI.
            {configuredRuc && ` · RUC activo: ${configuredRuc}`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCredentialsOpen(true)}
          className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"
        >
          Configurar Clave SRI
        </button>
      </div>

      {/* Barra de Sincronización */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Año</label>
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Mes</label>
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Día</label>
            <select
              value={day}
              onChange={(e) => setDay(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="0">Todos los días</option>
              {days.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={syncing}
            onClick={() => triggerSync({ year, month, day })}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {syncing ? 'Consultando portal SRI...' : 'Sincronizar ahora'}
          </button>

          <div className="ml-auto flex items-center gap-2">
            <select
              value={statusFilter ?? ''}
              onChange={(e) => {
                setPage(0);
                setStatusFilter(
                  e.target.value ? (e.target.value as ReceivedSyncStatus) : undefined
                );
              }}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">Todos los estados</option>
              <option value="PROCESSED">Procesados (XML)</option>
              <option value="PENDING">Pendientes</option>
              <option value="ERROR">Con error</option>
            </select>

            <button
              type="button"
              onClick={fetchDocuments}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
            >
              Actualizar
            </button>
          </div>
        </div>
      </div>

      {/* Alertas */}
      {lastSyncMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {lastSyncMessage}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Tabla de Resultados */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
            <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-600">
              <tr>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Emisor</th>
                <th className="px-4 py-3">Clave de Acceso</th>
                <th className="px-4 py-3">Fecha Autorización</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading && documents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    Cargando comprobantes...
                  </td>
                </tr>
              ) : documents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    No hay comprobantes registrados para este filtro.
                  </td>
                </tr>
              ) : (
                documents.map((doc) => (
                  <tr key={doc.accessKey} className="hover:bg-gray-50">
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-900">
                      {doc.docCode
                        ? SRI_DOC_TYPE_LABELS[doc.docCode] ?? `Doc ${doc.docCode}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">
                        {doc.issuerName ?? 'Pendiente de descarga'}
                      </div>
                      <div className="text-xs text-gray-500">{doc.issuerRuc ?? ''}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-600">
                      {doc.accessKey}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-600">
                      {doc.authorizationDate ?? '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-gray-900">
                      {doc.totalAmount != null ? `$${doc.totalAmount.toFixed(2)}` : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {statusBadge(doc.status)}
                      {doc.errorDetail && (
                        <div className="mt-1 max-w-xs truncate text-xs text-red-600" title={doc.errorDetail}>
                          {doc.errorDetail}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {doc.status === 'PROCESSED' && (
                        <button
                          type="button"
                          onClick={() => downloadXml(doc.accessKey)}
                          className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                        >
                          Descargar XML
                        </button>
                      )}
                      {doc.status === 'ERROR' && (
                        <button
                          type="button"
                          onClick={() => retryDocument(doc.accessKey)}
                          className="rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
                        >
                          Reintentar
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-600">
          <span>Página {page + 1}</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="rounded border border-gray-300 bg-white px-3 py-1 disabled:opacity-50"
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={documents.length < 50}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-gray-300 bg-white px-3 py-1 disabled:opacity-50"
            >
              Siguiente
            </button>
          </div>
        </div>
      </div>

      <SriCredentialsModal
        token={token}
        isOpen={credentialsOpen}
        onClose={() => setCredentialsOpen(false)}
        onSaved={(ruc) => setConfiguredRuc(ruc)}
      />
    </div>
  );
};
