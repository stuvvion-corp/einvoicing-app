package org.stuvvion.einvoicing_app.features.invoicing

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

private val CONTACT_KINDS = linkedMapOf("CUSTOMER" to "Cliente", "SUPPLIER" to "Proveedor", "BOTH" to "Cliente y proveedor")
private val ITEM_KINDS = linkedMapOf("PRODUCT" to "Producto", "SERVICE" to "Servicio")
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

    Screen("Contactos", page.data?.let { "${it.total} registrados" }, actions = {
        OutlinedTextField(q, { q = it }, label = { Text("Nombre o identificación") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = { query = q.trim().ifBlank { null }; offset = 0 }) { Text("Buscar") }
            OutlinedButton(onClick = { creating = true }) { Text("Nuevo contacto") }
        }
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
        ContactForm(c, onDismiss = { creating = false; editing = null }, onDelete = c?.let { { deleting = it; editing = null } }) { r ->
            (if (c == null) api.createContact(r).errorOrNull() else api.updateContact(c.id, r).errorOrNull()).also { if (it == null) page.reload() }
        }
    }
    deleting?.let { c ->
        ConfirmDialog("Eliminar contacto", "Se eliminará ${c.legalName}. Los comprobantes ya emitidos no cambian.", "Eliminar", onDismiss = { deleting = null }) {
            api.deleteContact(c.id).errorOrNull().also { if (it == null) page.reload() }
        }
    }
}

