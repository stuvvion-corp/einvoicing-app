package org.stuvvion.einvoicing_app.features.observability

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import org.stuvvion.einvoicing_app.di.AppContainer
import org.stuvvion.einvoicing_app.ui.CardColumns
import org.stuvvion.einvoicing_app.ui.GlassCard
import org.stuvvion.einvoicing_app.ui.GlassPill
import org.stuvvion.einvoicing_app.ui.GlassRow
import org.stuvvion.einvoicing_app.ui.InfoRow
import org.stuvvion.einvoicing_app.ui.Screen
import org.stuvvion.einvoicing_app.ui.SectionTitle
import org.stuvvion.einvoicing_app.ui.StateBox
import org.stuvvion.einvoicing_app.ui.dateTime
import org.stuvvion.einvoicing_app.ui.day
import org.stuvvion.einvoicing_app.ui.rememberLoader

private enum class Period(val key: String, val label: String) { Day("24h", "24 horas"), Week("7d", "7 días"), Month("30d", "30 días") }
private enum class Section(val label: String) { Overview("Resumen"), Requests("Peticiones") }
private enum class Filter(val label: String, val status: String?) {
    All("Todas", null), Client("Error de la petición", "4xx"), Server("Error del servidor", "5xx")
}
private const val CERTIFICATE_WARNING_DAYS = 30

@Composable
fun ObservabilityScreen(container: AppContainer) {
    val api = container.observability
    var period by remember { mutableStateOf(Period.Week) }
    var section by remember { mutableStateOf(Section.Overview) }
    Screen("Observabilidad", "Tus comprobantes, tu integración y tus webhooks") {
        Choice(Section.entries, section, { it.label }) { section = it }
        Choice(Period.entries, period, { it.label }) { period = it }
        when (section) {
            Section.Overview -> Overview(api, period.key)
            Section.Requests -> Requests(api, period.key)
        }
    }
}

@Composable
private fun Overview(api: ObservabilityApi, period: String) {
    val overview = rememberLoader(period) { api.overview(period) }
    StateBox(overview.loading, overview.error, onRetry = { overview.reload() }) {
        val d = overview.data ?: return@StateBox
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            d.certificates.filter { it.daysLeft <= CERTIFICATE_WARNING_DAYS }.forEach { c ->
                Text(
                    if (c.daysLeft < 0) "La firma de ${c.legalName} venció el ${day(c.notAfter)}." else "La firma de ${c.legalName} vence en ${c.daysLeft} días.",
                    color = MaterialTheme.colorScheme.error,
                )
            }
            SectionTitle("Comprobantes")
            CardColumns {
                Facts(
                    "Emitidos" to "${d.documents.total}", "Periodo anterior" to "${d.previous.total}",
                    "Autorizados por el SRI" to "${d.documents.authorized}${d.documents.authorizationRate?.let { " ($it %)" }.orEmpty()}",
                    "Tiempo hasta la autorización" to duration(d.authorizationTime.p50Seconds),
                )
                Facts("Rechazados" to "${d.documents.rejected}", "No enviados" to "${d.documents.failed}", "En curso" to "${d.documents.inProgress}")
            }
            if (d.rejections.isNotEmpty()) {
                SectionTitle("Motivos de rechazo")
                GlassCard(Modifier.fillMaxWidth()) { d.rejections.forEach { r -> GlassRow(r.message, r.code?.let { "Código $it del SRI" }, trailing = { Text("${r.count}") }) } }
            }
            SectionTitle("API y webhooks")
            CardColumns {
                Facts(
                    "Peticiones" to "${d.api.requests}", "Error de la petición" to "${d.api.errors4xx}", "Error del servidor" to "${d.api.errors5xx}",
                    "El 95 % responde en" to "${d.api.p95Ms} ms",
                )
                Facts("Entregas de webhooks" to "${d.webhooks.attempts}", "Entregas fallidas" to "${d.webhooks.failed}")
            }
            if (d.api.routes.isNotEmpty()) {
                SectionTitle("Rutas más usadas")
                GlassCard(Modifier.fillMaxWidth()) {
                    d.api.routes.forEach { r -> GlassRow("${r.method} ${r.route}", "95 % en ${r.p95Ms} ms. ${errors(r.errors)}", trailing = { Text("${r.requests}") }) }
                }
            }
        }
    }
}

/** Paginada hacia atrás por id. Cambiar de periodo o de filtro empieza de nuevo. */
@Composable
private fun Requests(api: ObservabilityApi, period: String) {
    var filter by remember { mutableStateOf(Filter.All) }
    var before by remember(period, filter) { mutableStateOf<Long?>(null) }
    var items by remember(period, filter) { mutableStateOf(emptyList<RequestLog>()) }
    val page = rememberLoader(Triple(period, filter, before)) { api.requests(period, filter.status, before) }
    LaunchedEffect(page.data) { page.data?.let { items = items + it.items } }

    Choice(Filter.entries, filter, { it.label }) { filter = it }
    if (items.isNotEmpty()) GlassCard(Modifier.fillMaxWidth()) {
        items.forEach { r ->
            GlassRow(
                "${r.method} ${r.route}", "${dateTime(r.createdAt)} · ${r.durationMs} ms${r.errorCode?.let { " · $it" }.orEmpty()}\nID ${r.requestId}",
                trailing = { Text("${r.status}", color = if (r.status >= 400) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant) },
            )
        }
    }
    val next = page.data?.nextBefore
    val error = page.error
    when {
        page.loading -> CircularProgressIndicator()
        error != null -> StateBox(loading = false, error = error, onRetry = { page.reload() }) {}
        page.data?.items?.isEmpty() == true && items.isEmpty() -> Text("Sin peticiones con este filtro.", style = MaterialTheme.typography.bodyMedium)
        next != null -> OutlinedButton(onClick = { before = next }) { Text("Ver más") }
    }
}

@Composable
private fun <T> Choice(options: List<T>, selected: T, label: (T) -> String, onSelect: (T) -> Unit) {
    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        options.forEach { o ->
            GlassPill(selected = o == selected, onClick = { onSelect(o) }) { Text(label(o), Modifier.padding(horizontal = 12.dp, vertical = 8.dp), style = MaterialTheme.typography.labelLarge) }
        }
    }
}

@Composable
private fun Facts(vararg rows: Pair<String, String>) {
    GlassCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) { rows.forEach { (label, value) -> InfoRow(label, value) } }
    }
}

private fun errors(count: Long): String = if (count == 0L) "Sin errores" else "Con error: $count"

private fun duration(seconds: Long?): String = when {
    seconds == null -> "—"
    seconds < 60 -> "$seconds s"
    seconds < 3600 -> "${seconds / 60} min"
    else -> "${seconds / 3600} h ${seconds % 3600 / 60} min"
}
