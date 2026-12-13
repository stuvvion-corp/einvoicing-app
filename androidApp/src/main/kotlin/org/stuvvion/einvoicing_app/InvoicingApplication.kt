package org.stuvvion.einvoicing_app

import android.app.Application
import org.stuvvion.einvoicing_app.core.config.AppEnvironment
import org.stuvvion.einvoicing_app.core.config.EnvironmentConfig
import org.stuvvion.einvoicing_app.core.storage.AndroidSecureStorage
import org.stuvvion.einvoicing_app.di.AppContainer

class InvoicingApplication : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(
            config = EnvironmentConfig(
                environment = AppEnvironment.parse(BuildConfig.APP_ENV),
                authBaseUrl = BuildConfig.AUTH_BASE_URL,
                apiBaseUrl = BuildConfig.API_BASE_URL,
            ),
            secureStorage = AndroidSecureStorage(this),
        )
    }
}
