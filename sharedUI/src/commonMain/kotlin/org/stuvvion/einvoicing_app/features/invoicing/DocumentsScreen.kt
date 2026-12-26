package org.stuvvion.einvoicing_app.features.invoicing

import org.stuvvion.einvoicing_app.ui.wideDialog
import org.stuvvion.einvoicing_app.ui.WideDialogProperties
import org.stuvvion.einvoicing_app.core.i18n.tr
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.stuvvion.einvoicing_app.di.AppContainer
import org.stuvvion.einvoicing_app.platform.rememberDocumentViewer
import org.stuvvion.einvoicing_app.ui.ConfirmDialog
import org.stuvvion.einvoicing_app.ui.FormDialog
import org.stuvvion.einvoicing_app.ui.GlassCard
import org.stuvvion.einvoicing_app.ui.GlassRow
import org.stuvvion.einvoicing_app.ui.InfoRow
import org.stuvvion.einvoicing_app.ui.Screen
import org.stuvvion.einvoicing_app.ui.SectionTitle
import org.stuvvion.einvoicing_app.ui.StateBox
import org.stuvvion.einvoicing_app.ui.StatusChip
import org.stuvvion.einvoicing_app.ui.dateTime
import org.stuvvion.einvoicing_app.ui.errorOrNull
import org.stuvvion.einvoicing_app.ui.money
import org.stuvvion.einvoicing_app.ui.rememberLoader
import org.stuvvion.einvoicing_app.ui.statusLabel

private val STATE_FILTERS = listOf("AUTHORIZED", "PROCESSING", "SUBMISSION_UNCERTAIN", "RETURNED", "NOT_AUTHORIZED", "FAILED")

