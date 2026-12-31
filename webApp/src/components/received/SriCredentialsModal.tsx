
import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { receivedDocumentsApi } from "@/services/receivedDocumentsApi";

interface SriCredentialsModalProps {
  token: string;
  isOpen: boolean;
  onClose: () => void;
  onSaved: (ruc: string) => void;
}

export const SriCredentialsModal = ({
  token,
  isOpen,
  onClose,
  onSaved,
}: SriCredentialsModalProps) => {
  const [ruc, setRuc] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (
      e: FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setError(null);

    const normalizedRuc = ruc.trim();

    if (!/^\d{13}$/.test(normalizedRuc)) {
      setError("El RUC debe tener exactamente 13 dígitos numéricos.");
      return;
    }

    if (!password.trim()) {
      setError("Ingresa la clave de acceso a SRI en Línea.");
      return;
    }

    setSaving(true);

    try {
      const saved = await receivedDocumentsApi.saveCredentials(
          token,
          normalizedRuc,
          password
      );

      setPassword("");
      onSaved(saved.ruc);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron guardar las credenciales."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRucChange = (
      e: ChangeEvent<HTMLInputElement>
  ) => {
    setRuc(e.target.value.replace(/\D/g, ""));
  };

  const handlePasswordChange = (
      e: ChangeEvent<HTMLInputElement>
  ) => {
    setPassword(e.target.value);
  };

  return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">

          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">
              Credenciales Portal SRI en Línea
            </h2>

            <button
                type="button"
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          </div>

          <p className="mb-4 text-sm text-gray-600">
            La clave se cifra con AES-256 en la bóveda del servidor
            y se utiliza únicamente para consultar tus comprobantes recibidos.
          </p>

          {error && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                RUC del Contribuyente
              </label>

              <input
                  type="text"
                  maxLength={13}
                  value={ruc}
                  onChange={handleRucChange}
                  placeholder="1790000000001"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  required
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Clave SRI en Línea
              </label>

              <input
                  type="password"
                  value={password}
                  onChange={handlePasswordChange}
                  placeholder="••••••••••••"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  required
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">

              <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancelar
              </button>

              <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? "Guardando..." : "Guardar Credenciales"}
              </button>

            </div>
          </form>
        </div>
      </div>
  );
};