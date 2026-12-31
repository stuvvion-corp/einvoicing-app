import {
  ReceivedDocumentSummary,
  ReceivedSyncStatus,
  SriCredentialsResponse,
  TriggerSyncRequest,
  TriggerSyncResponse,
} from '../types/receivedDocuments';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8080';

function jsonHeaders(token: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Error HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const receivedDocumentsApi = {
  async saveCredentials(
    token: string,
    ruc: string,
    password: string
  ): Promise<SriCredentialsResponse> {
    const res = await fetch(`${API_BASE}/api/v1/received-documents/credentials`, {
      method: 'POST',
      headers: jsonHeaders(token),
      body: JSON.stringify({ ruc, password }),
    });
    return handleResponse<SriCredentialsResponse>(res);
  },

  async triggerSync(
    token: string,
    params?: TriggerSyncRequest
  ): Promise<TriggerSyncResponse> {
    const res = await fetch(`${API_BASE}/api/v1/received-documents/sync`, {
      method: 'POST',
      headers: jsonHeaders(token),
      body: JSON.stringify(params ?? {}),
    });
    return handleResponse<TriggerSyncResponse>(res);
  },

  async list(
    token: string,
    status?: ReceivedSyncStatus,
    page = 0,
    size = 50
  ): Promise<ReceivedDocumentSummary[]> {
    const query = new URLSearchParams({
      page: String(page),
      size: String(size),
    });
    if (status) {
      query.set('status', status);
    }

    const res = await fetch(
      `${API_BASE}/api/v1/received-documents?${query.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );
    return handleResponse<ReceivedDocumentSummary[]>(res);
  },

  async downloadXml(token: string, accessKey: string): Promise<void> {
    const res = await fetch(
      `${API_BASE}/api/v1/received-documents/${accessKey}/xml`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || 'No se pudo descargar el archivo XML');
    }

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${accessKey}.xml`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async retry(
    token: string,
    accessKey: string
  ): Promise<ReceivedDocumentSummary> {
    const res = await fetch(
      `${API_BASE}/api/v1/received-documents/${accessKey}/retry`,
      {
        method: 'POST',
        headers: jsonHeaders(token),
      }
    );
    return handleResponse<ReceivedDocumentSummary>(res);
  },
};
