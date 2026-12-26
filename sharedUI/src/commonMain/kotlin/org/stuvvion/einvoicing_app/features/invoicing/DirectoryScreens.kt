package org.stuvvion.einvoicing_app.features.invoicing

import org.stuvvion.einvoicing_app.core.i18n.tr
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import org.stuvvion.einvoicing_app.core.money.Decimal
import org.stuvvion.einvoicing_app.di.AppContainer
import org.stuvvion.einvoicing_app.platform.PickedFile
import org.stuvvion.einvoicing_app.platform.rememberFilePicker
import org.stuvvion.einvoicing_app.ui.ConfirmDialog
import org.stuvvion.einvoicing_app.ui.FormDialog
import org.stuvvion.einvoicing_app.ui.GlassCard
import org.stuvvion.einvoicing_app.ui.GlassRow
import org.stuvvion.einvoicing_app.ui.InfoRow
import org.stuvvion.einvoicing_app.ui.Picker
import org.stuvvion.einvoicing_app.ui.Screen
import org.stuvvion.einvoicing_app.ui.SectionTitle
import org.stuvvion.einvoicing_app.ui.StateBox
import org.stuvvion.einvoicing_app.ui.StatusChip
import org.stuvvion.einvoicing_app.ui.day
import org.stuvvion.einvoicing_app.ui.errorOrNull
import org.stuvvion.einvoicing_app.ui.money
import org.stuvvion.einvoicing_app.ui.rememberLoader

private val CONTACT_KINDS get() = linkedMapOf("CUSTOMER" to tr("Cliente", "Customer"), "SUPPLIER" to tr("Proveedor", "Supplier"), "BOTH" to tr("Cliente y proveedor", "Customer and supplier"))
private val ITEM_KINDS get() = linkedMapOf("PRODUCT" to tr("Producto", "Product"), "SERVICE" to tr("Servicio", "Service"))
private val CODE3 = Regex("""\d{3}""")

/** Contactos (`/contacts`): búsqueda, alta, edición y baja. */
@Composable
fun ContactsScreen(container: AppContainer) {
    val api = container.invoicing
    var q by remember { mutableStateOf("") }
    var query by remember { mutableStateOf<String?>(null) }
    var offset by remember { mutableStateOf(0) }
    val page = rememberLoader(query to offset) { api.contacts(query, 25, offset) }
    var editing by remember { mutableStateOf<Contact?>(null) }
    var creating by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf<Contact?>(null) }

    Screen(tr("Contactos", "Contacts"), page.data?.let { tr("${it.total} registrados", "${it.total} registered") }, actions = {
        OutlinedTextField(q, { q = it }, label = { Text(tr("Nombre o identificación", "Name or ID number")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = { query = q.trim().ifBlank { null }; offset = 0 }) { Text(tr("Buscar", "Search")) }
            OutlinedButton(onClick = { creating = true }) { Text(tr("Nuevo contacto", "New contact")) }
        }
        ImportButtons(container, "contacts", onImported = { page.reload() })
    }) {
        val data = page.data
        StateBox(page.loading, page.error, empty = data?.items?.isEmpty() == true, onRetry = { page.reload() }) {
            GlassCard(Modifier.fillMaxWidth()) {
                data?.items.orEmpty().forEach { c ->
                    GlassRow(c.legalName, "${BuyerIdTypes.LABELS[c.idType] ?: c.idType} ${c.identification} · ${CONTACT_KINDS[c.kind] ?: c.kind}", onClick = { editing = c })
                }
            }
            Pager(offset, data?.total, onOffset = { offset = it })
        }
    }

    if (creating || editing != null) {
        val c = editing
        ContactForm(container, c, onDismiss = { creating = false; editing = null }, onDelete = c?.let { { deleting = it; editing = null } }) { r ->
            (if (c == null) api.createContact(r).errorOrNull() else api.updateContact(c.id, r).errorOrNull()).also { if (it == null) page.reload() }
        }
    }
    deleting?.let { c ->
        ConfirmDialog(tr("Eliminar contacto", "Delete contact"), tr("Se eliminará ${c.legalName}. Los comprobantes ya emitidos no cambian.", "${c.legalName} will be deleted. Documents already issued do not change."), tr("Eliminar", "Delete"), onDismiss = { deleting = null }) {
            api.deleteContact(c.id).errorOrNull().also { if (it == null) page.reload() }
        }
    }
}

