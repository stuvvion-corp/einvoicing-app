package org.stuvvion.einvoicing_app.platform

import androidx.compose.runtime.Composable

/** Un archivo elegido por la persona. */
class PickedFile(val name: String, val bytes: ByteArray)

/**
 * Selector de archivos del sistema. [extensions] sin punto ("p12"); vacío = cualquiera. Al cancelar no se llama a [onPicked].
 * La función devuelta abre el selector.
 */
@Composable
expect fun rememberFilePicker(extensions: List<String>, onPicked: (PickedFile) -> Unit): () -> Unit

/** Muestra un texto (HTML o XML) con el visor del sistema, desde donde se imprime, guarda o comparte. Parámetros: nombre del archivo y contenido. */
@Composable
expect fun rememberDocumentViewer(): (name: String, content: String) -> Unit

/** Guarda un archivo binario (el RIDE en PDF) donde elija la persona. */
@Composable
expect fun rememberFileSaver(): (name: String, bytes: ByteArray) -> Unit
