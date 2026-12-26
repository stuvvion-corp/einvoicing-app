package org.stuvvion.einvoicing_app.navigation

import androidx.compose.runtime.produceState
import org.stuvvion.einvoicing_app.core.i18n.tr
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
import org.stuvvion.einvoicing_app.features.invoicing.PurchasesScreen
import org.stuvvion.einvoicing_app.features.invoicing.WithholdingScreen
import org.stuvvion.einvoicing_app.features.settings.SettingsScreen
import org.stuvvion.einvoicing_app.ui.AppIcons

enum class Route(private val es: String, private val en: String, val icon: ImageVector) {
    Home("Inicio", "Home", AppIcons.Home), NewInvoice("Facturar", "Invoice", AppIcons.NewInvoice), Documents("Comprobantes", "Documents", AppIcons.Documents),
    Purchases("Compras recibidas", "Received", AppIcons.Purchases),
    Contacts("Contactos", "Contacts", AppIcons.Contacts), Catalog("Catálogo", "Catalog", AppIcons.Catalog), Issuers("Emisores", "Issuers", AppIcons.Issuers),
    Settings("Ajustes", "Settings", AppIcons.Settings);

    val title: String get() = tr(es, en)
}

private val PRIMARY = setOf(Route.Home.name, Route.NewInvoice.name, Route.Documents.name)

/**
 * Todo miembro de la organización emite y consulta; las acciones administrativas (emisores, anulación) 
 * se muestran solo a OWNER, y el backend las vuelve a autorizar.
 */
@Composable
fun AppNavigation(user: SessionUser, container: AppContainer, appearance: String, onAppearance: (String) -> Unit, language: String, onLanguage: (String) -> Unit, onSignOut: () -> Unit) {
    val isOwner = user.organizationRole == "OWNER"
    var route by remember { mutableStateOf<Route?>(Route.Home) } // null = pantalla tr("Más", "More")
    var document by remember { mutableStateOf<String?>(null) }
    val open = { id: String -> document = id }
    // Formularios que se abren sobre la sección actual: nota de una factura (con su clave de acceso) o retención nueva.
    var note by remember { mutableStateOf<Pair<NoteKind, String>?>(null) }
    var withholding by remember { mutableStateOf(false) }
    val doc = document
    val closeForms = { note = null; withholding = false }
    val emitted = { id: String -> closeForms(); route = Route.Documents; document = id }

    val team by produceState<String?>(null, user.username) { value = container.organizationName() }
    AdaptiveShell(
        items = Route.entries.map { NavItem(it.name, it.title, it.icon) },
        primary = PRIMARY, current = route?.name, onSelect = { closeForms(); document = null; route = it?.let(Route::valueOf) },
        onBack = if (note != null || withholding) closeForms else if (doc != null) ({ document = null }) else null, username = user.username, team = team ?: "STUVVION", onSignOut = onSignOut,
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
            Route.Purchases -> PurchasesScreen(container)
            Route.Contacts -> ContactsScreen(container)
            Route.Catalog -> CatalogScreen(container)
            Route.Issuers -> IssuersScreen(container, isOwner)
            Route.Settings -> SettingsScreen(user, appearance, onAppearance, language, onLanguage, onSignOut)
        }
    }
}
