package org.stuvvion.einvoicing_app.di

import org.stuvvion.einvoicing_app.core.http.ApiResult
import org.stuvvion.einvoicing_app.core.http.callApi
import io.ktor.client.request.get
import kotlinx.serialization.Serializable
import io.ktor.client.HttpClient
import org.stuvvion.einvoicing_app.core.auth.AuthApi
import org.stuvvion.einvoicing_app.core.auth.SessionManager
import org.stuvvion.einvoicing_app.core.auth.TokenStore
import org.stuvvion.einvoicing_app.core.config.EnvironmentConfig
import org.stuvvion.einvoicing_app.core.http.createApiHttpClient
import org.stuvvion.einvoicing_app.core.http.createAuthHttpClient
import org.stuvvion.einvoicing_app.core.storage.SecureStorage
import org.stuvvion.einvoicing_app.core.time.nowMillis
import org.stuvvion.einvoicing_app.facade.SessionFacade
import org.stuvvion.einvoicing_app.features.invoicing.InvoicingApi
import org.stuvvion.einvoicing_app.features.sri.SriCredentials

/**
 * Manual composition (no DI framework): exportable to Swift/JS with no extra dependencies.
 * Each platform provides only a [SecureStorage].
 */
class AppContainer(
    val config: EnvironmentConfig,
    private val secureStorage: SecureStorage,
) {
    internal val now: () -> Long = ::nowMillis

    private val authHttp: HttpClient = createAuthHttpClient(config)

    val auth = AuthApi(config, authHttp)

    val session: SessionManager = SessionManager(auth = auth, tokenStore = TokenStore(secureStorage))

    /** Authenticated HTTP client for the e-invoicing API. */
    val apiClient: HttpClient by lazy { createApiHttpClient(config, session) }

    /** Facturación electrónica. */
    val invoicing: InvoicingApi by lazy { InvoicingApi(apiClient) }

    /** Idioma elegido en Ajustes: "auto" (el del equipo), "es" o "en". */
    var language: String
        get() = secureStorage.get("ui.language") ?: "auto"
        set(value) = secureStorage.put("ui.language", value)

    /** Claves de SRI en línea guardadas en este dispositivo. */
    val sriCredentials = SriCredentials(secureStorage)

    /** Full sign-out: revokes the Management session and deletes local credentials. */
    suspend fun signOut() {
        session.signOut()
    }

    /** Nombre de la organización para el selector de equipos; null si Management no responde. */
    suspend fun organizationName(): String? =
        (apiClient.callApi<TeamProfile> { get("${config.authBaseUrl}/api/v1/tenant/me") } as? ApiResult.Success)?.value?.organizationName

    /** Facade without advanced Kotlin types for SwiftUI and React. */
    val facade: SessionFacade by lazy { SessionFacade(this) }
}

@Serializable
private class TeamProfile(val organizationName: String? = null)
