package org.stuvvion.einvoicing_app.features.invoicing

import org.stuvvion.einvoicing_app.core.i18n.tr
import kotlinx.serialization.Serializable
import org.stuvvion.einvoicing_app.core.money.DecimalAsNumber

/*
 * Contratos de la API de facturación (stuvvion-corp/einvoicing, /api/v1). Fechas ISO como String; montos BigDecimal
 * como String para no perder precisión. Estados y tipos como String: valores nuevos del backend no rompen el cliente.
 */

/** Tipos de comprobante (código SRI). */
object DocumentTypes {
    const val INVOICE = "01"
    val LABELS get() = linkedMapOf(
        "01" to tr("Factura", "Invoice"), "03" to tr("Liquidación de compra", "Purchase settlement"), "04" to tr("Nota de crédito", "Credit note"),
        "05" to tr("Nota de débito", "Debit note"), "06" to tr("Guía de remisión", "Delivery note"), "07" to tr("Comprobante de retención", "Withholding receipt"),
    )
}

/** Tipos de identificación del comprador que valida el backend. 07 exige 9999999999999. */
object BuyerIdTypes {
    const val CONSUMER_FINAL = "07"
    const val CONSUMER_FINAL_ID = "9999999999999"
    val LABELS get() = linkedMapOf("04" to "RUC", "05" to tr("Cédula", "National ID"), "06" to tr("Pasaporte", "Passport"), "07" to tr("Consumidor final", "Final consumer"), "08" to tr("Identificación del exterior", "Foreign ID"))
}

/**
 * Formas de pago SRI más usadas (tabla de la ficha técnica). El backend solo valida que el código tenga 2 dígitos y marca el
 * catálogo como "por validar": la UI permite además ingresar otro código.
 */
object PaymentMethods {
    val LABELS get() = linkedMapOf(
        "01" to tr("Sin utilización del sistema financiero", "Without using the financial system"), "16" to tr("Tarjeta de débito", "Debit card"),
        "19" to tr("Tarjeta de crédito", "Credit card"), "20" to tr("Otros con utilización del sistema financiero", "Other, using the financial system"),
    )
    private val CODE = Regex("""\d{2}""")
    fun isValid(code: String) = CODE.matches(code)
}

/** Tarifas de IVA aceptadas por el backend (enum IvaRate) y su porcentaje. */
enum class VatRate(val percent: Int, private val es: String, private val en: String = es) {
    ZERO(0, "0 %"), FIVE(5, "5 %"), TWELVE(12, "12 %"), THIRTEEN(13, "13 %"), FOURTEEN(14, "14 %"),
    FIFTEEN(15, "15 %"), NOT_SUBJECT(0, "No objeto de IVA", "Not subject to VAT"), EXEMPT(0, "Exento de IVA", "VAT exempt");

    val label: String get() = tr(es, en)

    companion object { fun parse(v: String): VatRate? = entries.firstOrNull { it.name == v } }
}

@Serializable
data class Issuer(
    val id: String,
    val jurisdiction: String,
    val taxId: String,
    val legalName: String,
    val tradeName: String? = null,
    /** 1 = pruebas, 2 = producción. */
    val environment: Int,
    val hasCertificate: Boolean,
)

@Serializable data class Establishment(val id: String, val issuerId: String, val code: String, val address: String, val active: Boolean)

@Serializable
data class EmissionPoint(val id: String, val establishmentId: String, val establishmentCode: String, val code: String, val active: Boolean) {
    val label: String get() = "$establishmentCode-$code"
}

@Serializable
data class CertificateStatus(
    val subject: String,
    val serialHex: String,
    val notBefore: String,
    val notAfter: String,
    val keyAlgorithm: String,
    val fingerprintSha256: String,
    val daysToExpiry: Long,
    val expiringSoon: Boolean,
)

@Serializable
data class CreateIssuerRequest(
    val jurisdiction: String = "EC",
    val taxId: String,
    val legalName: String,
    val tradeName: String? = null,
    val matrixAddress: String,
    val accountingRequired: Boolean = false,
    val specialTaxpayer: String? = null,
    val withholdingAgent: String? = null,
    val rimpeLegend: String? = null,
    val environment: Int = 1,
)

@Serializable data class CreateEstablishmentRequest(val code: String, val address: String)
@Serializable data class CreateEmissionPointRequest(val code: String? = null)
@Serializable data class IdResponse(val id: String)

