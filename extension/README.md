# Extensión «Consultar SRI»

Trae a e-Invoice los comprobantes recibidos usando la sesión de SRI en línea de la persona, en su propio navegador.

## Instalar
Chrome y derivados usan `consultar-sri.zip`; Firefox usa `consultar-sri-firefox.zip`.

| Navegador | Cómo cargarla |
|---|---|
| Chrome, Brave, Edge, Opera | Abrir `chrome://extensions` (`brave://`, `edge://`, `opera://`), activar **Modo de desarrollador**, **Cargar descomprimida** y elegir esta carpeta. |
| Firefox 128+ | `about:debugging` → **Este Firefox** → **Cargar complemento temporal** y elegir `manifest.json`. Se quita al cerrar; para dejarlo fijo hay que firmarlo en addons.mozilla.org. |
| Safari | No se carga directo: se convierte con `xcrun safari-web-extension-converter` en un Mac y se distribuye como app (no probado). |

`npm run zip:extension -w webApp` genera `consultar-sri-tienda.zip` (para las tiendas) además del ZIP de instalación manual. La política de privacidad que piden las tiendas está en `https://stuvvion.com/privacidad-extension.html`. Tras publicar, poner el enlace en `STORES` de `webApp/src/pages/purchases/extension-dialog.tsx`.

Para que las personas la instalen con un clic hay que publicarla en Chrome Web Store (sirve para Brave y Opera), Edge Add-ons y addons.mozilla.org.

Después de cargar la carpeta:
1. Confirma que la extensión aparece habilitada en `chrome://extensions` y que no muestra errores.
2. En Chrome, abre el menú de Extensiones (icono de pieza de rompecabezas), fija «STUVVION · Consultar SRI» con la chincheta y pulsa su icono.
3. Se abre el formulario «Clave de SRI en línea»: registra RUC, C.I. adicional si aplica y clave, y pulsa Guardar. La ventana de opciones también se puede abrir desde `chrome://extensions` → Detalles → Opciones de extensión.
4. Regresa a e-Invoice y recarga la pestaña.

La carpeta debe ser exactamente `einvoicing-app/extension` (la que contiene `manifest.json`), no la raíz del repositorio. Si estás usando un entorno web distinto de `https://e-invoice.stuvvion.com`, agrega ese origen a `content_scripts[0].matches` en `manifest.json` y vuelve a cargar la extensión desde `chrome://extensions`.

En e-Invoice → Compras recibidas, elegir emisor y mes y pulsar **Consultar** (con la clave de acceso vacía).

## Qué hace y qué no
- Llena el formulario de ingreso, elige el mes y pulsa «Consultar»; devuelve a e-Invoice solo las claves de acceso.
- No resuelve ni evita el reCAPTCHA: corre en el navegador como siempre y, si muestra un reto, lo resuelve la persona.
- La clave queda en el almacenamiento local de la extensión, sin cifrar. No llega a los servidores de STUVVION.
- Un solo intento de ingreso por consulta, para no bloquear la cuenta.
- Si el SRI cambia sus páginas hay que actualizar `sri.js`.

## Apps de escritorio y móvil
No usan la extensión: abren SRI en línea dentro de la app (WebView en Android, WKWebView en iOS, WebKit de JavaFX en escritorio)
y ejecutan este mismo `sri.js`, que se toma al compilar. Un cambio aquí llega a la extensión y a las apps.


## Diagnóstico de instalación en desarrollo
- Manifest V3 usa únicamente `background.service_worker`; no declares `background.scripts` junto con `service_worker`.
- Si el icono no aparece, verifica que la extensión esté habilitada y sin errores en `chrome://extensions`.
- Si el formulario no abre al pulsar el icono, usa Detalles → Opciones de extensión.
- El popup de credenciales es independiente de la aprobación de Chrome Web Store: en modo desarrollador funciona localmente.
