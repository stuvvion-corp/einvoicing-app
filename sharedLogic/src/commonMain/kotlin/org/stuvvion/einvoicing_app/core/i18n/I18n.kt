package org.stuvvion.einvoicing_app.core.i18n

/** Idioma de la interfaz. Cada app lo fija al arrancar; español por defecto. */
object I18n {
    var spanish: Boolean = true
}

fun tr(es: String, en: String): String = if (I18n.spanish) es else en
