package org.stuvvion.einvoicing_app

import androidx.compose.ui.text.intl.Locale
import org.stuvvion.einvoicing_app.core.i18n.I18n
import org.stuvvion.einvoicing_app.core.i18n.tr
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.safeContentPadding
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import kotlinx.coroutines.launch
import org.stuvvion.einvoicing_app.auth.AuthFlow
import org.stuvvion.einvoicing_app.core.auth.SessionState
import org.stuvvion.einvoicing_app.di.AppContainer
import org.stuvvion.einvoicing_app.navigation.AppNavigation
import org.stuvvion.einvoicing_app.ui.AmbientBackground
import org.stuvvion.einvoicing_app.ui.GlassTheme

/** UI Compose (Android, iOS, macOS y Windows) de Facturación electrónica. Sesión y contratos viven en sharedLogic; la identidad la emite Management. */
@Composable
fun App(container: AppContainer) {
    var language by remember { mutableStateOf(container.language) }
    I18n.spanish = when (language) { "es" -> true; "en" -> false; else -> Locale.current.language == "es" }
    val session = container.session
    val scope = rememberCoroutineScope()
    val state by session.state.collectAsState()
    var appearance by remember { mutableStateOf("system") }

    LaunchedEffect(Unit) { session.start() }

    // Cambiar de idioma redibuja todo (la navegación vuelve a Inicio).
    key(language) { GlassTheme(appearance) {
        AmbientBackground {
            Surface(Modifier.fillMaxSize().safeContentPadding(), color = Color.Transparent, contentColor = MaterialTheme.colorScheme.onSurface) {
                when (val s = state) {
                    SessionState.Unknown, SessionState.SigningIn -> Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
                        CircularProgressIndicator()
                    }
                    is SessionState.SignedOut -> AuthFlow(container, s.message, tr("STUVVION Facturación", "STUVVION Invoicing"))
                    is SessionState.SignedIn -> AppNavigation(s.user, container, appearance, { appearance = it }, language, { container.language = it; language = it }) { scope.launch { container.signOut() } }
                }
            }
        }
    } }
}