@Composable
private fun ContactForm(container: AppContainer, c: Contact?, onDismiss: () -> Unit, onDelete: (() -> Unit)?, save: suspend (ContactRequest) -> String?) {
    var kind by remember { mutableStateOf(c?.kind ?: "CUSTOMER") }
    var idType by remember { mutableStateOf(c?.idType ?: "05") }
    var identification by remember { mutableStateOf(c?.identification.orEmpty()) }
    var legalName by remember { mutableStateOf(c?.legalName.orEmpty()) }
    var tradeName by remember { mutableStateOf(c?.tradeName.orEmpty()) }
    var email by remember { mutableStateOf(c?.email.orEmpty()) }
    var phone by remember { mutableStateOf(c?.phone.orEmpty()) }
    var address by remember { mutableStateOf(c?.address.orEmpty()) }
    val valid = identification.isNotBlank() && legalName.isNotBlank() && (email.isBlank() || '@' in email)
    FormDialog(if (c == null) tr("Nuevo contacto", "New contact") else tr("Editar contacto", "Edit contact"), tr("Guardar", "Save"), valid, onDismiss, submit = {
        save(ContactRequest(kind, idType, identification.trim(), legalName.trim(), tradeName.trim().ifBlank { null }, email.trim().ifBlank { null },
            phone.trim().ifBlank { null }, address.trim().ifBlank { null }))
    }) {
        Picker(tr("Tipo de contacto", "Contact type"), CONTACT_KINDS.keys.toList(), kind, { CONTACT_KINDS.getValue(it) }, { kind = it ?: "CUSTOMER" })
        Picker(tr("Tipo de identificación", "ID type"), BuyerIdTypes.LABELS.keys.toList(), idType, { BuyerIdTypes.LABELS.getValue(it) }, { idType = it ?: "05" })
        OutlinedTextField(identification, { identification = it.trim(); idType = idTypeFor(identification, idType) }, label = { Text(tr("Cédula o RUC", "National ID or RUC")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
        TaxpayerAutofill(container, identification, skip = c?.identification) { t ->
            legalName = t.legalName; tradeName = t.tradeName ?: tradeName; address = t.address ?: address
        }
        OutlinedTextField(legalName, { legalName = it }, label = { Text(tr("Razón social", "Legal name")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(tradeName, { tradeName = it }, label = { Text(tr("Nombre comercial", "Trade name")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(email, { email = it.trim() }, label = { Text(tr("Correo", "Email")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(phone, { phone = it }, label = { Text(tr("Teléfono", "Phone")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(address, { address = it }, label = { Text(tr("Dirección", "Address")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
        if (onDelete != null) TextButton(onClick = onDelete) { Text(tr("Eliminar contacto", "Delete contact"), color = MaterialTheme.colorScheme.error) }
    }
}

/** Catálogo de productos y servicios (`/catalog`). */
@Composable
fun CatalogScreen(container: AppContainer) {
    val api = container.invoicing
    var q by remember { mutableStateOf("") }
    var query by remember { mutableStateOf<String?>(null) }
    var offset by remember { mutableStateOf(0) }
    val page = rememberLoader(query to offset) { api.catalog(query, 25, offset) }
    var editing by remember { mutableStateOf<CatalogItem?>(null) }
    var creating by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf<CatalogItem?>(null) }

    Screen(tr("Catálogo", "Catalog"), page.data?.let { tr("${it.total} ítems", "${it.total} items") }, actions = {
        OutlinedTextField(q, { q = it }, label = { Text(tr("Código o nombre", "Code or name")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = { query = q.trim().ifBlank { null }; offset = 0 }) { Text(tr("Buscar", "Search")) }
            OutlinedButton(onClick = { creating = true }) { Text(tr("Nuevo ítem", "New item")) }
        }
        ImportButtons(container, "catalog", onImported = { page.reload() })
    }) {
        val data = page.data
        StateBox(page.loading, page.error, empty = data?.items?.isEmpty() == true, onRetry = { page.reload() }) {
            GlassCard(Modifier.fillMaxWidth()) {
                data?.items.orEmpty().forEach { i ->
                    GlassRow(i.name, tr("${i.code} · ${ITEM_KINDS[i.kind] ?: i.kind} · IVA ${VatRate.parse(i.vatRate)?.label ?: i.vatRate}", "${i.code} · ${ITEM_KINDS[i.kind] ?: i.kind} · VAT ${VatRate.parse(i.vatRate)?.label ?: i.vatRate}"),
                        trailing = { Text(money(i.unitPrice)) }, onClick = { editing = i })
                }
            }
            Pager(offset, data?.total, onOffset = { offset = it })
        }
    }

    if (creating || editing != null) {
        val item = editing
        var code by remember { mutableStateOf(item?.code.orEmpty()) }
        var name by remember { mutableStateOf(item?.name.orEmpty()) }
        var kind by remember { mutableStateOf(item?.kind ?: "PRODUCT") }
        var price by remember { mutableStateOf(item?.unitPrice ?: "") }
        var vat by remember { mutableStateOf(VatRate.parse(item?.vatRate ?: "") ?: VatRate.FIFTEEN) }
        val valid = (item == null || code.isNotBlank()) && name.isNotBlank() && (Decimal.parse(price)?.let { it >= Decimal.ZERO } == true)
        FormDialog(if (item == null) tr("Nuevo ítem", "New item") else tr("Editar ítem", "Edit item"), tr("Guardar", "Save"), valid, onDismiss = { creating = false; editing = null }, submit = {
            val r = CatalogRequest(code.trim(), name.trim(), kind, price.trim(), vat.name, companyName = if (item == null) container.organizationName() else null)
            (if (item == null) api.createCatalogItem(r).errorOrNull() else api.updateCatalogItem(item.id, r).errorOrNull()).also { if (it == null) page.reload() }
        }) {
            OutlinedTextField(code, { code = it.take(25) }, label = { Text(if (item == null) tr("Código (vacío: automático)", "Code (empty: automatic)") else tr("Código", "Code")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(name, { name = it.take(300) }, label = { Text(tr("Nombre", "Name")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Picker(tr("Tipo", "Type"), ITEM_KINDS.keys.toList(), kind, { ITEM_KINDS.getValue(it) }, { kind = it ?: "PRODUCT" })
            OutlinedTextField(price, { price = it.trim() }, label = { Text(tr("Precio unitario (sin IVA)", "Unit price (before VAT)")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Picker("IVA", VatRate.entries, vat, { it.label }, { vat = it ?: VatRate.FIFTEEN })
            if (item != null) TextButton(onClick = { deleting = item; editing = null }) { Text(tr("Eliminar ítem", "Delete item"), color = MaterialTheme.colorScheme.error) }
        }
    }
    deleting?.let { i ->
        ConfirmDialog(tr("Eliminar ítem", "Delete item"), tr("Se eliminará ${i.name} del catálogo.", "${i.name} will be removed from the catalog."), tr("Eliminar", "Delete"), onDismiss = { deleting = null }) {
            api.deleteCatalogItem(i.id).errorOrNull().also { if (it == null) page.reload() }
        }
    }
}

/**
 * Emisores, establecimientos, puntos de emisión y estado del certificado. Crear requiere OWNER (el backend lo exige).
 * La carga del certificado .p12 se hace desde la web (formulario multipart).
 */
@Composable
fun IssuersScreen(container: AppContainer, isOwner: Boolean) {
    val api = container.invoicing
    val issuers = rememberLoader(Unit) { api.issuers() }
    var selected by remember { mutableStateOf<Issuer?>(null) }
    var creating by remember { mutableStateOf(false) }

    Screen(tr("Emisores", "Issuers"), tr("Datos tributarios y firma electrónica", "Tax details and electronic signature"), actions = {
        if (isOwner) OutlinedButton(onClick = { creating = true }) { Text(tr("Nuevo emisor", "New issuer")) }
    }) {
        StateBox(issuers.loading, issuers.error, empty = issuers.data?.isEmpty() == true, emptyText = tr("Sin emisores registrados", "No issuers yet"), onRetry = { issuers.reload() }) {
            GlassCard(Modifier.fillMaxWidth()) {
                issuers.data.orEmpty().forEach { i ->
                    GlassRow(i.legalName, "${i.taxId} · ${if (i.environment == 2) tr("Producción", "Production") else tr("Pruebas", "Test")}",
                        trailing = { Text(if (i.hasCertificate) tr("Firma ✓", "Signature ✓") else tr("Sin firma", "No signature"), color = if (i.hasCertificate) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.error) },
                        onClick = { selected = if (selected?.id == i.id) null else i })
                }
            }
            selected?.let { s -> IssuerDetail(container, issuers.data.orEmpty().firstOrNull { it.id == s.id } ?: s, isOwner, onChanged = { issuers.reload() }) }
        }
    }

    if (creating) {
        var taxId by remember { mutableStateOf("") }
        var legalName by remember { mutableStateOf("") }
        var tradeName by remember { mutableStateOf("") }
        var address by remember { mutableStateOf("") }
        var accounting by remember { mutableStateOf(false) }
        var rimpe by remember { mutableStateOf("") }
        FormDialog(tr("Nuevo emisor", "New issuer"), tr("Crear", "Create"), taxId.length == 13 && legalName.isNotBlank() && address.isNotBlank(), onDismiss = { creating = false }, submit = {
            api.createIssuer(CreateIssuerRequest(taxId = taxId, legalName = legalName.trim(), tradeName = tradeName.trim().ifBlank { null },
                matrixAddress = address.trim(), accountingRequired = accounting, rimpeLegend = rimpe.trim().ifBlank { null }))
                .errorOrNull().also { if (it == null) issuers.reload() }
        }) {
            OutlinedTextField(taxId, { taxId = it.filter(Char::isDigit).take(13) }, label = { Text("RUC") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(legalName, { legalName = it }, label = { Text(tr("Razón social", "Legal name")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(tradeName, { tradeName = it }, label = { Text(tr("Nombre comercial", "Trade name")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(address, { address = it }, label = { Text(tr("Dirección matriz", "Head office address")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(rimpe, { rimpe = it }, label = { Text(tr("Leyenda RIMPE (si aplica)", "RIMPE legend (if it applies)")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(false to tr("No obligado a contabilidad", "Not required to keep accounts"), true to tr("Obligado a contabilidad", "Required to keep accounts")).forEach { (v, label) ->
                    if (accounting == v) Button(onClick = {}) { Text(label) } else OutlinedButton(onClick = { accounting = v }) { Text(label) }
                }
            }
            Text(tr("Se crea en ambiente de pruebas.", "It is created in the test environment."), style = MaterialTheme.typography.bodySmall)
        }
    }
}

@Composable
private fun IssuerDetail(container: AppContainer, issuer: Issuer, isOwner: Boolean, onChanged: () -> Unit) {
    val api = container.invoicing
    val establishments = rememberLoader(issuer.id) { api.establishments(issuer.id) }
    val points = rememberLoader(issuer.id) { api.emissionPoints(issuer.id) }
    val cert = rememberLoader(issuer) { if (issuer.hasCertificate) api.certificate(issuer.id) else null }
    var newCertificate by remember { mutableStateOf(false) }
    var newEstablishment by remember { mutableStateOf(false) }
    var newPointFor by remember { mutableStateOf<Establishment?>(null) }
    var switching by remember { mutableStateOf(false) }
    val production = issuer.environment == 2

    SectionTitle(tr("Certificado de firma", "Signing certificate"))
    GlassCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            val c = cert.data
            when {
                !issuer.hasCertificate -> Text(if (isOwner) tr("Sin certificado. Cargue el archivo .p12 para poder emitir.", "No certificate. Upload the .p12 file to be able to issue.") else tr("Sin certificado. Un propietario debe cargarlo.", "No certificate. An owner must upload it."), color = MaterialTheme.colorScheme.error)
                c != null -> {
                    InfoRow(tr("Titular", "Holder"), c.subject)
                    InfoRow(tr("Vigencia", "Validity"), "${day(c.notBefore)} → ${day(c.notAfter)}")
                    InfoRow(tr("Días para vencer", "Days until expiry"), c.daysToExpiry.toString())
                    if (c.expiringSoon) Text(tr("El certificado vence pronto.", "The certificate expires soon."), color = MaterialTheme.colorScheme.error)
                }
                else -> cert.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        }
    }
    if (isOwner) OutlinedButton(onClick = { newCertificate = true }) { Text(if (issuer.hasCertificate) tr("Reemplazar certificado", "Replace certificate") else tr("Cargar certificado", "Upload certificate")) }
    if (isOwner && (production || issuer.hasCertificate)) OutlinedButton(onClick = { switching = true }) { Text(if (production) tr("Volver a pruebas", "Back to test") else tr("Pasar a producción", "Switch to production")) }
    if (switching) ConfirmDialog(
        if (production) tr("Volver a pruebas", "Back to test") else tr("Pasar a producción", "Switch to production"),
        if (production) tr("Los comprobantes nuevos se emitirán en pruebas y no tendrán validez tributaria.", "New documents will be issued in test and will have no tax validity.")
        else tr("Desde ahora los comprobantes tendrán validez tributaria ante el SRI. Antes, el RUC debe estar habilitado para producción en el SRI.", "From now on documents will be legally valid with SRI. The RUC must first be enabled for production at SRI."),
        tr("Confirmar", "Confirm"), onDismiss = { switching = false },
    ) {
        val error = api.setIssuerEnvironment(issuer.id, if (production) 1 else 2).errorOrNull()
        if (error == null) onChanged()
        error
    }
    SectionTitle(tr("Establecimientos y puntos de emisión", "Establishments and issuing points"))
    StateBox(establishments.loading, establishments.error, empty = establishments.data?.isEmpty() == true, onRetry = { establishments.reload() }) {
        GlassCard(Modifier.fillMaxWidth()) {
            establishments.data.orEmpty().forEach { e ->
                val ps = points.data.orEmpty().filter { it.establishmentId == e.id }
                GlassRow("${e.code} · ${e.address}", ps.joinToString { it.label }.ifEmpty { tr("Sin puntos de emisión", "No issuing points") },
                    trailing = { if (!e.active) StatusChip("INACTIVE", tr("Inactivo", "Inactive")) },
                    onClick = if (isOwner) ({ newPointFor = e }) else null)
            }
        }
    }
    if (isOwner) OutlinedButton(onClick = { newEstablishment = true }) { Text(tr("Nuevo establecimiento", "New establishment")) }

    if (newCertificate) {
        var file by remember { mutableStateOf<PickedFile?>(null) }
        var password by remember { mutableStateOf("") }
        val pick = rememberFilePicker(listOf("p12", "pfx")) { file = it }
        FormDialog(tr("Certificado de firma", "Signing certificate"), tr("Cargar", "Upload"), file != null && password.isNotEmpty(), onDismiss = { newCertificate = false }, submit = {
            api.uploadCertificate(issuer.id, file!!.bytes, password).errorOrNull().also { if (it == null) { cert.reload(); onChanged() } }
        }) {
            OutlinedButton(onClick = pick) { Text(file?.name ?: tr("Elegir archivo .p12", "Choose .p12 file")) }
            OutlinedTextField(password, { password = it }, label = { Text(tr("Contraseña del certificado", "Certificate password")) }, singleLine = true, visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password), modifier = Modifier.fillMaxWidth())
            Text(tr("La contraseña se envía una sola vez y la app no la guarda.", "The password is sent once and the app does not store it."), style = MaterialTheme.typography.bodySmall)
        }
    }
    if (newEstablishment) {
        var code by remember { mutableStateOf("") }
        var address by remember { mutableStateOf("") }
        FormDialog(tr("Nuevo establecimiento", "New establishment"), tr("Crear", "Create"), CODE3.matches(code) && address.isNotBlank(), onDismiss = { newEstablishment = false }, submit = {
            api.createEstablishment(issuer.id, CreateEstablishmentRequest(code, address.trim())).errorOrNull().also { if (it == null) establishments.reload() }
        }) {
            OutlinedTextField(code, { code = it.filter(Char::isDigit).take(3) }, label = { Text(tr("Código (001)", "Code (001)")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(address, { address = it }, label = { Text(tr("Dirección", "Address")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
        }
    }
    newPointFor?.let { e ->
        var code by remember { mutableStateOf("") }
        FormDialog(tr("Nuevo punto de emisión en ${e.code}", "New issuing point in ${e.code}"), tr("Crear", "Create"), code.isEmpty() || CODE3.matches(code), onDismiss = { newPointFor = null }, submit = {
            api.createEmissionPoint(issuer.id, e.id, CreateEmissionPointRequest(code.ifEmpty { null })).errorOrNull().also { if (it == null) points.reload() }
        }) {
            OutlinedTextField(code, { code = it.filter(Char::isDigit).take(3) }, label = { Text(tr("Código (vacío: el siguiente)", "Code (empty: the next one)")) }, singleLine = true, modifier = Modifier.fillMaxWidth())
        }
    }
}

@Composable
internal fun Pager(offset: Int, total: Long?, limit: Int = 25, onOffset: (Int) -> Unit) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        if (offset > 0) TextButton(onClick = { onOffset(maxOf(0, offset - limit)) }) { Text(tr("Anterior", "Previous")) }
        if (total != null && offset + limit < total) TextButton(onClick = { onOffset(offset + limit) }) { Text(tr("Siguiente", "Next")) }
    }
}
