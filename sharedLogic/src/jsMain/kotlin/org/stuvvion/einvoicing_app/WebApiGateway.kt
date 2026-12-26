package org.stuvvion.einvoicing_app

import kotlin.js.JsExport
import kotlin.js.Promise
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.promise
import org.stuvvion.einvoicing_app.facade.ApiBytesResponse
import org.stuvvion.einvoicing_app.facade.ApiGatewayCore
import org.stuvvion.einvoicing_app.facade.ApiResponse
import org.stuvvion.einvoicing_app.facade.SessionFacade
import org.stuvvion.einvoicing_app.core.http.ApiJson
import org.stuvvion.einvoicing_app.core.http.ApiResult
import org.stuvvion.einvoicing_app.core.http.userMessage
import org.stuvvion.einvoicing_app.features.invoicing.CertificateStatus
import org.stuvvion.einvoicing_app.features.invoicing.ImportResult

/** Pasarela para la UI Web. Los contratos tipados de las vistas viven en `src/lib/types.ts`. */
@JsExport
class WebApiGateway internal constructor(private val session: SessionFacade) {
    private val core = ApiGatewayCore(session.container)
    private val scope = CoroutineScope(SupervisorJob())

    /** `path` relativo a la base URL, p. ej. "api/v1/hr/employees?limit=50". `body` es JSON o null. */
    fun request(method: String, path: String, body: String?): Promise<ApiResponse> =
        scope.promise { core.execute(method, path, body) }

    /** Igual que [request] con cabecera `Idempotency-Key` (operaciones que el backend exige idempotentes). */
    fun requestIdempotent(method: String, path: String, body: String?, idempotencyKey: String): Promise<ApiResponse> =
        scope.promise { core.execute(method, path, body, idempotencyKey) }

    /** GET de contenido no JSON (HTML, XML, CSV) con el mismo Bearer; `accept` es el tipo esperado. */
    fun requestText(path: String, accept: String): Promise<ApiResponse> =
        scope.promise { core.execute("GET", path, null, accept = accept) }

    /** GET binario (PDF) con el mismo Bearer; `bytes` llega a JS como Int8Array. */
    fun download(path: String, accept: String): Promise<ApiBytesResponse> =
        scope.promise { core.download(path, accept) }

    /** Carga masiva de "catalog" o "contacts" desde un .xlsx o .csv (`Int8Array`). */
    fun importFile(resource: String, bytes: ByteArray, companyName: String?): Promise<ApiResponse> = scope.promise {
        when (val r = session.container.invoicing.importFile(resource, bytes, companyName)) {
            is ApiResult.Success -> ApiResponse(200, ApiJson.encodeToString(ImportResult.serializer(), r.value), null)
            is ApiResult.Failure -> ApiResponse(400, "", r.error.userMessage())
        }
    }

    /** Carga del certificado .p12 (multipart). `p12` llega como Int8Array desde `File.arrayBuffer()`. */
    fun uploadCertificate(issuerId: String, p12: ByteArray, password: String): Promise<ApiResponse> = scope.promise {
        when (val r = session.container.invoicing.uploadCertificate(issuerId, p12, password)) {
            is ApiResult.Success -> ApiResponse(200, ApiJson.encodeToString(CertificateStatus.serializer(), r.value), null)
            is ApiResult.Failure -> ApiResponse(400, "", r.error.userMessage())
        }
    }
}

@JsExport
fun createWebGateway(session: SessionFacade): WebApiGateway = WebApiGateway(session)