/** Fila del listado de comprobantes (`GET /documents/search`). */
@Serializable
data class DocumentRow(
    val id: String,
    val documentType: String,
    /** EEE-PPP-SSSSSSSSS */
    val number: String,
    val accessKey: String,
    val state: String,
    val authorizationNumber: String? = null,
    val authorizedAt: String? = null,
    val buyerIdType: String,
    val buyerId: String,
    val buyerName: String,
    val total: String,
    val environment: Int,
    val createdAt: String,
)

@Serializable data class DocumentSearchPage(val items: List<DocumentRow>, val total: Long)

data class DocumentFilter(
    val type: String? = null,
    val state: String? = null,
    val q: String? = null,
    val from: String? = null,
    val to: String? = null,
    val environment: Int? = null,
    val limit: Int = 25,
    val offset: Int = 0,
)

/** Estado de un comprobante (`GET /invoices/{id}` y respuesta 202 de la emisión). */
@Serializable
data class FiscalDocument(
    val id: String,
    val accessKey: String,
    val documentType: String,
    val environment: Int,
    val sequential: Int,
    /** Estado técnico: VALIDATING … AUTHORIZED / NOT_AUTHORIZED / RETURNED / FAILED. */
    val state: String,
    /** Estado ante el SRI: NONE, RECEIVED, RETURNED, PROCESSING, AUTHORIZED, NOT_AUTHORIZED, VOIDED. */
    val taxStatus: String,
    val authorizationNumber: String? = null,
    val authorizedAt: String? = null,
    val total: String,
    val lastError: String? = null,
    val createdAt: String,
) {
    /** Estados finales del backend (DocumentState.terminal). */
    val isFinal: Boolean get() = state in setOf("VALIDATION_FAILED", "AUTHORIZED", "NOT_AUTHORIZED", "RETURNED", "FAILED")
}

@Serializable data class Buyer(val idType: String, val id: String, val name: String, val address: String? = null, val email: String? = null)

@Serializable
data class InvoiceLine(
    val mainCode: String,
    val description: String,
    @Serializable(with = DecimalAsNumber::class) val quantity: String,
    @Serializable(with = DecimalAsNumber::class) val unitPrice: String,
    @Serializable(with = DecimalAsNumber::class) val discount: String = "0",
    /** Nombre de [VatRate]. */
    val vat: String,
    val auxiliaryCode: String? = null,
    val ice: IceTax? = null,
    /** Botellas plásticas gravadas con IRBPNR. */
    @Serializable(with = DecimalAsNumber::class) val bottles: String? = null,
)

/** ICE de una línea: [rate] es porcentaje sobre el neto, o valor por unidad si [specific]. */
@Serializable
data class IceTax(val code: String, @Serializable(with = DecimalAsNumber::class) val rate: String, val specific: Boolean = false)

/** `method`: código de forma de pago SRI (2 dígitos). */
@Serializable data class InvoicePayment(val method: String, @Serializable(with = DecimalAsNumber::class) val total: String, val term: String? = null, val termUnit: String? = null)

@Serializable
data class EmitInvoiceRequest(
    val emissionPointId: String,
    val issueDate: String,
    val buyer: Buyer,
    val lines: List<InvoiceLine>,
    val payments: List<InvoicePayment>,
    val additionalInfo: Map<String, String> = emptyMap(),
    @Serializable(with = DecimalAsNumber::class) val tip: String = "0",
    val plate: String? = null,
)

@Serializable
data class Contact(
    val id: String,
    /** CUSTOMER u otro tipo que defina el backend. */
    val kind: String,
    val idType: String,
    val identification: String,
    val legalName: String,
    val tradeName: String? = null,
    val email: String? = null,
    val phone: String? = null,
    val address: String? = null,
    val active: Boolean = true,
)

@Serializable data class ContactPage(val items: List<Contact>, val total: Long)

@Serializable
data class ContactRequest(
    val kind: String = "CUSTOMER",
    val idType: String,
    val identification: String,
    val legalName: String,
    val tradeName: String? = null,
    val email: String? = null,
    val phone: String? = null,
    val address: String? = null,
)

@Serializable
data class CatalogItem(val id: String, val code: String, val name: String, val kind: String, val unitPrice: String, val vatRate: String, val active: Boolean = true)

@Serializable data class CatalogPage(val items: List<CatalogItem>, val total: Long)

