package org.stuvvion.einvoicing_app

import org.stuvvion.einvoicing_app.core.config.AppEnvironment
import org.stuvvion.einvoicing_app.core.config.EnvironmentConfig
import org.stuvvion.einvoicing_app.core.storage.KeychainSecureStorage
import org.stuvvion.einvoicing_app.di.AppContainer
import org.stuvvion.einvoicing_app.facade.SessionFacade

/** Entry point for SwiftUI: `IosSessionKt.createIosSession(...)`. Tokens are stored in the Keychain. */
fun createIosSession(authBaseUrl: String, apiBaseUrl: String, environment: String): SessionFacade = AppContainer(
    config = EnvironmentConfig(AppEnvironment.parse(environment), authBaseUrl, apiBaseUrl),
    secureStorage = KeychainSecureStorage(),
).facade
