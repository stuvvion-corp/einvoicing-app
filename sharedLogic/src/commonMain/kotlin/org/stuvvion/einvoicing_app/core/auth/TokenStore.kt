package org.stuvvion.einvoicing_app.core.auth

import org.stuvvion.einvoicing_app.core.http.ApiJson
import org.stuvvion.einvoicing_app.core.storage.SecureStorage

class TokenStore(private val storage: SecureStorage) {
    fun load(): AuthTokens? =
        storage.get(KEY)?.let { runCatching { ApiJson.decodeFromString<AuthTokens>(it) }.getOrNull() }

    fun save(tokens: AuthTokens) = storage.put(KEY, ApiJson.encodeToString(AuthTokens.serializer(), tokens))

    fun clear() = storage.remove(KEY)

    private companion object { const val KEY = "auth.tokens" }
}
