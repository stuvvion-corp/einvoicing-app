package org.stuvvion.einvoicing_app.features.invoicing

import org.stuvvion.einvoicing_app.core.i18n.tr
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

enum class NoteKind(private val es: String, private val en: String) {
    CREDIT("Nota de crédito", "Credit note"), DEBIT("Nota de débito", "Debit note");

    val title: String get() = tr(es, en)
}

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

    SectionTitle(tr("Emisor", "Issuer"))
    StateBox(issuers.loading, issuers.error, empty = issuers.data?.isEmpty() == true, emptyText = tr("Registre un emisor en Configuración", "Register an issuer in Settings"), onRetry = { issuers.reload() }) {
        Picker(tr("Emisor", "Issuer"), issuers.data.orEmpty(), issuer, { "${it.taxId} · ${it.legalName}" }, { issuer = it; point = null })
        Picker(tr("Punto de emisión", "Issuing point"), active, point, { it.label }, { point = it })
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
    }) { Text(if (busy) tr("Emitiendo…", "Issuing…") else label) }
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
    Screen(kind.title, original.data?.let { tr("Factura ${it.number} · ${it.buyerName} · ${money(it.total)}", "Invoice ${it.number} · ${it.buyerName} · ${money(it.total)}") }) {
        StateBox(original.loading, original.error, onRetry = { original.reload() }) {
            val invoice = original.data ?: return@StateBox
            val support = supportOf(accessKey)
            if (support == null) { Text(tr("La clave de acceso de la factura no es válida.", "The invoice access key is not valid."), color = MaterialTheme.colorScheme.error); return@StateBox }
            // El SRI no admite notas de crédito sobre facturas a consumidor final.
            if (kind == NoteKind.CREDIT && invoice.buyerIdType == BuyerIdTypes.CONSUMER_FINAL) {
                Text(tr("Una factura a consumidor final no se corrige con nota de crédito. Revise la anulación.", "An invoice to a final consumer cannot be corrected with a credit note. Check voiding."), color = MaterialTheme.colorScheme.error)
                return@StateBox
            }
            val buyer = Buyer(invoice.buyerIdType, invoice.buyerId, invoice.buyerName)
            val point = emissionPointPicker(container)
            var reason by remember { mutableStateOf("") }

            if (kind == NoteKind.CREDIT) {
                val lines = remember { mutableStateListOf(LineDraft()) }
                SectionTitle(tr("Qué se devuelve o descuenta", "What is returned or discounted"))
                Field(tr("Motivo", "Reason"), reason, { reason = it.take(300) })
                val totals = InvoiceMath.totals(lines.map { it.toLine() })
                lines.forEachIndexed { i, l -> LineEditor(i + 1, l, totals?.lineNets?.getOrNull(i)?.toString(), onRemove = if (lines.size > 1) ({ lines.removeAt(i) }) else null) }
                OutlinedButton(onClick = { lines.add(LineDraft()) }) { Text(tr("Agregar línea", "Add line")) }
                totals?.let { Text("Total ${money(it.total.toString())}") }
                val valid = point != null && reason.isNotBlank() && totals != null &&
                    lines.all { it.code.isNotBlank() && it.description.isNotBlank() && positive(it.quantity) && Decimal.parse(it.price) != null }
                SendButton(
                    tr("Emitir nota de crédito", "Issue credit note"),
                    if (valid) EmitVoucherRequest(point!!, CreditNoteData(ecuadorToday(), buyer, support, reason.trim(), lines.map { it.toLine() })) else null,
                    api::emitCreditNote, onEmitted,
                )
            } else {
                var amount by remember { mutableStateOf("") }
                var vat by remember { mutableStateOf(VatRate.FIFTEEN) }
                var method by remember { mutableStateOf("01") }
                SectionTitle(tr("Qué se cobra de más", "What is charged additionally"))
                Field(tr("Motivo", "Reason"), reason, { reason = it.take(300) })
                Field(tr("Valor sin IVA", "Amount before VAT"), amount, { amount = it.trim() })
                Picker("IVA", VatRate.entries, vat, { it.label }, { vat = it ?: VatRate.FIFTEEN })
                // Mismo cálculo que una línea de factura: el pago debe sumar exactamente el total.
                val totals = if (positive(amount)) InvoiceMath.totals(listOf(InvoiceLine("ND", "ND", "1", amount, "0", vat.name))) else null
                totals?.let { Text("Total ${money(it.total.toString())}") }
                Picker(tr("Forma de pago", "Payment method"), PaymentMethods.LABELS.keys.toList(), method, { "$it · ${PaymentMethods.LABELS.getValue(it)}" }, { method = it ?: "01" })
                SendButton(
                    tr("Emitir nota de débito", "Issue debit note"),
                    if (point != null && reason.isNotBlank() && totals != null) EmitVoucherRequest(
                        point, DebitNoteData(ecuadorToday(), buyer, support, listOf(DebitReason(reason.trim(), amount)), vat.name, listOf(InvoicePayment(method, totals.total.toString()))),
                    ) else null,
                    api::emitDebitNote, onEmitted,
                )
            }
        }
    }
}

