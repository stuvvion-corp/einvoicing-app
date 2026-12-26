# Extensión «Consultar SRI»

Trae a e-Invoice los comprobantes recibidos usando la sesión de SRI en línea de la persona, en su propio navegador.

## Instalar (Chrome o Edge)
1. Abrir `chrome://extensions` y activar **Modo de desarrollador**.
2. **Cargar descomprimida** y elegir esta carpeta.
3. Pulsar el icono de la extensión y guardar el RUC y la clave del SRI (una sola vez).

En e-Invoice → Compras recibidas, elegir emisor y mes y pulsar **Consultar en el SRI**.

## Qué hace y qué no
- Llena el formulario de ingreso, elige el mes y pulsa «Consultar»; devuelve a e-Invoice solo las claves de acceso.
- No resuelve ni evita el reCAPTCHA: corre en el navegador como siempre y, si muestra un reto, lo resuelve la persona.
- La clave queda en el almacenamiento local de la extensión, sin cifrar. No llega a los servidores de STUVVION.
- Un solo intento de ingreso por consulta, para no bloquear la cuenta.
- Si el SRI cambia sus páginas hay que actualizar `sri.js`.
