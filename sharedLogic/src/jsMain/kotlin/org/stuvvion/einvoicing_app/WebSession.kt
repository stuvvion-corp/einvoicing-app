package org.stuvvion.einvoicing_app

import kotlin.js.JsExport
import org.stuvvion.einvoicing_app.core.config.AppEnvironment
import org.stuvvion.einvoicing_app.core.config.EnvironmentConfig
import org.stuvvion.einvoicing_app.core.storage.WebSessionStorage
import org.stuvvion.einvoicing_app.di.AppContainer
import org.stuvvion.einvoicing_app.facade.SessionFacade

/** Entry point for React. Tokens live in the tab's sessionStorage: a reload keeps the session, 30 min without activity ends it. */
@JsExport
fun createWebSession(authBaseUrl: String, apiBaseUrl: String, environment: String): SessionFacade = AppContainer(
    config = EnvironmentConfig(AppEnvironment.parse(environment), authBaseUrl, apiBaseUrl),
    secureStorage = WebSessionStorage(),
).facade
