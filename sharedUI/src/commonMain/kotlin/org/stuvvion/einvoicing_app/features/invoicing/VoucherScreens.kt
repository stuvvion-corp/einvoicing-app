package org.stuvvion.einvoicing_app.features.invoicing

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import org.stuvvion.einvoicing_app.core.http.ApiResult
import org.stuvvion.einvoicing_app.core.http.userMessage
import org.stuvvion.einvoicing_app.core.money.Decimal
import org.stuvvion.einvoicing_app.di.AppContainer
import org.stuvvion.einvoicing_app.ui.CardColumns
import org.stuvvion.einvoicing_app.ui.Picker
import org.stuvvion.einvoicing_app.ui.Screen
import org.stuvvion.einvoicing_app.ui.SectionTitle
import org.stuvvion.einvoicing_app.ui.StateBox
import org.stuvvion.einvoicing_app.ui.money
import org.stuvvion.einvoicing_app.ui.rememberLoader

enum class NoteKind(val title: String) { CREDIT("Nota de crédito"), DEBIT("Nota de débito") }

/** La clave de acceso del SRI (49 dígitos) lleva la fecha (ddMMaaaa) y el número del comprobante. */
private fun supportOf(accessKey: String): SupportDocument? {
    if (accessKey.length != 49 || !accessKey.all { it.isDigit() }) return null
    return SupportDocument(
        "01", "${accessKey.substring(24, 27)}-${accessKey.substring(27, 30)}-${accessKey.substring(30, 39)}",
        "${accessKey.substring(4, 8)}-${accessKey.substring(2, 4)}-${accessKey.substring(0, 2)}",
    )
}

/** Emisor y punto de emisión; devuelve el id del punto elegido. */
@Composable
private fun emissionPointPicker(container: AppContainer): String? {
    val api = container.invoicing
    val issuers = rememberLoader(Unit) { api.issuers() }
    var issuer by remember { mutableStateOf<Issuer?>(null) }
    val points = rememberLoader(issuer?.id) { issuer?.let { api.emissionPoints(it.id) } }
    var point by remember { mutableStateOf<EmissionPoint?>(null) }
    val active = points.data.orEmpty().filter { it.active }
    LaunchedEffect(issuers.data) { if (issuer == null) issuers.data?.singleOrNull()?.let { issuer = it } }
    LaunchedEffect(points.data) { if (point == null) active.singleOrNull()?.let { point = it } }

    SectionTitle("Emisor")
    StateBox(issuers.loading, issuers.error, empty = issuers.data?.isEmpty() == true, emptyText = "Registre un emisor en Configuración", onRetry = { issuers.reload() }) {
        Picker("Emisor", issuers.data.orEmpty(), issuer, { "${it.taxId} · ${it.legalName}" }, { issuer = it; point = null })
        Picker("Punto de emisión", active, point, { it.label }, { point = it })
    }
    return point?.id
}

/** Envía reutilizando la clave de idempotencia mientras el contenido no cambie, para que reintentar no duplique el comprobante. */
@Composable
private fun <T : Any> SendButton(label: String, request: T?, send: suspend (T, String) -> ApiResult<FiscalDocument>, onEmitted: (String) -> Unit) {
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var attempt by remember { mutableStateOf<Pair<T, String>?>(null) }
    error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
    Button(enabled = request != null && !busy, modifier = Modifier.fillMaxWidth(), onClick = {
        val body = request ?: return@Button
        val key = attempt?.takeIf { it.first == body }?.second ?: newIdempotencyKey()
        attempt = body to key
        busy = true; error = null
        scope.launch {
            when (val r = send(body, key)) {
                is ApiResult.Success -> { attempt = null; onEmitted(r.value.id) }
                is ApiResult.Failure -> error = r.error.userMessage()
            }
            busy = false
        }
    }) { Text(if (busy) "Emitiendo…" else label) }
}

@Composable
private fun Field(label: String, value: String, onChange: (String) -> Unit, modifier: Modifier = Modifier.fillMaxWidth()) =
    OutlinedTextField(value, onChange, label = { Text(label) }, singleLine = true, modifier = modifier)

private fun positive(v: String) = Decimal.parse(v)?.let { it > Decimal.ZERO } == true

/**
 * Nota de crédito o de débito sobre una factura autorizada. El cliente, el número y la fecha salen de la factura;
 * el detalle se escribe porque la API no devuelve las líneas originales.
 */
