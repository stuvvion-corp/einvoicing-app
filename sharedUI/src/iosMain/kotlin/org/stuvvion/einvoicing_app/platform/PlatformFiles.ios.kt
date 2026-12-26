@file:OptIn(ExperimentalForeignApi::class, kotlinx.cinterop.BetaInteropApi::class)

package org.stuvvion.einvoicing_app.platform

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import kotlinx.cinterop.ExperimentalForeignApi
import kotlinx.cinterop.addressOf
import kotlinx.cinterop.usePinned
import platform.Foundation.NSData
import platform.Foundation.NSString
import platform.Foundation.NSTemporaryDirectory
import platform.Foundation.NSURL
import platform.Foundation.NSUTF8StringEncoding
import platform.Foundation.create
import platform.Foundation.dataWithContentsOfURL
import platform.Foundation.writeToFile
import platform.QuickLook.QLPreviewController
import platform.QuickLook.QLPreviewControllerDataSourceProtocol
import platform.QuickLook.QLPreviewItemProtocol
import platform.UIKit.UIApplication
import platform.UIKit.UIDocumentPickerDelegateProtocol
import platform.UIKit.UIDocumentPickerViewController
import platform.UIKit.UIViewController
import platform.UIKit.UIWindow
import platform.UIKit.UIWindowScene
import platform.UniformTypeIdentifiers.UTType
import platform.UniformTypeIdentifiers.UTTypeItem
import platform.darwin.NSInteger
import platform.darwin.NSObject
import platform.posix.memcpy

@Composable
actual fun rememberFilePicker(extensions: List<String>, onPicked: (PickedFile) -> Unit): () -> Unit {
    val current by rememberUpdatedState(onPicked)
    val delegate = remember { PickerDelegate { current(it) } } // UIKit no retiene el delegado
    return {
        val types = extensions.mapNotNull { UTType.typeWithFilenameExtension(it) }.ifEmpty { listOf(UTTypeItem) }
        val picker = UIDocumentPickerViewController(forOpeningContentTypes = types, asCopy = true)
        picker.delegate = delegate
        topController()?.presentViewController(picker, animated = true, completion = null)
    }
}

private class PickerDelegate(private val onPicked: (PickedFile) -> Unit) : NSObject(), UIDocumentPickerDelegateProtocol {
    override fun documentPicker(controller: UIDocumentPickerViewController, didPickDocumentsAtURLs: List<*>) {
        val url = didPickDocumentsAtURLs.firstOrNull() as? NSURL ?: return
        val data = NSData.dataWithContentsOfURL(url) ?: return
        onPicked(PickedFile(url.lastPathComponent ?: "archivo", data.toByteArray()))
    }
}

private fun NSData.toByteArray(): ByteArray = ByteArray(length.toInt()).also { out ->
    if (out.isNotEmpty()) out.usePinned { memcpy(it.addressOf(0), bytes, length) }
}

/** Quick Look muestra el PDF y permite guardarlo en Archivos o compartirlo. */
@Composable
actual fun rememberFileSaver(): (name: String, bytes: ByteArray) -> Unit {
    val source = remember { PreviewSource() }
    return { name, bytes ->
        val path = NSTemporaryDirectory() + name
        if (bytes.isNotEmpty()) {
            bytes.usePinned { NSData.create(bytes = it.addressOf(0), length = bytes.size.toULong()) }.writeToFile(path, atomically = true)
            source.url = NSURL.fileURLWithPath(path)
            val preview = QLPreviewController()
            preview.dataSource = source
            topController()?.presentViewController(preview, animated = true, completion = null)
        }
    }
}

/** Vista previa de iOS (Quick Look): permite imprimir, guardar en Archivos y compartir, en iPhone y iPad. */
@Composable
actual fun rememberDocumentViewer(): (name: String, content: String) -> Unit {
    val source = remember { PreviewSource() } // UIKit no retiene la fuente de datos
    return { name, content ->
        val path = NSTemporaryDirectory() + name
        @Suppress("CAST_NEVER_SUCCEEDS")
        (content as NSString).writeToFile(path, atomically = true, encoding = NSUTF8StringEncoding, error = null)
        source.url = NSURL.fileURLWithPath(path)
        val preview = QLPreviewController()
        preview.dataSource = source
        topController()?.presentViewController(preview, animated = true, completion = null)
    }
}

private class PreviewSource : NSObject(), QLPreviewControllerDataSourceProtocol {
    var url: NSURL? = null
    override fun numberOfPreviewItemsInPreviewController(controller: QLPreviewController): NSInteger = if (url == null) 0 else 1
    override fun previewController(controller: QLPreviewController, previewItemAtIndex: NSInteger): QLPreviewItemProtocol = url as QLPreviewItemProtocol
}

/** Pantalla visible más arriba: un diálogo abierto ya ocupa la raíz. */
private fun topController(): UIViewController? {
    val windows = UIApplication.sharedApplication.connectedScenes.filterIsInstance<UIWindowScene>().flatMap { it.windows }.filterIsInstance<UIWindow>()
    var top = (windows.firstOrNull { it.isKeyWindow() } ?: windows.firstOrNull())?.rootViewController
    while (true) top = top?.presentedViewController ?: return top
}
