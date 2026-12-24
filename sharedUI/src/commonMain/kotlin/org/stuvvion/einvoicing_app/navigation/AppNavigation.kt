package org.stuvvion.einvoicing_app.navigation

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.vector.ImageVector
import org.stuvvion.einvoicing_app.core.auth.SessionUser
import org.stuvvion.einvoicing_app.di.AppContainer
import org.stuvvion.einvoicing_app.features.invoicing.CatalogScreen
import org.stuvvion.einvoicing_app.features.invoicing.ContactsScreen
import org.stuvvion.einvoicing_app.features.invoicing.DocumentDetailScreen
import org.stuvvion.einvoicing_app.features.invoicing.DocumentsScreen
import org.stuvvion.einvoicing_app.features.invoicing.HomeScreen
import org.stuvvion.einvoicing_app.features.invoicing.IssuersScreen
import org.stuvvion.einvoicing_app.features.invoicing.NewInvoiceScreen
import org.stuvvion.einvoicing_app.features.invoicing.NoteKind
import org.stuvvion.einvoicing_app.features.invoicing.NoteScreen
import org.stuvvion.einvoicing_app.features.invoicing.WithholdingScreen
import org.stuvvion.einvoicing_app.features.observability.ObservabilityScreen
import org.stuvvion.einvoicing_app.features.settings.SettingsScreen
import org.stuvvion.einvoicing_app.ui.AppIcons

enum class Route(val title: String, val icon: ImageVector) {
    Home("Inicio", AppIcons.Home), NewInvoice("Facturar", AppIcons.NewInvoice), Documents("Comprobantes", AppIcons.Documents),
    Contacts("Contactos", AppIcons.Contacts), Catalog("Catálogo", AppIcons.Catalog), Issuers("Emisores", AppIcons.Issuers),
    Observability("Observabilidad", AppIcons.Observability), Settings("Ajustes", AppIcons.Settings),
}

private val PRIMARY = setOf(Route.Home.name, Route.NewInvoice.name, Route.Documents.name)

/**
 * Todo miembro de la organización emite y consulta; las acciones administrativas (emisores, anulación) y la observabilidad
 * se muestran solo a OWNER, y el backend las vuelve a autorizar.
 */
@Composable
fun AppNavigation(user: SessionUser, container: AppContainer, appearance: String, onAppearance: (String) -> Unit, onSignOut: () -> Unit) {
    val isOwner = user.organizationRole == "OWNER"
    var route by remember { mutableStateOf<Route?>(Route.Home) } // null = pantalla "Más"
    var document by remember { mutableStateOf<String?>(null) }
    val open = { id: String -> document = id }
    // Formularios que se abren sobre la sección actual: nota de una factura (con su clave de acceso) o retención nueva.
    var note by remember { mutableStateOf<Pair<NoteKind, String>?>(null) }
    var withholding by remember { mutableStateOf(false) }
    val doc = document
    val closeForms = { note = null; withholding = false }
    val emitted = { id: String -> closeForms(); route = Route.Documents; document = id }

    AdaptiveShell(
        items = Route.entries.filter { it != Route.Observability || isOwner }.map { NavItem(it.name, it.title, it.icon) },
        primary = PRIMARY, current = route?.name, onSelect = { closeForms(); document = null; route = it?.let(Route::valueOf) },
        onBack = if (note != null || withholding) closeForms else if (doc != null) ({ document = null }) else null, username = user.username, onSignOut = onSignOut,
    ) {
        val pending = note
        if (pending != null) NoteScreen(container, pending.first, pending.second, emitted)
        else if (withholding) WithholdingScreen(container, emitted)
        else if (doc != null) DocumentDetailScreen(container, doc, isOwner) { kind, accessKey -> note = kind to accessKey }
        else when (route) {
            null -> Unit
            Route.Home -> HomeScreen(container, user, onNewInvoice = { route = Route.NewInvoice }, onOpen = open)
            Route.NewInvoice -> NewInvoiceScreen(container, onEmitted = { id -> route = Route.Documents; document = id })
            Route.Documents -> DocumentsScreen(container, onOpen = open, onNewWithholding = { withholding = true })
            Route.Contacts -> ContactsScreen(container)
            Route.Catalog -> CatalogScreen(container)
            Route.Issuers -> IssuersScreen(container, isOwner)
            Route.Observability -> ObservabilityScreen(container)
            Route.Settings -> SettingsScreen(user, appearance, onAppearance, onSignOut)
        }
    }
}