@Composable
fun NoteScreen(container: AppContainer, kind: NoteKind, accessKey: String, onEmitted: (String) -> Unit) {
    val api = container.invoicing
    val original = rememberLoader(accessKey) { api.documentByAccessKey(accessKey) }
    Screen(kind.title, original.data?.let { "Factura ${it.number} · ${it.buyerName} · ${money(it.total)}" }) {
        StateBox(original.loading, original.error, onRetry = { original.reload() }) {
            val invoice = original.data ?: return@StateBox
            val support = supportOf(accessKey)
            if (support == null) { Text("La clave de acceso de la factura no es válida.", color = MaterialTheme.colorScheme.error); return@StateBox }
            // El SRI no admite notas de crédito sobre facturas a consumidor final.
            if (kind == NoteKind.CREDIT && invoice.buyerIdType == BuyerIdTypes.CONSUMER_FINAL) {
                Text("Una factura a consumidor final no se corrige con nota de crédito. Revise la anulación.", color = MaterialTheme.colorScheme.error)
                return@StateBox
            }
            val buyer = Buyer(invoice.buyerIdType, invoice.buyerId, invoice.buyerName)
            val point = emissionPointPicker(container)
            var reason by remember { mutableStateOf("") }

            if (kind == NoteKind.CREDIT) {
                val lines = remember { mutableStateListOf(LineDraft()) }
                SectionTitle("Qué se devuelve o descuenta")
                Field("Motivo", reason, { reason = it.take(300) })
                val totals = InvoiceMath.totals(lines.map { it.toLine() })
                lines.forEachIndexed { i, l -> LineEditor(i + 1, l, totals?.lineNets?.getOrNull(i)?.toString(), onRemove = if (lines.size > 1) ({ lines.removeAt(i) }) else null) }
                OutlinedButton(onClick = { lines.add(LineDraft()) }) { Text("Agregar línea") }
                totals?.let { Text("Total ${money(it.total.toString())}") }
                val valid = point != null && reason.isNotBlank() && totals != null &&
                    lines.all { it.code.isNotBlank() && it.description.isNotBlank() && positive(it.quantity) && Decimal.parse(it.price) != null }
                SendButton(
                    "Emitir nota de crédito",
                    if (valid) EmitVoucherRequest(point!!, CreditNoteData(ecuadorToday(), buyer, support, reason.trim(), lines.map { it.toLine() })) else null,
                    api::emitCreditNote, onEmitted,
                )
            } else {
                var amount by remember { mutableStateOf("") }
                var vat by remember { mutableStateOf(VatRate.FIFTEEN) }
                var method by remember { mutableStateOf("01") }
                SectionTitle("Qué se cobra de más")
                Field("Motivo", reason, { reason = it.take(300) })
                Field("Valor sin IVA", amount, { amount = it.trim() })
                Picker("IVA", VatRate.entries, vat, { it.label }, { vat = it ?: VatRate.FIFTEEN })
                // Mismo cálculo que una línea de factura: el pago debe sumar exactamente el total.
                val totals = if (positive(amount)) InvoiceMath.totals(listOf(InvoiceLine("ND", "ND", "1", amount, "0", vat.name))) else null
                totals?.let { Text("Total ${money(it.total.toString())}") }
                Picker("Forma de pago", PaymentMethods.LABELS.keys.toList(), method, { "$it · ${PaymentMethods.LABELS.getValue(it)}" }, { method = it ?: "01" })
                SendButton(
                    "Emitir nota de débito",
                    if (point != null && reason.isNotBlank() && totals != null) EmitVoucherRequest(
                        point, DebitNoteData(ecuadorToday(), buyer, support, listOf(DebitReason(reason.trim(), amount)), vat.name, listOf(InvoicePayment(method, totals.total.toString()))),
                    ) else null,
                    api::emitDebitNote, onEmitted,
                )
            }
        }
    }
}

private val TAXES = mapOf("1" to "Impuesto a la renta", "2" to "IVA", "6" to "Salida de divisas")
/** Códigos de porcentaje de IVA del SRI. */
private val VAT_CODES = mapOf("4" to "15", "5" to "5", "0" to "0")

private class RetentionDraft {
    var taxCode by mutableStateOf("1")
    var code by mutableStateOf("")
    var base by mutableStateOf("")
    var percent by mutableStateOf("")
    val valid get() = code.isNotBlank() && positive(base) && Decimal.parse(percent) != null
    fun toLine() = WithholdingLine(taxCode, code.trim(), base.trim(), percent.trim())
}

