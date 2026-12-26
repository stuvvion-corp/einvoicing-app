package org.stuvvion.einvoicing_app.features.settings

import org.stuvvion.einvoicing_app.core.i18n.tr
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import org.stuvvion.einvoicing_app.core.auth.SessionUser
import org.stuvvion.einvoicing_app.ui.GlassCard
import org.stuvvion.einvoicing_app.ui.InfoRow
import org.stuvvion.einvoicing_app.ui.Screen
import org.stuvvion.einvoicing_app.ui.SectionTitle

/** Ajustes: identidad (Management), apariencia y cierre de sesión. La cuenta se administra en Management. */
@Composable
fun SettingsScreen(user: SessionUser, appearance: String, onAppearance: (String) -> Unit, language: String, onLanguage: (String) -> Unit, onSignOut: () -> Unit) {
    Screen(tr("Ajustes", "Settings"), tr("Cuenta y preferencias", "Account and preferences")) {
        SectionTitle(tr("Cuenta", "Account"))
        GlassCard(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                InfoRow(tr("Usuario", "User"), user.username)
                InfoRow(tr("Rol en la organización", "Role in the organization"), when (user.organizationRole) { "OWNER" -> tr("Administrador", "Administrator"); "MEMBER" -> tr("Operador", "Operator"); else -> user.organizationRole ?: "—" })
            }
        }
        SectionTitle(tr("Apariencia", "Appearance"))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("system" to tr("Sistema", "System"), "light" to tr("Claro", "Light"), "dark" to tr("Oscuro", "Dark")).forEach { (v, label) ->
                if (appearance == v) Button(onClick = { onAppearance(v) }) { Text(label) } else OutlinedButton(onClick = { onAppearance(v) }) { Text(label) }
            }
        }
        SectionTitle(tr("Idioma", "Language"))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("auto" to tr("Del equipo", "Device"), "es" to "Español", "en" to "English").forEach { (v, label) ->
                if (language == v) Button(onClick = { onLanguage(v) }) { Text(label) } else OutlinedButton(onClick = { onLanguage(v) }) { Text(label) }
            }
        }
        SectionTitle(tr("Sesión", "Session"))
        OutlinedButton(onClick = onSignOut, modifier = Modifier.fillMaxWidth()) { Text(tr("Cerrar sesión", "Sign out"), color = MaterialTheme.colorScheme.error) }
    }
}
