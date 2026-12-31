# Integración Frontend — Comprobantes Recibidos SRI (`stuvvion-corp/einvoicing-app`)

Este paquete contiene los archivos listos para integrar el módulo de **Comprobantes Recibidos SRI** en tu aplicación React/TypeScript (`einvoicing-app`).

## Estructura incluida

- `src/types/receivedDocuments.ts`: Tipos TypeScript alineados con los DTOs de `ReceivedDocumentsController.kt`.
- `src/services/receivedDocumentsApi.ts`: Cliente HTTP (`fetch`) con autenticación `Bearer <token>` de Management y descarga directa de `.xml`.
- `src/hooks/useReceivedDocuments.ts`: Hook personalizado con paginación, filtro por estado (`PENDING`, `PROCESSED`, `ERROR`), acciones (`saveCredentials`, `triggerSync`, `retry`, `downloadXml`) y **polling automático cada 8s** únicamente mientras existan registros en estado `PENDING`.
- `src/components/received/SriCredentialsModal.tsx`: Modal para registrar/actualizar el RUC (13 dígitos) y la clave de SRI en Línea.
- `src/components/received/ReceivedDocumentsPage.tsx`: Vista completa con barra de filtros (Año, Mes, Día = Todos, Estado), tarjetas resumen, botón de sincronización y tabla de comprobantes.

## Cómo integrarlo

1. Copia la carpeta `src/` dentro de la raíz de tu proyecto `einvoicing-app`.
2. Asegúrate de tener configurada la variable de entorno en tu `.env` del frontend:
   ```env
   VITE_API_URL=http://localhost:8080
   ```
3. Pasa el JWT activo del usuario (emitido por Management con el claim `org_id`) como prop `token` al componente `<ReceivedDocumentsPage token={token} />` o conéctalo a tu contexto/hook de sesión actual.
