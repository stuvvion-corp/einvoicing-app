package org.stuvvion.einvoicing_app.features.invoicing

import kotlin.js.JsExport
import org.stuvvion.einvoicing_app.core.http.ApiJson
import org.stuvvion.einvoicing_app.core.money.Decimal
import kotlinx.serialization.Serializable

/**
 * Vista previa de totales con las mismas reglas que InvoiceCalculator del backend: neto por línea redondeado a 2 decimales
 * (HALF_UP), IVA por línea redondeado y sumado por tarifa, total = subtotal + IVA + propina. El backend recalcula y es la
 * autoridad; la vista previa sirve para que la suma de pagos coincida con el total (regla que el backend valida).
 */
/** [rate] es nulo en los grupos de ICE e IRBPNR; [label] es el texto a mostrar. */
data class TaxGroup(val rate: VatRate?, val base: Decimal, val amount: Decimal, val label: String = "IVA ${rate?.label}")

data class Totals(val lineNets: List<Decimal>, val subtotal: Decimal, val discount: Decimal, val taxes: List<TaxGroup>, val tip: Decimal, val total: Decimal)

object InvoiceMath {
    private val HUNDRED_SCALE = 2

    /** Devuelve null si algún número no es válido o la tarifa no existe. */
    fun totals(lines: List<InvoiceLine>, tip: String = "0"): Totals? {
        val nets = mutableListOf<Decimal>()
        val taxes = mutableListOf<Pair<VatRate, Pair<Decimal, Decimal>>>()
        var discount = Decimal.ZERO
        val extras = mutableListOf<Pair<String, Pair<Decimal, Decimal>>>()
        for (l in lines) {
            val q = Decimal.parse(l.quantity) ?: return null
            val p = Decimal.parse(l.unitPrice) ?: return null
            val d = Decimal.parse(l.discount.ifBlank { "0" }) ?: return null
            val rate = VatRate.parse(l.vat) ?: return null
            val net = (q * p - d).setScale(2)
            var vatBase = net
            l.ice?.let { i ->
                val iceRate = Decimal.parse(i.rate) ?: return null
                val iceBase = if (i.specific) q else net
                val amount = if (i.specific) (q * iceRate).setScale(2) else (net * iceRate).movePointLeft(HUNDRED_SCALE).setScale(2)
                extras += "ICE ${i.code}" to (iceBase to amount)
                vatBase = (net + amount).setScale(2)
            }
            l.bottles?.takeIf { it.isNotBlank() }?.let { b ->
                val count = Decimal.parse(b) ?: return null
                extras += "IRBPNR" to (count to (count * Decimal.parse("0.02")!!).setScale(2))
            }
            val tax = (vatBase * Decimal.of(rate.percent)).movePointLeft(HUNDRED_SCALE).setScale(2)
            nets += net; discount += d
            taxes += rate to (vatBase to tax)
        }
        val subtotal = nets.fold(Decimal.ZERO) { a, n -> a + n }.setScale(2)
        val groups = taxes.groupBy { it.first }.map { (rate, items) ->
            TaxGroup(rate, items.fold(Decimal.ZERO) { a, i -> a + i.second.first }.setScale(2), items.fold(Decimal.ZERO) { a, i -> a + i.second.second }.setScale(2))
        }
        val others = extras.groupBy { it.first }.map { (label, items) ->
            TaxGroup(null, items.fold(Decimal.ZERO) { a, i -> a + i.second.first }.setScale(2), items.fold(Decimal.ZERO) { a, i -> a + i.second.second }.setScale(2), label)
        }
        val tipValue = (Decimal.parse(tip.ifBlank { "0" }) ?: return null).setScale(2)
        val total = (subtotal + (groups + others).fold(Decimal.ZERO) { a, g -> a + g.amount } + tipValue).setScale(2)
        return Totals(nets, subtotal, discount.setScale(2), groups + others, tipValue, total)
    }
}

@Serializable private class TotalsDto(val lineNets: List<String>, val subtotal: String, val discount: String, val taxes: List<TaxDto>, val tip: String, val total: String)
@Serializable private class TaxDto(val rate: String, val label: String, val base: String, val amount: String)

/**
 * Misma vista previa para la web: recibe las líneas en JSON (formato de [InvoiceLine]) y devuelve JSON con importes como texto,
 * o null si los datos no son válidos. Una sola implementación del cálculo para Android, iOS y Web.
 */
@JsExport
fun previewInvoiceTotals(linesJson: String, tip: String): String? {
    val lines = runCatching { ApiJson.decodeFromString<List<InvoiceLine>>(linesJson) }.getOrNull() ?: return null
    val t = InvoiceMath.totals(lines, tip) ?: return null
    return ApiJson.encodeToString(
        TotalsDto.serializer(),
        TotalsDto(t.lineNets.map { it.toString() }, t.subtotal.toString(), t.discount.toString(),
            t.taxes.map { TaxDto(it.rate?.name ?: it.label, it.label, it.base.toString(), it.amount.toString()) }, t.tip.toString(), t.total.toString()),
    )
}

/**
 * Clave de idempotencia (UUID v4 aleatorio) para `POST /invoices`. Se genera una vez por intento de emisión del formulario y se
 * reutiliza en los reintentos de red, de modo que el backend no emita dos comprobantes.
 */
fun newIdempotencyKey(): String {
    val b = org.stuvvion.einvoicing_app.core.platform.secureRandomBytes(16)
    b[6] = ((b[6].toInt() and 0x0f) or 0x40).toByte()
    b[8] = ((b[8].toInt() and 0x3f) or 0x80).toByte()
    val hex = b.joinToString("") { (it.toInt() and 0xff).toString(16).padStart(2, '0') }
    return "${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}"
}
