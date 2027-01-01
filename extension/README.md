# Extensión «STUVVION · Sincronizar SRI»

Adaptada de la extensión comprada a terceros, con marca STUVVION y sin su servidor. `background.js`, `sidepanel.js`, `sidepanel.css`,
`content-scripts/` y `sri-capture-total.js` son ese código ya compilado (formateado y modificado); no hay código fuente original.
Lo propio está en `stuvvion.js`, `accounts.*`, `connect.*` y `bridge.js`.

- Sincroniza varios RUC, por meses y tipos, ingresando a SRI en línea en el navegador de la persona. Descarga los XML en un ZIP.
- Los contribuyentes y sus claves se guardan en el navegador. No hay cuentas ni claves de API.
- Entrega las claves de acceso a **Compras recibidas** y atiende «Conectar con extensión» de **Ajustes → SRI**.
- A diferencia del original, no envía peticiones propias al SRI con el reCAPTCHA vacío ni imita el ratón: pulsa «Consultar» en la página y lee la tabla.

## Generar
`node extension/build.mjs` deja en `extension/dist` un ZIP para Chrome Web Store y Edge Add-ons (sirve en Chrome, Brave, Edge) y otro para Firefox.
Para probar sin tienda: descomprimir y «Cargar descomprimida» en `chrome://extensions`.