@Composable
private fun ContactForm(c: Contact?, onDismiss: () -> Unit, onDelete: (() -> Unit)?, save: suspend (ContactRequest) -> String?) {
    var kind by remember { mutableStateOf(c?.kind ?: "CUSTOMER") }
    var idType by remember { mutableStateOf(c?.idType ?: "05") }
    var identification by remember { mutableStateOf(c?.identification.orEmpty()) }
    var legalName by remember { mutableStateOf(c?.legalName.orEmpty()) }
    var tradeName by remember { mutableStateOf(c?.tradeName.orEmpty()) }
    var email by remember { mutableStateOf(c?.email.orEmpty()) }
    var phone by remember { mutableStateOf(c?.phone.orEmpty()) }
    var address by remember { mutableStateOf(c?.address.orEmpty()) }
    val valid = identification.isNotBlank() && legalName.isNotBlank() && (email.isBlank() || '@' in email)
    FormDialog(if (c == null) "Nuevo contacto" else "Editar contacto", "Guardar", valid, onDismiss, submit = {
        save(ContactRequest(kind, idType, identification.trim(), legalName.trim(), tradeName.trim().ifBlank { null }, email.trim().ifBlank { null },
            phone.trim().ifBlank { null }, address.trim().ifBlank { null }))
    }) {
        Picker("Tipo de contacto", CONTACT_KINDS.keys.toList(), kind, { CONTACT_KINDS.getValue(it) }, { kind = it ?: "CUSTOMER" })
        Picker("Tipo de identificación", BuyerIdTypes.LABELS.keys.toList(), idType, { BuyerIdTypes.LABELS.getValue(it) }, { idType = it ?: "05" })
        OutlinedTextField(identification, { identification = it.trim() }, label = { Text("Identificación") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(legalName, { legalName = it }, label = { Text("Razón social") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(tradeName, { tradeName = it }, label = { Text("Nombre comercial") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(email, { email = it.trim() }, label = { Text("Correo") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(phone, { phone = it }, label = { Text("Teléfono") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        OutlinedTextField(address, { address = it }, label = { Text("Dirección") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        if (onDelete != null) TextButton(onClick = onDelete) { Text("Eliminar contacto", color = MaterialTheme.colorScheme.error) }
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

    Screen("Catálogo", page.data?.let { "${it.total} ítems" }, actions = {
        OutlinedTextField(q, { q = it }, label = { Text("Código o nombre") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = { query = q.trim().ifBlank { null }; offset = 0 }) { Text("Buscar") }
            OutlinedButton(onClick = { creating = true }) { Text("Nuevo ítem") }
        }
    }) {
        val data = page.data
        StateBox(page.loading, page.error, empty = data?.items?.isEmpty() == true, onRetry = { page.reload() }) {
            GlassCard(Modifier.fillMaxWidth()) {
                data?.items.orEmpty().forEach { i ->
                    GlassRow(i.name, "${i.code} · ${ITEM_KINDS[i.kind] ?: i.kind} · IVA ${VatRate.parse(i.vatRate)?.label ?: i.vatRate}",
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
        val valid = code.isNotBlank() && name.isNotBlank() && (Decimal.parse(price)?.let { it >= Decimal.ZERO } == true)
        FormDialog(if (item == null) "Nuevo ítem" else "Editar ítem", "Guardar", valid, onDismiss = { creating = false; editing = null }, submit = {
            val r = CatalogRequest(code.trim(), name.trim(), kind, price.trim(), vat.name)
            (if (item == null) api.createCatalogItem(r).errorOrNull() else api.updateCatalogItem(item.id, r).errorOrNull()).also { if (it == null) page.reload() }
        }) {
            OutlinedTextField(code, { code = it.take(25) }, label = { Text("Código") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(name, { name = it.take(300) }, label = { Text("Nombre") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Picker("Tipo", ITEM_KINDS.keys.toList(), kind, { ITEM_KINDS.getValue(it) }, { kind = it ?: "PRODUCT" })
            OutlinedTextField(price, { price = it.trim() }, label = { Text("Precio unitario (sin IVA)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Picker("IVA", VatRate.entries, vat, { it.label }, { vat = it ?: VatRate.FIFTEEN })
            if (item != null) TextButton(onClick = { deleting = item; editing = null }) { Text("Eliminar ítem", color = MaterialTheme.colorScheme.error) }
        }
    }
    deleting?.let { i ->
        ConfirmDialog("Eliminar ítem", "Se eliminará ${i.name} del catálogo.", "Eliminar", onDismiss = { deleting = null }) {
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

    Screen("Emisores", "Datos tributarios y firma electrónica", actions = {
        if (isOwner) OutlinedButton(onClick = { creating = true }) { Text("Nuevo emisor") }
    }) {
        StateBox(issuers.loading, issuers.error, empty = issuers.data?.isEmpty() == true, emptyText = "Sin emisores registrados", onRetry = { issuers.reload() }) {
            GlassCard(Modifier.fillMaxWidth()) {
                issuers.data.orEmpty().forEach { i ->
                    GlassRow(i.legalName, "${i.taxId} · ${if (i.environment == 2) "Producción" else "Pruebas"}",
                        trailing = { Text(if (i.hasCertificate) "Firma ✓" else "Sin firma", color = if (i.hasCertificate) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.error) },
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
        FormDialog("Nuevo emisor", "Crear", taxId.length == 13 && legalName.isNotBlank() && address.isNotBlank(), onDismiss = { creating = false }, submit = {
            api.createIssuer(CreateIssuerRequest(taxId = taxId, legalName = legalName.trim(), tradeName = tradeName.trim().ifBlank { null },
                matrixAddress = address.trim(), accountingRequired = accounting, rimpeLegend = rimpe.trim().ifBlank { null }))
                .errorOrNull().also { if (it == null) issuers.reload() }
        }) {
            OutlinedTextField(taxId, { taxId = it.filter(Char::isDigit).take(13) }, label = { Text("RUC") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(legalName, { legalName = it }, label = { Text("Razón social") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(tradeName, { tradeName = it }, label = { Text("Nombre comercial") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(address, { address = it }, label = { Text("Dirección matriz") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(rimpe, { rimpe = it }, label = { Text("Leyenda RIMPE (si aplica)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(false to "No obligado a contabilidad", true to "Obligado a contabilidad").forEach { (v, label) ->
                    if (accounting == v) Button(onClick = {}) { Text(label) } else OutlinedButton(onClick = { accounting = v }) { Text(label) }
                }
            }
            Text("Se crea en ambiente de pruebas.", style = MaterialTheme.typography.bodySmall)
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

    SectionTitle("Certificado de firma")
    GlassCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            val c = cert.data
            when {
                !issuer.hasCertificate -> Text(if (isOwner) "Sin certificado. Cargue el archivo .p12 para poder emitir." else "Sin certificado. Un propietario debe cargarlo.", color = MaterialTheme.colorScheme.error)
                c != null -> {
                    InfoRow("Titular", c.subject)
                    InfoRow("Vigencia", "${day(c.notBefore)} → ${day(c.notAfter)}")
                    InfoRow("Días para vencer", c.daysToExpiry.toString())
                    if (c.expiringSoon) Text("El certificado vence pronto.", color = MaterialTheme.colorScheme.error)
                }
                else -> cert.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            }
        }
    }
    if (isOwner) OutlinedButton(onClick = { newCertificate = true }) { Text(if (issuer.hasCertificate) "Reemplazar certificado" else "Cargar certificado") }
    SectionTitle("Establecimientos y puntos de emisión")
    StateBox(establishments.loading, establishments.error, empty = establishments.data?.isEmpty() == true, onRetry = { establishments.reload() }) {
        GlassCard(Modifier.fillMaxWidth()) {
            establishments.data.orEmpty().forEach { e ->
                val ps = points.data.orEmpty().filter { it.establishmentId == e.id }
                GlassRow("${e.code} · ${e.address}", ps.joinToString { it.label }.ifEmpty { "Sin puntos de emisión" },
                    trailing = { if (!e.active) StatusChip("INACTIVE", "Inactivo") },
                    onClick = if (isOwner) ({ newPointFor = e }) else null)
            }
        }
    }
    if (isOwner) OutlinedButton(onClick = { newEstablishment = true }) { Text("Nuevo establecimiento") }

    if (newCertificate) {
        var file by remember { mutableStateOf<PickedFile?>(null) }
        var password by remember { mutableStateOf("") }
        val pick = rememberFilePicker(listOf("p12", "pfx")) { file = it }
        FormDialog("Certificado de firma", "Cargar", file != null && password.isNotEmpty(), onDismiss = { newCertificate = false }, submit = {
            api.uploadCertificate(issuer.id, file!!.bytes, password).errorOrNull().also { if (it == null) { cert.reload(); onChanged() } }
        }) {
            OutlinedButton(onClick = pick) { Text(file?.name ?: "Elegir archivo .p12") }
            OutlinedTextField(password, { password = it }, label = { Text("Contraseña del certificado") }, singleLine = true, visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password), modifier = Modifier.fillMaxWidth())
            Text("La contraseña se envía una sola vez y la app no la guarda.", style = MaterialTheme.typography.bodySmall)
        }
    }
    if (newEstablishment) {
        var code by remember { mutableStateOf("") }
        var address by remember { mutableStateOf("") }
        FormDialog("Nuevo establecimiento", "Crear", CODE3.matches(code) && address.isNotBlank(), onDismiss = { newEstablishment = false }, submit = {
            api.createEstablishment(issuer.id, CreateEstablishmentRequest(code, address.trim())).errorOrNull().also { if (it == null) establishments.reload() }
        }) {
            OutlinedTextField(code, { code = it.filter(Char::isDigit).take(3) }, label = { Text("Código (001)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(address, { address = it }, label = { Text("Dirección") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        }
    }
    newPointFor?.let { e ->
        var code by remember { mutableStateOf("") }
        FormDialog("Nuevo punto de emisión en ${e.code}", "Crear", CODE3.matches(code), onDismiss = { newPointFor = null }, submit = {
            api.createEmissionPoint(issuer.id, e.id, CreateEmissionPointRequest(code)).errorOrNull().also { if (it == null) points.reload() }
        }) {
            OutlinedTextField(code, { code = it.filter(Char::isDigit).take(3) }, label = { Text("Código (001)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        }
    }
}

@Composable
internal fun Pager(offset: Int, total: Long?, limit: Int = 25, onOffset: (Int) -> Unit) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        if (offset > 0) TextButton(onClick = { onOffset(maxOf(0, offset - limit)) }) { Text("Anterior") }
        if (total != null && offset + limit < total) TextButton(onClick = { onOffset(offset + limit) }) { Text("Siguiente") }
    }
}
