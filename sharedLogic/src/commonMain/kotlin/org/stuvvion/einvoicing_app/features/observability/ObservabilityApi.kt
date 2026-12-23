package org.stuvvion.einvoicing_app.features.observability

import io.ktor.client.HttpClient
import io.ktor.client.request.get
import io.ktor.client.request.parameter
import org.stuvvion.einvoicing_app.core.http.ApiResult
import org.stuvvion.einvoicing_app.core.http.callApi

/** Salud de la facturación de la organización (solo OWNER). `period`: `24h`, `7d` o `30d`. */
class ObservabilityApi(private val http: HttpClient) {
    suspend fun overview(period: String): ApiResult<InvoicingOverview> = http.callApi { get("$BASE/overview") { parameter("period", period) } }

    /** De más nueva a más antigua; [before] es el `nextBefore` de la página anterior. [status]: `4xx`, `5xx` o null para todas. */
    suspend fun requests(period: String, status: String?, before: Long? = null): ApiResult<RequestPage> = http.callApi {
        get("$BASE/requests") { parameter("period", period); parameter("status", status); parameter("before", before) }
    }

    private companion object { const val BASE = "api/v1/observability" }
}
