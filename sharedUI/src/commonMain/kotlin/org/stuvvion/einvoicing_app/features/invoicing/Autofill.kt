package org.stuvvion.einvoicing_app.features.invoicing

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.stuvvion.einvoicing_app.core.http.ApiResult
import org.stuvvion.einvoicing_app.core.i18n.tr
import org.stuvvion.einvoicing_app.di.AppContainer
import org.stuvvion.einvoicing_app.platform.rememberFilePicker
import org.stuvvion.einvoicing_app.platform.rememberFileSaver

/** Cédula (05) o RUC (04) según los dígitos escritos; los demás tipos no cambian. */
fun idTypeFor(identification: String, current: String): String = when {
    current != "04" && current != "05" -> current
    !identification.all { it.isDigit() } -> current
    identification.length == 13 -> "04"
    identification.length == 10 -> "05"
    else -> current
}

private val LOOKABLE = Regex("""\d{10}(001)?""")

class FoundBuyer(val legalName: String, val tradeName: String?, val address: String?, val email: String? = null)

/**
 * Al completar una cédula o RUC entrega los datos a [onFound]: primero de Contactos (si [savedFirst]) y si no, del SRI.
 * [skip] es el número que ya trae sus datos (editar o elegir un contacto).
 */
@Composable
fun TaxpayerAutofill(container: AppContainer, identification: String, skip: String? = null, savedFirst: Boolean = false, onChange: () -> Unit = {}, onFound: (FoundBuyer) -> Unit) {
    var message by remember { mutableStateOf<String?>(null) }
    val found by rememberUpdatedState(onFound)
    val changed by rememberUpdatedState(onChange)
    LaunchedEffect(identification) {
        message = null
        if (identification == skip) return@LaunchedEffect
        changed()
        if (!LOOKABLE.matches(identification)) return@LaunchedEffect
        delay(400)
        val api = container.invoicing
        if (savedFirst) {
            val saved = api.contacts(identification, 5, 0).getOrNull()?.items?.firstOrNull { it.identification == identification && it.active }
            if (saved != null) { found(FoundBuyer(saved.legalName, saved.tradeName, saved.address, saved.email)); return@LaunchedEffect }
        }
        message = tr("Consultando el registro del SRI…", "Checking the SRI registry…")
        when (val r = api.taxpayer(identification)) {
            is ApiResult.Success -> { found(FoundBuyer(r.value.legalName, r.value.tradeName, r.value.address)); message = r.value.status }
            is ApiResult.Failure -> message = r.error.message
        }
    }
    message?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
}

/** Plantilla e importación desde Excel para "catalog" o "contacts". */
@Composable
fun ImportButtons(container: AppContainer, resource: String, onImported: () -> Unit) {
    val scope = rememberCoroutineScope()
    val save = rememberFileSaver()
    var message by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    val pick = rememberFilePicker(listOf("xlsx", "csv")) { file ->
        busy = true; message = tr("Importando…", "Importing…")
        scope.launch {
            val company = if (resource == "catalog") container.organizationName() else null
            message = when (val r = container.invoicing.importFile(resource, file.bytes, company)) {
                is ApiResult.Success -> {
                    onImported()
                    val v = r.value
                    tr("${v.created} creados · ${v.updated} actualizados · ${v.errors.size} con error", "${v.created} created · ${v.updated} updated · ${v.errors.size} with errors") +
                        v.errors.take(5).joinToString("") { "\n$it" }
                }
                is ApiResult.Failure -> r.error.message
            }
            busy = false
        }
    }
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        OutlinedButton(enabled = !busy, onClick = pick) { Text(tr("Importar Excel", "Import Excel")) }
        OutlinedButton(onClick = {
            scope.launch {
                when (val r = container.invoicing.importTemplate(resource)) {
                    is ApiResult.Success -> save(if (resource == "catalog") "catalogo.xlsx" else "contactos.xlsx", r.value)
                    is ApiResult.Failure -> message = r.error.message
                }
            }
        }) { Text(tr("Descargar plantilla", "Download template")) }
    }
    message?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
}