private val TAXES get() = mapOf("1" to tr("Impuesto a la renta", "Income tax"), "2" to "IVA", "6" to tr("Salida de divisas", "Currency outflow tax"))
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

    Screen(tr("Nueva retención", "New withholding"), tr("Sobre la factura de un proveedor", "On a supplier's invoice")) {
        val point = emissionPointPicker(container)

        SectionTitle(tr("Proveedor", "Supplier"))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Picker(tr("Tipo", "Type"), listOf("04", "05", "06", "08"), idType, { BuyerIdTypes.LABELS.getValue(it) }, { idType = it ?: "04" }, modifier = Modifier.weight(1f))
            OutlinedButton(onClick = { pickContact = true }) { Text(tr("Desde contactos", "From contacts")) }
        }
        CardColumns {
            Field(tr("Identificación", "ID number"), subjectId, { subjectId = it.trim() })
            Field(tr("Razón social / nombres", "Legal name / full name"), subjectName, { subjectName = it })
        }

        SectionTitle(tr("Factura del proveedor", "Supplier invoice"))
        // El backend pide la base, el IVA y el total: se calculan con las mismas reglas que una factura.
        val rate = VatRate.entries.first { it.percent.toString() == VAT_CODES.getValue(vatCode) && it.name in setOf("ZERO", "FIVE", "FIFTEEN") }
        val totals = if (positive(subtotal)) InvoiceMath.totals(listOf(InvoiceLine("F", "F", "1", subtotal, "0", rate.name))) else null
        val digits = number.filter { it.isDigit() }
        CardColumns {
            Field(tr("Número (001-001-000000001)", "Number (001-001-000000001)"), number, { number = it.trim() })
            Field(tr("Fecha (AAAA-MM-DD)", "Date (YYYY-MM-DD)"), date, { date = it.trim() })
            Field(tr("Código de sustento", "Tax support code"), supportCode, { supportCode = it.filter(Char::isDigit).take(2) })
            Field(tr("Subtotal sin IVA", "Subtotal before VAT"), subtotal, { subtotal = it.trim() })
        }
        Picker(tr("IVA de la factura", "Invoice VAT"), VAT_CODES.keys.toList(), vatCode, { "${VAT_CODES.getValue(it)} %" }, { vatCode = it ?: "4" })
        totals?.let { Text(tr("Total de la factura ${money(it.total.toString())}", "Invoice total ${money(it.total.toString())}")) }
        Picker(tr("Forma de pago", "Payment method"), PaymentMethods.LABELS.keys.toList(), method, { "$it · ${PaymentMethods.LABELS.getValue(it)}" }, { method = it ?: "01" })

        SectionTitle(tr("Retenciones", "Withholdings"))
        retentions.forEachIndexed { i, r ->
            Picker(tr("Impuesto", "Tax"), TAXES.keys.toList(), r.taxCode, { TAXES.getValue(it) }, { r.taxCode = it ?: "1" })
            CardColumns {
                Field(tr("Código de retención del SRI", "SRI withholding code"), r.code, { r.code = it.trim() })
                Field("Base", r.base, { r.base = it.trim() })
                Field(tr("Porcentaje", "Percentage"), r.percent, { r.percent = it.trim() })
            }
            if (retentions.size > 1) OutlinedButton(onClick = { retentions.removeAt(i) }) { Text(tr("Quitar retención", "Remove withholding")) }
        }
        OutlinedButton(onClick = { retentions.add(RetentionDraft()) }) { Text(tr("Agregar retención", "Add withholding")) }
        Text(tr("Revise los códigos y porcentajes con su contador: la app no tiene el catálogo del SRI.", "Check codes and percentages with your accountant: the app does not have the SRI catalog."), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)

        val valid = point != null && subjectId.isNotBlank() && subjectName.isNotBlank() && digits.length == 15 && date.length == 10 &&
            supportCode.length == 2 && totals != null && retentions.all { it.valid }
        val today = ecuadorToday()
        SendButton(
            tr("Emitir retención", "Issue withholding"),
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
