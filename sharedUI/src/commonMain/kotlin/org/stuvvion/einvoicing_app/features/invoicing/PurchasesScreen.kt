package org.stuvvion.einvoicing_app.features.invoicing

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.LinearProgressIndicator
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
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import kotlin.time.Clock
import kotlin.time.Duration.Companion.hours
import kotlinx.coroutines.launch
import org.stuvvion.einvoicing_app.core.i18n.tr
import org.stuvvion.einvoicing_app.di.AppContainer
import org.stuvvion.einvoicing_app.features.sri.SriConsult
import org.stuvvion.einvoicing_app.features.sri.SriCredential
import org.stuvvion.einvoicing_app.features.sri.SriPage
import org.stuvvion.einvoicing_app.features.sri.SriResult
import org.stuvvion.einvoicing_app.platform.SriWebView
import org.stuvvion.einvoicing_app.platform.rememberDocumentViewer
import org.stuvvion.einvoicing_app.platform.rememberFilePicker
import org.stuvvion.einvoicing_app.platform.rememberFileSaver
import org.stuvvion.einvoicing_app.ui.ConfirmDialog
import org.stuvvion.einvoicing_app.ui.FormDialog
import org.stuvvion.einvoicing_app.ui.GlassCard
import org.stuvvion.einvoicing_app.ui.Picker
import org.stuvvion.einvoicing_app.ui.Screen
import org.stuvvion.einvoicing_app.ui.StateBox
import org.stuvvion.einvoicing_app.ui.errorOrNull
import org.stuvvion.einvoicing_app.ui.money
import org.stuvvion.einvoicing_app.ui.rememberLoader

private val ACCESS_KEY = Regex("(?<!\\d)\\d{49}(?!\\d)")

private class Consult(val ruc: String, val year: Int, val month: Int, val credential: SriCredential, val id: String)

