package org.stuvvion.einvoicing_app.platform

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import org.stuvvion.einvoicing_app.features.sri.SriPage

/** Navegador del sistema dentro de la app, sin las cookies de consultas anteriores. [onReady] se llama una vez. */
@Composable
expect fun SriWebView(url: String, modifier: Modifier, onReady: (SriPage) -> Unit)
