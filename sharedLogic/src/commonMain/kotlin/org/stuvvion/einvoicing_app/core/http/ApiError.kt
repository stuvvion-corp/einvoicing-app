package org.stuvvion.einvoicing_app.core.http

import org.stuvvion.einvoicing_app.core.i18n.tr
import io.ktor.client.plugins.HttpRequestTimeoutException
import io.ktor.client.statement.HttpResponse
import io.ktor.client.statement.bodyAsText
import io.ktor.http.HttpHeaders
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** application/problem+json del backend. */
@Serializable
class Problem(
    val type: String? = null,
    val title: String? = null,
    val status: Int? = null,
    val detail: String? = null,
    val instance: String? = null,
    /** Errores de validación por campo (`errors` en el ProblemDetail del backend). */
    val errors: List<String>? = null,
)

sealed class ApiError {
    abstract val message: String

    data class Network(override val message: String) : ApiError()
    data object Timeout : ApiError() { override val message: String get() = tr("Tiempo de espera agotado", "Timed out") }
    data class Unauthorized(override val message: String) : ApiError()
    data class Forbidden(override val message: String) : ApiError()
    data class NotFound(override val message: String) : ApiError()
    /** 409: `expectedVersion` desactualizada u otro conflicto. */
    data class Conflict(override val message: String) : ApiError()
    data class RateLimited(val retryAfterSeconds: Int?, override val message: String) : ApiError()
    data class Validation(override val message: String) : ApiError()
    data class Server(val status: Int, override val message: String) : ApiError()
    data class Unknown(val status: Int?, override val message: String) : ApiError()
}

sealed class ApiResult<out T> {
    data class Success<T>(val value: T) : ApiResult<T>()
    data class Failure(val error: ApiError) : ApiResult<Nothing>()

    fun getOrNull(): T? = (this as? Success)?.value
}

val ApiJson: Json = Json {
    ignoreUnknownKeys = true
    isLenient = true
    explicitNulls = false
    coerceInputValues = true // enums desconocidos del backend caen al valor por defecto (UNKNOWN)
}

suspend fun HttpResponse.toApiError(): ApiError {
    val problem = runCatching { ApiJson.decodeFromString<Problem>(bodyAsText()) }.getOrNull()
    val code = status.value
    val base = problem?.detail ?: problem?.title ?: "HTTP $code"
    val msg = problem?.errors?.takeIf { it.isNotEmpty() }?.let { "$base: ${it.joinToString("; ")}" } ?: base
    return when {
        code == 401 -> ApiError.Unauthorized(msg)
        code == 403 -> ApiError.Forbidden(msg)
        code == 404 -> ApiError.NotFound(msg)
        code == 409 -> ApiError.Conflict(msg)
        code == 429 -> ApiError.RateLimited(headers[HttpHeaders.RetryAfter]?.toIntOrNull(), msg)
        code == 400 || code == 422 -> ApiError.Validation(msg)
        code in 500..599 -> ApiError.Server(code, msg)
        else -> ApiError.Unknown(code, msg)
    }
}

fun Throwable.toApiError(): ApiError = when (this) {
    is HttpRequestTimeoutException -> ApiError.Timeout
    else -> ApiError.Network(message ?: tr("Error de red", "Network error"))
}

/** Mensaje para la persona usuaria. Conflict y Validation conservan el detalle del backend (409 de versión, reglas de negocio). */
fun ApiError.userMessage(): String = when (this) {
    is ApiError.Network -> tr("Sin conexión con el servidor", "No connection to the server")
    ApiError.Timeout -> tr("El servidor tardó demasiado en responder", "The server took too long to respond")
    is ApiError.Unauthorized -> tr("Sesión no válida. Inicia sesión nuevamente", "Invalid session. Sign in again")
    is ApiError.Forbidden -> tr("No tienes permisos para esta operación", "You do not have permission for this operation")
    is ApiError.NotFound -> tr("Recurso no encontrado", "Resource not found")
    is ApiError.Conflict -> if (message.startsWith("HTTP ")) tr("El registro cambió. Recarga e inténtalo de nuevo", "The record changed. Reload and try again") else message
    is ApiError.RateLimited -> tr("Demasiadas solicitudes", "Too many requests") + (retryAfterSeconds?.let { ". Reintenta en $it s" } ?: "")
    is ApiError.Validation -> message
    is ApiError.Server -> tr("Error del servidor ($status)", "Server error ($status)")
    is ApiError.Unknown -> message
}