/** Comprobante de retención sobre la factura de un proveedor. */
@Composable
fun WithholdingScreen(container: AppContainer, onEmitted: (String) -> Unit) {
    val api = container.invoicing
    var idType by remember { mutableStateOf("04") }
    var subjectId by remember { mutableStateOf("") }
    var subjectName by remember { mutableStateOf("") }
    var pickContact by remember { mutableStateOf(false) }
    var number by remember { mutableStateOf("") }
    var date by remember { mutableStateOf(ecuadorToday()) }
    var supportCode by remember { mutableStateOf("01") }
    var subtotal by remember { mutableStateOf("") }
    var vatCode by remember { mutableStateOf("4") }
    var method by remember { mutableStateOf("01") }
    val retentions = remember { mutableStateListOf(RetentionDraft()) }

    Screen("Nueva retención", "Sobre la factura de un proveedor") {
        val point = emissionPointPicker(container)

        SectionTitle("Proveedor")
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Picker("Tipo", listOf("04", "05", "06", "08"), idType, { BuyerIdTypes.LABELS.getValue(it) }, { idType = it ?: "04" }, modifier = Modifier.weight(1f))
            OutlinedButton(onClick = { pickContact = true }) { Text("Desde contactos") }
        }
        CardColumns {
            Field("Identificación", subjectId, { subjectId = it.trim() })
            Field("Razón social / nombres", subjectName, { subjectName = it })
        }

        SectionTitle("Factura del proveedor")
        // El backend pide la base, el IVA y el total: se calculan con las mismas reglas que una factura.
        val rate = VatRate.entries.first { it.percent.toString() == VAT_CODES.getValue(vatCode) && it.name in setOf("ZERO", "FIVE", "FIFTEEN") }
        val totals = if (positive(subtotal)) InvoiceMath.totals(listOf(InvoiceLine("F", "F", "1", subtotal, "0", rate.name))) else null
        val digits = number.filter { it.isDigit() }
        CardColumns {
            Field("Número (001-001-000000001)", number, { number = it.trim() })
            Field("Fecha (AAAA-MM-DD)", date, { date = it.trim() })
            Field("Código de sustento", supportCode, { supportCode = it.filter(Char::isDigit).take(2) })
            Field("Subtotal sin IVA", subtotal, { subtotal = it.trim() })
        }
        Picker("IVA de la factura", VAT_CODES.keys.toList(), vatCode, { "${VAT_CODES.getValue(it)} %" }, { vatCode = it ?: "4" })
        totals?.let { Text("Total de la factura ${money(it.total.toString())}") }
        Picker("Forma de pago", PaymentMethods.LABELS.keys.toList(), method, { "$it · ${PaymentMethods.LABELS.getValue(it)}" }, { method = it ?: "01" })

        SectionTitle("Retenciones")
        retentions.forEachIndexed { i, r ->
            Picker("Impuesto", TAXES.keys.toList(), r.taxCode, { TAXES.getValue(it) }, { r.taxCode = it ?: "1" })
            CardColumns {
                Field("Código de retención del SRI", r.code, { r.code = it.trim() })
                Field("Base", r.base, { r.base = it.trim() })
                Field("Porcentaje", r.percent, { r.percent = it.trim() })
            }
            if (retentions.size > 1) OutlinedButton(onClick = { retentions.removeAt(i) }) { Text("Quitar retención") }
        }
        OutlinedButton(onClick = { retentions.add(RetentionDraft()) }) { Text("Agregar retención") }
        Text("Revise los códigos y porcentajes con su contador: la app no tiene el catálogo del SRI.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)

        val valid = point != null && subjectId.isNotBlank() && subjectName.isNotBlank() && digits.length == 15 && date.length == 10 &&
            supportCode.length == 2 && totals != null && retentions.all { it.valid }
        val today = ecuadorToday()
        SendButton(
            "Emitir retención",
            if (valid) {
                val tax = totals!!.taxes.single()
                val support = WithholdingSupport(
                    supportCode, "01", digits, date, subtotal, totals.total.toString(),
                    listOf(SupportTax("2", vatCode, subtotal, VAT_CODES.getValue(vatCode), tax.amount.toString())),
                    retentions.map { it.toLine() }, method,
                )
                // El período fiscal es el mes de emisión de la retención: MM/aaaa.
                EmitVoucherRequest(point!!, WithholdingData(today, idType, subjectId.trim(), subjectName.trim(), "${today.substring(5, 7)}/${today.substring(0, 4)}", listOf(support)))
            } else null,
            api::emitWithholding, onEmitted,
        )
    }

    if (pickContact) ContactPicker(container, onDismiss = { pickContact = false }) { c ->
        idType = c.idType; subjectId = c.identification; subjectName = c.legalName; pickContact = false
    }
}