/** Comprobantes recibidos: consulta al SRI, clave de acceso o archivos, y descarga en XML, PDF y JSON. */
@Composable
fun PurchasesScreen(container: AppContainer) {
    val api = container.invoicing
    val scope = rememberCoroutineScope()
    val view = rememberDocumentViewer()
    val save = rememberFileSaver()

    val issuers = rememberLoader(Unit) { api.issuers() }
    var chosen by remember { mutableStateOf<Issuer?>(null) }
    val issuer = chosen ?: issuers.data?.singleOrNull()
    var month by remember { mutableStateOf((Clock.System.now() - 5.hours).toString().take(7)) } // hora de Ecuador
    val validMonth = Regex("\\d{4}-(0[1-9]|1[0-2])").matches(month)
    val list = rememberLoader(issuer?.id to month) { if (issuer != null && validMonth) api.purchases(issuer.id, month) else null }

    var keys by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    var askPassword by remember { mutableStateOf(false) }
    var consult by remember { mutableStateOf<Consult?>(null) }
    var removing by remember { mutableStateOf<ReceivedDocument?>(null) }

    fun importAll(requests: List<ImportPurchaseRequest>) {
        if (requests.isEmpty()) { message = tr("No encontré claves de acceso de 49 dígitos.", "No 49-digit access keys found."); return }
        busy = true
        scope.launch {
            var imported = 0
            var existing = 0
            val errors = mutableListOf<String>()
            requests.take(500).forEachIndexed { index, request ->
                message = tr("Importando ${index + 1} de ${requests.size}…", "Importing ${index + 1} of ${requests.size}…")
                when (val r = api.importPurchase(request)) {
                    is org.stuvvion.einvoicing_app.core.http.ApiResult.Success -> if (r.value.imported) imported++ else existing++
                    else -> r.errorOrNull()?.let { errors += it }
                }
            }
            message = tr("Importados: $imported. Ya estaban: $existing. Con error: ${errors.size}.", "Imported: $imported. Already there: $existing. Failed: ${errors.size}.") +
                errors.distinct().take(3).joinToString("") { "\n$it" }
            busy = false
            list.reload()
        }
    }

    fun byKeys(text: String, issuerId: String) = ACCESS_KEY.findAll(text).map { it.value }.distinct().map { ImportPurchaseRequest(issuerId, accessKey = it) }.toList()

    fun startConsult() {
        val current = issuer ?: return
        val credential = container.sriCredentials.get(current.taxId)
        if (credential == null) { askPassword = true; return }
        message = null
        consult = Consult(current.taxId, month.take(4).toInt(), month.takeLast(2).toInt(), credential, Clock.System.now().toEpochMilliseconds().toString())
    }

    val pickFile = rememberFilePicker(listOf("txt", "xml")) { file ->
        val current = issuer ?: return@rememberFilePicker
        val text = file.bytes.decodeToString()
        importAll(if (file.name.lowercase().endsWith(".xml")) listOf(ImportPurchaseRequest(current.id, xml = text)) else byKeys(text, current.id))
    }

    Screen(tr("Compras recibidas", "Received documents"), tr("Consulta el SRI, escribe una clave de acceso o sube el reporte .txt o los XML.", "Check SRI, type an access key, or upload the .txt report or XML files."), actions = {
        Picker(tr("Emisor", "Issuer"), issuers.data.orEmpty(), issuer, { "${it.taxId} · ${it.legalName}" }, { chosen = it })
        OutlinedTextField(month, { month = it.take(7) }, label = { Text(tr("Mes (AAAA-MM)", "Month (YYYY-MM)")) }, isError = !validMonth, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedButton(enabled = issuer != null && !busy, onClick = pickFile) { Text(tr("Subir .txt o XML", "Upload .txt or XML")) }
        OutlinedTextField(keys, { keys = it }, label = { Text(tr("Clave de acceso (vacía: todo el mes)", "Access key (empty: whole month)")) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number), singleLine = true, modifier = Modifier.fillMaxWidth())
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(enabled = issuer != null && !busy && consult == null && (keys.isNotBlank() || validMonth), onClick = {
                val current = issuer ?: return@Button
                if (keys.isBlank()) startConsult() else { importAll(byKeys(keys, current.id)); keys = "" }
            }) { Text(tr("Consultar", "Check")) }
            if (issuer != null && container.sriCredentials.get(issuer.taxId) != null) {
                TextButton(onClick = { container.sriCredentials.forget(issuer.taxId); message = tr("Se olvidó la clave del SRI.", "SRI password forgotten.") }) {
                    Text(tr("Olvidar clave del SRI", "Forget SRI password"))
                }
            }
        }
        message?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
        consult?.let { current ->
            SriPanel(current, onCancel = { consult = null }) { result ->
                consult = null
                when (result) {
                    is SriResult.Keys -> if (result.accessKeys.isEmpty()) message = tr("El SRI no tiene comprobantes recibidos en ese mes.", "SRI has no received documents for that month.")
                        else issuer?.let { importAll(byKeys(result.accessKeys.joinToString(" "), it.id)) }
                    is SriResult.Failed -> {
                        message = explain(result.code)
                        if (result.code.contains("clave", ignoreCase = true) || result.code == "login") container.sriCredentials.forget(current.ruc)
                    }
                }
            }
        }
    }) {
        StateBox(list.loading, list.error, empty = list.data?.isEmpty() == true, emptyText = tr("No hay comprobantes recibidos este mes.", "No received documents this month."), onRetry = { list.reload() }) {
            list.data.orEmpty().forEach { d ->
                GlassCard(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(d.supplierName, style = MaterialTheme.typography.titleSmall)
                        Text("${DocumentTypes.LABELS[d.type] ?: d.type} ${d.number} · ${d.issueDate} · ${money(d.total.toString())}", style = MaterialTheme.typography.bodySmall)
                        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            OutlinedButton(onClick = { scope.launch { when (val r = api.purchaseXml(d.id)) {
                                is org.stuvvion.einvoicing_app.core.http.ApiResult.Success -> view("${d.accessKey}.xml", r.value)
                                else -> message = r.errorOrNull()
                            } } }) { Text("XML") }
                            OutlinedButton(onClick = { scope.launch { when (val r = api.purchasePdf(d.id)) {
                                is org.stuvvion.einvoicing_app.core.http.ApiResult.Success -> save("${d.accessKey}.pdf", r.value)
                                else -> message = r.errorOrNull()
                            } } }) { Text("RIDE/PDF") }
                            OutlinedButton(onClick = { scope.launch { when (val r = api.purchaseJson(d.id)) {
                                is org.stuvvion.einvoicing_app.core.http.ApiResult.Success -> view("${d.accessKey}.json", r.value)
                                else -> message = r.errorOrNull()
                            } } }) { Text("JSON") }
                            TextButton(onClick = { removing = d }) { Text(tr("Quitar", "Remove")) }
                        }
                    }
                }
            }
        }
    }

    if (askPassword && issuer != null) {
        var password by remember { mutableStateOf("") }
        var additionalId by remember { mutableStateOf("") }
        FormDialog(tr("Clave de SRI en línea", "SRI en línea password"), tr("Guardar y consultar", "Save and check"), password.isNotBlank(), { askPassword = false }, {
            container.sriCredentials.save(issuer.taxId, SriCredential(password, additionalId.trim()))
            startConsult()
            null
        }) {
            Text("RUC ${issuer.taxId}")
            OutlinedTextField(additionalId, { additionalId = it }, label = { Text(tr("C.I. adicional (opcional)", "Additional ID (optional)")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(password, { password = it }, label = { Text(tr("Clave", "Password")) }, singleLine = true, visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password), modifier = Modifier.fillMaxWidth())
            Text(tr("Se guarda cifrada en este dispositivo y solo se usa para ingresar al SRI.", "It is stored encrypted on this device and only used to sign in to SRI."), style = MaterialTheme.typography.bodySmall)
        }
    }

    removing?.let { d ->
        ConfirmDialog(tr("Quitar comprobante", "Remove document"), tr("${d.number} dejará de contar en los reportes.", "${d.number} will no longer count in reports."), tr("Quitar", "Remove"), { removing = null }) {
            api.deletePurchase(d.id).errorOrNull().also { if (it == null) list.reload() }
        }
    }
}

/** La página del SRI queda oculta; se muestra si la persona lo pide o si tarda, por si pide un reto. */
@Composable
private fun SriPanel(consult: Consult, onCancel: () -> Unit, onResult: (SriResult) -> Unit) {
    var page by remember(consult) { mutableStateOf<SriPage?>(null) }
    var visible by remember(consult) { mutableStateOf(false) }

    LaunchedEffect(consult, page) {
        val ready = page ?: return@LaunchedEffect
        onResult(SriConsult.run(ready, consult.ruc, consult.year, consult.month, consult.credential, consult.id))
    }
    LaunchedEffect(consult) { kotlinx.coroutines.delay(30_000); visible = true }

    Text(tr("Consultando en el SRI…", "Checking SRI…"))
    LinearProgressIndicator(Modifier.fillMaxWidth())
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        TextButton(onClick = { visible = !visible }) { Text(if (visible) tr("Ocultar página del SRI", "Hide SRI page") else tr("Ver página del SRI", "Show SRI page")) }
        TextButton(onClick = onCancel) { Text(tr("Cancelar", "Cancel")) }
    }
    SriWebView(SriConsult.START_URL, Modifier.fillMaxWidth().height(if (visible) 520.dp else 1.dp)) { page = it }
}

private fun explain(code: String): String = when (code) {
    "login" -> tr("El SRI no aceptó el ingreso. Revisa la clave.", "SRI did not accept the sign-in. Check the password.")
    "layout" -> tr("No reconocí la página del SRI. Puedes descargar el reporte y subirlo aquí.", "I did not recognize the SRI page. You can download the report and upload it here.")
    "timeout" -> tr("El SRI no respondió a tiempo.", "SRI did not respond in time.")
    else -> "SRI: $code"
}
