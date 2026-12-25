package org.stuvvion.einvoicing_app.auth

import org.stuvvion.einvoicing_app.core.i18n.tr
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.stuvvion.einvoicing_app.core.auth.AuthException
import org.stuvvion.einvoicing_app.di.AppContainer
import org.stuvvion.einvoicing_app.ui.GlassCard

private enum class Mode { LOGIN, FORGOT, RESET }

/**
 * Inicio de sesión contra Management (realm de clientes): este producto no autentica. Las contraseñas nunca se registran ni se guardan.
 * El registro de organizaciones, planes y usuarios se gestiona en Management.
 */
@Composable
fun AuthFlow(container: AppContainer, initialMessage: String?, productName: String) {
    val scope = rememberCoroutineScope()
    var mode by remember { mutableStateOf(Mode.LOGIN) }
    var info by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf(initialMessage) }
    var busy by remember { mutableStateOf(false) }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var token by remember { mutableStateOf("") }

    fun signIn() {
        if (email.isBlank() || password.isEmpty()) return
        error = null
        scope.launch { container.session.signIn(email, password); password = "" }
    }

    fun go(next: Mode) { mode = next; error = null; info = null; password = ""; token = "" }

    /** Management responde de forma genérica: solo se muestran errores de transporte o validación. */
    fun call(onOk: () -> Unit, block: suspend () -> Unit) {
        if (busy) return
        busy = true; error = null; info = null
        scope.launch {
            try { block(); onOk() }
            catch (e: CancellationException) { throw e }
            catch (e: AuthException) {
                error = when {
                    e.status == 0 -> tr("No se puede conectar con el servidor. Revisa tu conexión.", "Cannot connect to the server. Check your connection.")
                    e.isRateLimited -> tr("Demasiados intentos. Espera un momento e inténtalo de nuevo.", "Too many attempts. Wait a moment and try again.")
                    else -> e.message
                }
            }
            catch (e: Exception) { error = tr("Algo salió mal. Inténtalo de nuevo.", "Something went wrong. Try again.") }
            busy = false
        }
    }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(8.dp), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
        GlassCard(Modifier.widthIn(max = 420.dp).fillMaxWidth()) {
            Column(Modifier.padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("STUVVION", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)
                Text(
                    when (mode) { Mode.LOGIN -> productName; Mode.FORGOT -> tr("Recuperar contraseña", "Recover password"); Mode.RESET -> tr("Nueva contraseña", "New password") },
                    style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.SemiBold,
                )
                if (mode == Mode.LOGIN) {
                    Text(tr("Usa tu cuenta STUVVION", "Use your STUVVION account"), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                info?.let { Text(it, color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.bodyMedium) }
                error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium) }

                when (mode) {
                    Mode.LOGIN -> {
                        Field(tr("Correo", "Email"), email, { email = it }, KeyboardType.Email)
                        Field(tr("Contraseña", "Password"), password, { password = it }, KeyboardType.Password, secret = true, onSubmit = ::signIn)
                        Spacer(Modifier.height(4.dp))
                        Button(
                            onClick = ::signIn,
                            enabled = email.isNotBlank() && password.isNotEmpty(),
                            modifier = Modifier.fillMaxWidth().height(52.dp), shape = CircleShape,
                        ) { Text(tr("Iniciar sesión", "Sign in")) }
                        TextButton(onClick = { go(Mode.FORGOT) }) { Text(tr("¿Olvidaste tu contraseña?", "Forgot your password?")) }
                    }
                    Mode.FORGOT -> {
                        Text(tr("Te enviaremos un enlace si el correo está registrado.", "We will send you a link if the email is registered."), style = MaterialTheme.typography.bodyMedium)
                        Field(tr("Correo", "Email"), email, { email = it }, KeyboardType.Email)
                        Button(
                            onClick = { call({ info = tr("Revisa tu correo.", "Check your email."); mode = Mode.RESET }) { container.auth.forgotPassword(email) } },
                            enabled = email.isNotBlank() && !busy, modifier = Modifier.fillMaxWidth().height(48.dp), shape = CircleShape,
                        ) { Text(tr("Enviar enlace", "Send link")) }
                        TextButton(onClick = { go(Mode.RESET) }) { Text(tr("Ya tengo un código", "I already have a code")) }
                        TextButton(onClick = { go(Mode.LOGIN) }) { Text(tr("Volver", "Back")) }
                    }
                    Mode.RESET -> {
                        Field(tr("Código del correo", "Code from the email"), token, { token = it }, KeyboardType.Text)
                        Field(tr("Nueva contraseña", "New password"), password, { password = it }, KeyboardType.Password, secret = true)
                        Text(tr("Mínimo 12 caracteres.", "At least 12 characters."), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Button(
                            onClick = { call({ go(Mode.LOGIN); info = tr("Contraseña actualizada. Inicia sesión.", "Password updated. Sign in.") }) { container.auth.resetPassword(token, password) } },
                            enabled = token.isNotBlank() && password.length >= 12 && !busy, modifier = Modifier.fillMaxWidth().height(48.dp), shape = CircleShape,
                        ) { Text(tr("Cambiar contraseña", "Change password")) }
                        TextButton(onClick = { go(Mode.LOGIN) }) { Text(tr("Volver", "Back")) }
                    }
                }
            }
        }
    }
}

@Composable
private fun Field(label: String, value: String, onChange: (String) -> Unit, type: KeyboardType, secret: Boolean = false, onSubmit: (() -> Unit)? = null) {
    OutlinedTextField(
        value = value, onValueChange = onChange, label = { Text(label) }, singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = type, imeAction = if (onSubmit != null) ImeAction.Go else ImeAction.Next),
        keyboardActions = KeyboardActions(onGo = { onSubmit?.invoke() }),
        visualTransformation = if (secret) PasswordVisualTransformation() else androidx.compose.ui.text.input.VisualTransformation.None,
        modifier = Modifier.fillMaxWidth(),
    )
}
