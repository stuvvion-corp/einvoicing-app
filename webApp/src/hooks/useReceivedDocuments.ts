import { useCallback, useEffect, useState } from 'react';
import { receivedDocumentsApi } from '../services/receivedDocumentsApi';
import {
  ReceivedDocumentSummary,
  ReceivedSyncStatus,
  TriggerSyncRequest,
} from '../types/receivedDocuments';

export function useReceivedDocuments(token: string) {
  const [documents, setDocuments] = useState<ReceivedDocumentSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState<ReceivedSyncStatus | undefined>(undefined);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);

  const fetchDocuments = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await receivedDocumentsApi.list(token, statusFilter, page, 50);
      setDocuments(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando comprobantes');
    } finally {
      setLoading(false);
    }
  }, [token, statusFilter, page]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  // Polling ligero cada 8 segundos solo mientras existan documentos en cola PENDING
  useEffect(() => {
    const hasPending = documents.some((doc) => doc.status === 'PENDING');
    if (!hasPending || !token) return;

    const interval = window.setInterval(() => {
      receivedDocumentsApi
        .list(token, statusFilter, page, 50)
        .then(setDocuments)
        .catch(() => {});
    }, 8000);

    return () => window.clearInterval(interval);
  }, [documents, token, statusFilter, page]);

  const triggerSync = async (params: TriggerSyncRequest) => {
    setSyncing(true);
    setError(null);
    setLastSyncMessage(null);
    try {
      const res = await receivedDocumentsApi.triggerSync(token, params);
      setLastSyncMessage(
        `Sincronización completada: ${res.newAccessKeysQueued} clave(s) nueva(s) encolada(s) para descarga XML.`
      );
      await fetchDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al sincronizar con el SRI');
    } finally {
      setSyncing(false);
    }
  };

  const retryDocument = async (accessKey: string) => {
    setError(null);
    try {
      await receivedDocumentsApi.retry(token, accessKey);
      await fetchDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error reintentando descarga');
    }
  };

  const downloadXml = async (accessKey: string) => {
    setError(null);
    try {
      await receivedDocumentsApi.downloadXml(token, accessKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error descargando XML');
    }
  };

  return {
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
  };
}
