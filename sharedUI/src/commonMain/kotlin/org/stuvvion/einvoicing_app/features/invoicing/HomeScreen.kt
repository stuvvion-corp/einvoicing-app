package org.stuvvion.einvoicing_app.features.invoicing

import org.stuvvion.einvoicing_app.core.i18n.tr
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import org.stuvvion.einvoicing_app.core.auth.SessionUser
import org.stuvvion.einvoicing_app.di.AppContainer
import org.stuvvion.einvoicing_app.ui.GlassCard
import org.stuvvion.einvoicing_app.ui.GlassRow
import org.stuvvion.einvoicing_app.ui.InfoRow
import org.stuvvion.einvoicing_app.ui.Screen
import org.stuvvion.einvoicing_app.ui.SectionTitle
import org.stuvvion.einvoicing_app.ui.StateBox
import org.stuvvion.einvoicing_app.ui.StatusChip
import org.stuvvion.einvoicing_app.ui.dateTime
import org.stuvvion.einvoicing_app.ui.money
import org.stuvvion.einvoicing_app.ui.rememberLoader
import org.stuvvion.einvoicing_app.ui.statusLabel

/** Inicio: estado de contingencia del SRI (`/contingency/status`) y últimos comprobantes. */
@Composable
fun HomeScreen(container: AppContainer, user: SessionUser, onNewInvoice: () -> Unit, onOpen: (String) -> Unit) {
    val api = container.invoicing
    val contingency = rememberLoader(Unit) { api.contingency() }
    val recent = rememberLoader(Unit) { api.searchDocuments(DocumentFilter(limit = 5)) }

    Screen(tr("Inicio", "Home"), user.username) {
        Button(onClick = onNewInvoice) { Text(tr("Nueva factura", "New invoice")) }
        contingency.data?.let { c ->
            GlassCard(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    StatusChip(c.mode, if (c.mode == "CONTINGENCY") tr("SRI sin respuesta", "SRI not responding") else tr("SRI operativo", "SRI operational"))
                    InfoRow(tr("Pendientes de autorización", "Pending authorization"), c.pendingDocuments.toString())
                    c.pendingByState.forEach { (s, n) -> InfoRow("  ${statusLabel(s)}", n.toString()) }
                    c.sriUnavailableSince?.let { InfoRow(tr("Sin respuesta desde", "No response since"), dateTime(it)) }
                    if (c.mode == "CONTINGENCY") Text(c.note, style = MaterialTheme.typography.bodySmall)
                }
            }
        }
        SectionTitle(tr("Últimos comprobantes", "Latest documents"))
        StateBox(recent.loading, recent.error, empty = recent.data?.items?.isEmpty() == true, emptyText = tr("Aún no hay comprobantes", "No documents yet"), onRetry = { recent.reload() }) {
            GlassCard(Modifier.fillMaxWidth()) {
                recent.data?.items.orEmpty().forEach { d ->
                    GlassRow("${d.number} · ${d.buyerName}", "${money(d.total)} · ${dateTime(d.createdAt)}", trailing = { StatusChip(d.state) }, onClick = { onOpen(d.id) })
                }
            }
        }
    }
}
