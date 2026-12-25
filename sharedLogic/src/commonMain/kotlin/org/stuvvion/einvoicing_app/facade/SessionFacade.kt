package org.stuvvion.einvoicing_app.facade

import org.stuvvion.einvoicing_app.core.i18n.tr
import kotlin.js.JsExport
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.stuvvion.einvoicing_app.core.auth.AuthException
import org.stuvvion.einvoicing_app.core.auth.AuthTokens
import org.stuvvion.einvoicing_app.core.auth.SessionState
import org.stuvvion.einvoicing_app.di.AppContainer

/** status: UNKNOWN | SIGNING_IN | SIGNED_OUT | SIGNED_IN. organizationRole: OWNER / ADMIN / MEMBER (Management). */
@JsExport
class SessionSnapshot(
    val status: String,
    val userId: String?,
    val username: String?,
    val organizationId: String?,
    val organizationRole: String?,
    val message: String?,
)

/** Session API consumable from Swift and JS (callbacks instead of Flow/suspend). */
@JsExport
class SessionFacade internal constructor(internal val container: AppContainer) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    /** Notifies the current state and every change. Returns the function that cancels the subscription. */
    fun observe(listener: (SessionSnapshot) -> Unit): () -> Unit {
        val job = scope.launch { container.session.state.collect { listener(it.toSnapshot()) } }
        return { job.cancel() }
    }

    fun start() { scope.launch { container.session.start() } }

    fun signIn(email: String, password: String) { scope.launch { container.session.signIn(email, password) } }

    /** Web shared sign-in: tokens Management issued for this browser (see webApp/src/lib/sso.ts). */
    fun adoptTokens(accessToken: String, refreshToken: String, expiresInSeconds: Int) {
        scope.launch {
            container.session.adopt(AuthTokens(accessToken, refreshToken, container.now() + expiresInSeconds * 1000L))
        }
    }

    fun signOut() { scope.launch { container.signOut() } }

    /** `done` receives null on success or a user-facing message. */
    fun forgotPassword(email: String, done: (String?) -> Unit) = run(done) { container.auth.forgotPassword(email) }

    fun resetPassword(token: String, newPassword: String, done: (String?) -> Unit) =
        run(done) { container.auth.resetPassword(token, newPassword) }

    private fun run(done: (String?) -> Unit, block: suspend () -> Unit) {
        scope.launch {
            val error = try {
                block(); null
            } catch (e: CancellationException) {
                throw e
            } catch (e: AuthException) {
                publicMessage(e)
            } catch (e: Exception) {
                tr("Algo salió mal. Inténtalo de nuevo.", "Something went wrong. Try again.")
            }
            done(error)
        }
    }
}

private fun publicMessage(e: AuthException): String = when {
    e.status == 0 -> tr("No se puede conectar con el servidor. Revisa tu conexión.", "Cannot connect to the server. Check your connection.")
    e.isRateLimited -> tr("Demasiados intentos. Espera un momento e inténtalo de nuevo.", "Too many attempts. Wait a moment and try again.")
    e.status in 500..599 -> tr("El servicio no está disponible. Inténtalo más tarde.", "The service is unavailable. Try again later.")
    else -> e.message ?: tr("No se pudo completar la solicitud", "The request could not be completed")
}

private fun SessionState.toSnapshot(): SessionSnapshot = when (this) {
    SessionState.Unknown -> SessionSnapshot("UNKNOWN", null, null, null, null, null)
    SessionState.SigningIn -> SessionSnapshot("SIGNING_IN", null, null, null, null, null)
    is SessionState.SignedOut -> SessionSnapshot("SIGNED_OUT", null, null, null, null, message)
    is SessionState.SignedIn -> SessionSnapshot("SIGNED_IN", user.userId, user.username, user.organizationId, user.organizationRole, null)
}
