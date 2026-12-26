package org.stuvvion.einvoicing_app.features.sri

import kotlinx.coroutines.delay
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import org.stuvvion.einvoicing_app.core.storage.SecureStorage

/** Clave de SRI en línea de un RUC, guardada solo en el almacén seguro del dispositivo. */
class SriCredential(val password: String, val additionalId: String = "")

class SriCredentials(private val storage: SecureStorage) {
    fun get(ruc: String): SriCredential? = storage.get(key(ruc))?.let { SriCredential(it, storage.get(key(ruc) + ".ci").orEmpty()) }
    fun save(ruc: String, credential: SriCredential) {
        storage.put(key(ruc), credential.password)
        storage.put(key(ruc) + ".ci", credential.additionalId)
    }
    fun forget(ruc: String) {
        storage.remove(key(ruc))
        storage.remove(key(ruc) + ".ci")
    }
    private fun key(ruc: String) = "sri.$ruc"
}

/** Página web abierta por la app: solo necesita evaluar un script y devolver el texto que resulte. */
interface SriPage {
    suspend fun eval(script: String): String?
}

sealed interface SriResult {
    class Keys(val accessKeys: List<String>) : SriResult
    /** `code`: login, layout, timeout, o el mensaje que mostró el SRI. */
    class Failed(val code: String) : SriResult
}

object SriConsult {
    const val ORIGIN = "https://srienlinea.sri.gob.ec"
    const val START_URL = "$ORIGIN/sri-en-linea/contribuyente/perfil"

    /**
     * Recorre SRI en línea dentro de [page] como lo haría la persona. El reCAPTCHA del SRI corre en esa página como
     * siempre; si muestra un reto, la persona lo resuelve ahí.
     */
    suspend fun run(page: SriPage, ruc: String, year: Int, month: Int, credential: SriCredential, run: String, origin: String = ORIGIN): SriResult {
        val script = script(ruc, year, month, credential, run, origin)
        repeat(ATTEMPTS) {
            val outcome = page.eval(script)
            if (!outcome.isNullOrEmpty()) return parse(outcome)
            delay(PERIOD_MS)
        }
        return SriResult.Failed("timeout")
    }

    /** Inyecta una vez por página el mismo script de la extensión y devuelve el resultado cuando lo hay. */
    internal fun script(ruc: String, year: Int, month: Int, credential: SriCredential, run: String, origin: String): String {
        val job = buildJsonObject {
            put("ruc", ruc)
            put("year", year)
            put("month", month)
            put("credential", buildJsonObject { put("password", credential.password); put("extra", credential.additionalId) })
        }
        return """
(function () {
    // La clave solo se entrega a la página del SRI, ya cargada.
    if (window.location.origin !== ${JsonPrimitive(origin)} || document.readyState !== 'complete') return '';
    if (!window.__stuvvion) {
        var state = window.__stuvvion = { result: '' };
        var key = 'stuvvion.sri.' + ${JsonPrimitive(run)};
        var chrome = { runtime: { sendMessage: function (message) {
            if (message.type === 'job') {
                return Promise.resolve(Object.assign($job, {
                    submitted: !!sessionStorage.getItem(key + '.submitted'), redirects: Number(sessionStorage.getItem(key + '.redirects') || 0),
                }));
            }
            if (message.type === 'submitted') sessionStorage.setItem(key + '.submitted', '1');
            if (message.type === 'redirected') sessionStorage.setItem(key + '.redirects', String(Number(sessionStorage.getItem(key + '.redirects') || 0) + 1));
            if (message.type === 'done') state.result = JSON.stringify({ keys: message.keys });
            if (message.type === 'failed') state.result = JSON.stringify({ error: message.message });
            return Promise.resolve(true);
        } } };
$SRI_SCRIPT
    }
    return window.__stuvvion.result;
})()
"""
    }

    internal fun parse(outcome: String): SriResult = runCatching {
        val json = Json.parseToJsonElement(outcome).jsonObject
        json["error"]?.let { SriResult.Failed(it.jsonPrimitive.contentOrNull ?: "layout") }
            ?: SriResult.Keys(json.getValue("keys").jsonArray.map { it.jsonPrimitive.content }.filter { k -> k.length == 49 && k.all(Char::isDigit) })
    }.getOrElse { SriResult.Failed("layout") }

    private const val PERIOD_MS = 700L
    private const val ATTEMPTS = 430 // unos cinco minutos: deja tiempo para resolver un reto del reCAPTCHA
}