@Serializable
data class CatalogRequest(val code: String, val name: String, val kind: String = "PRODUCT", @Serializable(with = DecimalAsNumber::class) val unitPrice: String = "0", val vatRate: String = "FIFTEEN", val companyName: String? = null)

@Serializable
data class ContingencyStatus(
    /** NORMAL | CONTINGENCY */
    val mode: String,
    val sriUnavailableSince: String? = null,
    val consecutiveFailures: Int = 0,
    val pendingDocuments: Long = 0,
    val pendingByState: Map<String, Long> = emptyMap(),
    val oldestPendingAgeSeconds: Long? = null,
    val maxHoursToAuthorize: Int = 24,
    val note: String = "",
)

@Serializable data class VoidEligibility(val eligible: Boolean, val deadline: String? = null, val reason: String, val alternative: String? = null)

@Serializable
data class VoidRequest(
    val id: String,
    val documentId: String,
    /** REQUESTED | FILED_IN_SRI | CONFIRMED | REJECTED | EXPIRED | CANCELLED */
    val status: String,
    val reason: String,
    val deadline: String,
    val requestedAt: String,
    val sriReference: String? = null,
    val decidedAt: String? = null,
    val nextStep: String,
)

@Serializable data class VoidRequestBody(val reason: String)
@Serializable data class FiledBody(val sriReference: String? = null)
@Serializable data class ReceiverDecisionBody(val confirmed: Boolean)

// ---- Comprobantes derivados (`/credit-notes`, `/debit-notes`, `/withholdings`): el punto de emisión va fuera de `data`. ----

/** Documento que se modifica. `number` con guiones: 001-001-000000001. */
@Serializable data class SupportDocument(val docCode: String, val number: String, val issueDate: String)

@Serializable
data class CreditNoteData(val issueDate: String, val buyer: Buyer, val support: SupportDocument, val reason: String, val lines: List<InvoiceLine>)

@Serializable data class DebitReason(val reason: String, @Serializable(with = DecimalAsNumber::class) val amount: String)

@Serializable
data class DebitNoteData(val issueDate: String, val buyer: Buyer, val support: SupportDocument, val reasons: List<DebitReason>, val vat: String, val payments: List<InvoicePayment>)

@Serializable
data class SupportTax(
    val taxCode: String, val percentCode: String, @Serializable(with = DecimalAsNumber::class) val base: String,
    @Serializable(with = DecimalAsNumber::class) val rate: String, @Serializable(with = DecimalAsNumber::class) val amount: String,
)

/** `taxCode`: 1 renta, 2 IVA, 6 ISD. `withholdingCode`: código del catálogo del SRI. */
@Serializable
data class WithholdingLine(val taxCode: String, val withholdingCode: String, @Serializable(with = DecimalAsNumber::class) val base: String, @Serializable(with = DecimalAsNumber::class) val percent: String)

/** `docNumber`: 15 dígitos sin guiones. */
@Serializable
data class WithholdingSupport(
    val supportCode: String, val docCode: String, val docNumber: String, val issueDate: String,
    @Serializable(with = DecimalAsNumber::class) val totalWithoutTaxes: String, @Serializable(with = DecimalAsNumber::class) val total: String,
    val taxes: List<SupportTax>, val withholdings: List<WithholdingLine>, val paymentMethod: String,
)

@Serializable
data class WithholdingData(
    val issueDate: String, val subjectIdType: String, val subjectId: String, val subjectName: String, val fiscalPeriod: String,
    val supports: List<WithholdingSupport>,
)

@Serializable data class EmitVoucherRequest<T>(val emissionPointId: String, val data: T)

/** Comprobante recibido (compra o retención que le hicieron al emisor). */
@Serializable
data class ReceivedDocument(
    val id: String, val accessKey: String, val type: String, val supplierId: String, val supplierName: String,
    val number: String, val issueDate: String, val total: Double, val supportCode: String,
)

@Serializable
data class ImportPurchaseRequest(val issuerId: String, val xml: String? = null, val accessKey: String? = null)

@Serializable
data class ImportedPurchase(val imported: Boolean, val number: String? = null, val supplier: String? = null)

@Serializable
data class ImportResult(val created: Int = 0, val updated: Int = 0, val errors: List<String> = emptyList())

@Serializable
data class Taxpayer(val legalName: String, val tradeName: String? = null, val address: String? = null, val status: String? = null)
