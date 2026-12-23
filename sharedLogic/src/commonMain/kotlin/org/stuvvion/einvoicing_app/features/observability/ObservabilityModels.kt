package org.stuvvion.einvoicing_app.features.observability

import kotlinx.serialization.Serializable

/** Contratos de `/api/v1/observability`. `route` es siempre el patrón, nunca la ruta real. */
@Serializable
class InvoicingOverview(
    val documents: DocumentTotals, val previous: DocumentTotals, val authorizationTime: AuthorizationTime,
    val rejections: List<Rejection> = emptyList(), val certificates: List<CertificateExpiry> = emptyList(), val api: ApiHealth, val webhooks: WebhookHealth,
)

@Serializable
class DocumentTotals(val total: Long, val authorized: Long, val rejected: Long, val failed: Long, val inProgress: Long, val authorizationRate: Double? = null)
@Serializable class AuthorizationTime(val p50Seconds: Long? = null, val p95Seconds: Long? = null)
@Serializable class Rejection(val code: String? = null, val message: String, val count: Long)
@Serializable class CertificateExpiry(val issuerId: String, val legalName: String, val notAfter: String, val daysLeft: Long)
@Serializable class WebhookHealth(val attempts: Long, val failed: Long)

@Serializable
class ApiHealth(val requests: Long, val errors4xx: Long, val errors5xx: Long, val p50Ms: Long, val p95Ms: Long, val routes: List<RouteStats> = emptyList())
@Serializable class RouteStats(val method: String, val route: String, val requests: Long, val errors: Long, val p95Ms: Long)

@Serializable
class RequestLog(
    val id: Long, val requestId: String, val method: String, val route: String, val status: Int, val durationMs: Long,
    val errorCode: String? = null, val createdAt: String,
)

@Serializable class RequestPage(val items: List<RequestLog> = emptyList(), val nextBefore: Long? = null)