/** Comprobantes emitidos: búsqueda (`/documents/search`), filtros por estado y paginación. */
@Composable
fun DocumentsScreen(container: AppContainer, onOpen: (String) -> Unit, onNewWithholding: () -> Unit) {
    val api = container.invoicing
    var q by remember { mutableStateOf("") }
    var state by remember { mutableStateOf<String?>(null) }
    var filter by remember { mutableStateOf(DocumentFilter()) }
    val page = rememberLoader(filter) { api.searchDocuments(filter) }

    Screen(tr("Comprobantes", "Documents"), page.data?.let { tr("${it.total} en total", "${it.total} in total") }, actions = {
        OutlinedTextField(q, { q = it }, label = { Text(tr("Número, clave de acceso, RUC o cliente", "Number, access key, RUC or customer")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            STATE_FILTERS.forEach { s -> FilterChip(selected = state == s, onClick = { state = if (state == s) null else s }, label = { Text(statusLabel(s)) }) }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = { filter = DocumentFilter(state = state, q = q.trim().ifBlank { null }) }) { Text(tr("Buscar", "Search")) }
            OutlinedButton(onClick = onNewWithholding) { Text(tr("Nueva retención", "New withholding")) }
        }
    }) {
        val data = page.data
        StateBox(page.loading, page.error, empty = data?.items?.isEmpty() == true, onRetry = { page.reload() }) {
            GlassCard(Modifier.fillMaxWidth()) {
                data?.items.orEmpty().forEach { d ->
                    GlassRow(
                        "${DocumentTypes.LABELS[d.documentType] ?: d.documentType} ${d.number}",
                        "${d.buyerName} · ${money(d.total)} · ${dateTime(d.createdAt)}",
                        trailing = { StatusChip(d.state) },
                        onClick = { onOpen(d.id) },
                    )
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (filter.offset > 0) TextButton(onClick = { filter = filter.copy(offset = maxOf(0, filter.offset - filter.limit)) }) { Text(tr("Anterior", "Previous")) }
                if (data != null && filter.offset + filter.limit < data.total) TextButton(onClick = { filter = filter.copy(offset = filter.offset + filter.limit) }) { Text(tr("Siguiente", "Next")) }
            }
        }
    }
}

/**
 * Detalle de un comprobante: estado técnico y tributario, reintento (estados no finales), XML autorizado y anulación.
 * Mientras el estado no es final se consulta de nuevo cada 5 s (el envío al SRI es asíncrono).
 */
@Composable
fun DocumentDetailScreen(container: AppContainer, id: String, isOwner: Boolean, onNote: (NoteKind, String) -> Unit) {
    val api = container.invoicing
    val doc = rememberLoader(id) { api.document(id) }
    val scope = rememberCoroutineScope()
    var message by remember { mutableStateOf<String?>(null) }
    var xml by remember { mutableStateOf<String?>(null) }
    val view = rememberDocumentViewer()

    LaunchedEffect(doc.data?.state) {
        val d = doc.data ?: return@LaunchedEffect
        if (!d.isFinal) { delay(5_000); doc.reload() }
    }

    Screen(tr("Comprobante", "Document"), doc.data?.accessKey) {
        StateBox(doc.loading && doc.data == null, doc.error, onRetry = { doc.reload() }) {
            val d = doc.data ?: return@StateBox
            GlassCard(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { StatusChip(d.state); StatusChip(d.taxStatus, "SRI: ${statusLabel(d.taxStatus)}") }
                    InfoRow(tr("Tipo", "Type"), DocumentTypes.LABELS[d.documentType] ?: d.documentType)
                    InfoRow(tr("Secuencial", "Sequence number"), d.sequential.toString().padStart(9, '0'))
                    InfoRow(tr("Ambiente", "Environment"), if (d.environment == 2) tr("Producción", "Production") else tr("Pruebas", "Test"))
                    InfoRow("Total", money(d.total))
                    InfoRow(tr("Creado", "Created"), dateTime(d.createdAt))
                    InfoRow(tr("Autorización", "Authorization"), d.authorizationNumber ?: "—")
                    InfoRow(tr("Autorizado", "Authorized"), dateTime(d.authorizedAt))
                    d.lastError?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (!d.isFinal) OutlinedButton(onClick = {
                    scope.launch { message = api.retry(id).errorOrNull() ?: tr("Reintento encolado", "Retry queued"); doc.reload() }
                }) { Text(tr("Reintentar envío", "Retry submission")) }
                OutlinedButton(onClick = {
                    scope.launch { val r = api.rideHtml(id); message = r.errorOrNull(); r.getOrNull()?.let { view("RIDE-${d.accessKey}.html", it) } }
                }) { Text(tr("Ver RIDE", "View RIDE")) }
                if (d.state == "AUTHORIZED") OutlinedButton(onClick = {
                    scope.launch { val r = api.xml(id); xml = r.getOrNull(); message = r.errorOrNull() }
                }) { Text(tr("Ver XML", "View XML")) }
            }
            // Las notas modifican una factura ya autorizada.
            if (d.state == "AUTHORIZED" && d.documentType == DocumentTypes.INVOICE) Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(onClick = { onNote(NoteKind.CREDIT, d.accessKey) }) { Text(tr("Nota de crédito", "Credit note")) }
                OutlinedButton(onClick = { onNote(NoteKind.DEBIT, d.accessKey) }) { Text(tr("Nota de débito", "Debit note")) }
            }
            message?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
            if (d.state == "AUTHORIZED") VoidSection(container, id, isOwner)
        }
    }

    xml?.let { content ->
        AlertDialog(modifier = Modifier.wideDialog(), properties = WideDialogProperties, 
            onDismissRequest = { xml = null },
            confirmButton = { TextButton(onClick = { xml = null }) { Text(tr("Cerrar", "Close")) } },
            dismissButton = { TextButton(onClick = { xml = null; view("${doc.data?.accessKey ?: id}.xml", content) }) { Text(tr("Abrir archivo", "Open file")) } },
            title = { Text(tr("XML autorizado", "Authorized XML")) },
            text = {
                SelectionContainer {
                    Text(content, Modifier.heightIn(max = 420.dp).verticalScroll(rememberScrollState()), fontFamily = FontFamily.Monospace, fontSize = 11.sp)
                }
            },
        )
    }
}

/** Anulación: el SRI no ofrece servicio web; se evalúa elegibilidad y se registra el seguimiento (solo OWNER actúa). */
@Composable
private fun VoidSection(container: AppContainer, id: String, isOwner: Boolean) {
    val api = container.invoicing
    val eligibility = rememberLoader(id) { api.voidEligibility(id) }
    val requests = rememberLoader(id) { api.voidRequests(id) }
    var requesting by remember { mutableStateOf(false) }
    var filing by remember { mutableStateOf<VoidRequest?>(null) }
    var deciding by remember { mutableStateOf<Pair<VoidRequest, Boolean>?>(null) }
    var cancelling by remember { mutableStateOf<VoidRequest?>(null) }
    val reloadAll = { eligibility.reload(); requests.reload() }

    SectionTitle(tr("Anulación", "Voiding"))
    GlassCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            eligibility.data?.let { e ->
                Text(e.reason, style = MaterialTheme.typography.bodyMedium)
                e.deadline?.let { InfoRow(tr("Plazo", "Deadline"), dateTime(it)) }
                e.alternative?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                if (e.eligible && isOwner) Button(onClick = { requesting = true }) { Text(tr("Solicitar anulación", "Request voiding")) }
            }
            eligibility.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            requests.data.orEmpty().forEach { r ->
                GlassRow(r.reason, tr("${r.nextStep} · plazo ${dateTime(r.deadline)}", "${r.nextStep} · deadline ${dateTime(r.deadline)}"), trailing = { StatusChip(r.status) })
                if (isOwner) Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    when (r.status) {
                        "REQUESTED" -> {
                            TextButton(onClick = { filing = r }) { Text(tr("Presentada en SRI", "Filed with SRI")) }
                            TextButton(onClick = { cancelling = r }) { Text(tr("Cancelar", "Cancel")) }
                        }
                        "FILED_IN_SRI" -> {
                            TextButton(onClick = { deciding = r to true }) { Text(tr("Receptor aceptó", "Recipient accepted")) }
                            TextButton(onClick = { deciding = r to false }) { Text(tr("Receptor rechazó", "Recipient rejected")) }
                        }
                    }
                }
            }
        }
    }

    if (requesting) {
        var reason by remember { mutableStateOf("") }
        FormDialog(tr("Solicitar anulación", "Request voiding"), tr("Solicitar", "Request"), canSubmit = reason.trim().length >= 5, onDismiss = { requesting = false }, submit = {
            api.requestVoid(id, reason.trim()).errorOrNull().also { if (it == null) reloadAll() }
        }) {
            OutlinedTextField(reason, { reason = it }, label = { Text(tr("Motivo", "Reason")) }, modifier = Modifier.fillMaxWidth())
        }
    }
    filing?.let { r ->
        var ref by remember { mutableStateOf("") }
        FormDialog(tr("Registrar presentación en el SRI", "Record SRI filing"), tr("Guardar", "Save"), canSubmit = true, onDismiss = { filing = null }, submit = {
            api.markVoidFiled(r.id, ref.trim().ifBlank { null }).errorOrNull().also { if (it == null) reloadAll() }
        }) {
            OutlinedTextField(ref, { ref = it }, label = { Text(tr("Referencia del SRI (opcional)", "SRI reference (optional)")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
        }
    }
    deciding?.let { (r, confirmed) ->
        ConfirmDialog(
            if (confirmed) tr("Confirmar anulación", "Confirm voiding") else tr("Registrar rechazo", "Record rejection"),
            if (confirmed) tr("El receptor aceptó la anulación en el portal del SRI.", "The recipient accepted the voiding in the SRI portal.") else tr("El receptor rechazó la anulación en el portal del SRI.", "The recipient rejected the voiding in the SRI portal."),
            tr("Registrar", "Record"), onDismiss = { deciding = null },
        ) { api.voidReceiverDecision(r.id, confirmed).errorOrNull().also { if (it == null) reloadAll() } }
    }
    cancelling?.let { r ->
        ConfirmDialog(tr("Cancelar solicitud", "Cancel request"), tr("La solicitud de anulación quedará cancelada.", "The voiding request will be cancelled."), tr("Cancelar solicitud", "Cancel request"), onDismiss = { cancelling = null }) {
            api.cancelVoid(r.id).errorOrNull().also { if (it == null) reloadAll() }
        }
    }
}
