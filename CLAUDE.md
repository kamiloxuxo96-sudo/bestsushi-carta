# Carta Bestsushi — instrucciones para Claude

Sitio estático (HTML + JS, sin build) publicado en **bestsushi.cl** con Vercel.
Cada commit a la rama `main` se publica solo en 1–2 minutos. No hay que tocar Vercel.

## Panel de Gaspar (bestsushi.cl/admin/) — lo que manda
- Gaspar maneja desde el panel (con clave): **precio, nombre, descripción, categoría, fotos (varias), opciones para elegir (proteínas, vegetales, salsas, con máximo, obligatorio y precio extra), contenido de las promociones (líneas, piezas, etiqueta, especial), cambios con costo de las promociones, agotado hoy, mostrar en carta, Roll del mes, productos nuevos** y **Hoy** (Automático / Abierto / Cerrado, horario y aviso).
- En `carta.json` las opciones van en `opc` como JSON `[{k,c,n,min,extra,solo,alt}]` (`alt:1` = elegir en este grupo cumple el mínimo del grupo de proteína normal (el más cercano arriba cuyo título empieza con "Prote"; si no hay, el de justo arriba), ej. proteínas especiales con costo: el cliente elige la normal o la especial, no ambas; comparten el mínimo y máximo del grupo normal), el contenido de una promo en `rolls` `[[cantidad, roll, relleno]]`, y la tabla de cambios en la fila de Ajustes `Extras promociones`.
- Eso se guarda en **Vercel Blob** (`carta/carta.json`) mediante las funciones `api/panel.js` (guardar, con la clave `PANEL_CLAVE`, variable de entorno en Vercel) y `api/carta.js` (la carta lo lee al abrir). Las fotos del panel quedan en Blob (`fotos/…`).
- **Lo que diga el panel manda sobre `menu.js`.** Si el usuario pide cambiar un precio, un agotado o el Roll del mes, dile que lo haga en el panel; cambiarlo en `menu.js` no se verá si el panel ya tiene ese producto guardado.
- `menu.js` sigue siendo la base: fotos originales, opciones de los productos originales, promociones (lista de rolls), sugerencias del carrito, y el respaldo si el panel no responde.
- Si agregas un producto en `menu.js`, también aparecerá en el panel recién cuando Gaspar lo guarde; avísale.
- **Pedidos:** cuando el cliente envía su pedido por WhatsApp, la carta lo guarda con `POST /api/pedido` (precios de la carta) y el mensaje lleva el link `bestsushi.cl/p/?k=…` para verificarlo (`p/index.html`). Gaspar los ve en la pestaña **Pedidos** del panel (estados nuevo → preparando → listo → entregado / cancelado). Se guardan por día en Blob, en una carpeta secreta (`PEDIDOS_SECRETO`, variable de entorno en Vercel) porque tienen nombres y direcciones de clientes.
- **Arma tu roll:** sus pasos (después de la envoltura) son las opciones del producto `arma` ("Arma tu roll", en menu.js con `o:'arma'`). Gaspar los cambia en el panel como cualquier producto; ese producto nunca se muestra en la carta.
- **Dibujo de Arma tu roll:** `rollArt(envoltura, rellenos)` en index.html arma el SVG. Un ingrediente nuevo que no esté en `F`/`KEY` sale con forma genérica (`otro`); para dibujarlo se agrega ahí.
- **Tabla del pedido (`boardHTML`):** cada pieza se dibuja con `rollArt` (rolls) u `OTRAS` (gyozas, handroll, gohan, latas…). La envoltura y el relleno se leen del nombre, la descripción ("Envuelto en…", "Frito en…"), lo elegido y las líneas de la promo. Cada dibujo se pasa una vez a PNG (`pieza`).
- **Promos premium:** misma ficha azul que las demás; solo el sello es dorado (lo pidió Gaspar).
- **Pantalla de inicio:** sale una vez por visita (sessionStorage `bs-inicio`), no si el link trae `#algo`. El video sale de la fila de Ajustes `Video` (link de YouTube o .mp4). Gaspar lo sube en el panel (Hoy → Video de inicio): el navegador lo achica (720p, sin sonido, 15 s) y lo sube directo a Blob (`videos/…`) con un permiso de 10 minutos que da `api/panel.js` (acción `video`); `admin/subir.js` es la librería empaquetada, no editar. Siempre en recuadro, nunca de fondo (lo pidió Camilo): vertical 4:5, horizontal o YouTube 16:9; si el video falla, el inicio queda como siempre.
- **Delivery con mapa:** fila de Ajustes `Delivery` = JSON `{base, km, max, lat, lng}` (mínimo $, $ por km, hasta cuántos km, ubicación del local). Precio = máx(mínimo, km por camino × $/km, redondeado a $500). Km por camino con router.project-osrm.org; si falla, línea recta × 1,3. Mapa: Google Maps si existe la variable `GOOGLE_MAPS_KEY` en Vercel (la entrega `api/mapa.js`; en Google la clave va restringida por dominio y solo a Maps JavaScript API); si falta o Google la rechaza, Leaflet 1.9.4 desde unpkg. Se carga solo al abrir. El recuadro del precio no puede tapar el logo de Google. Los círculos son aproximados (km por camino / 1,3). El delivery se suma al total, va como línea en el pedido guardado y en el WhatsApp con la ubicación.
- **Cambios en promos:** al abrir una promo, el cliente agrega hasta 3 cambios de la tabla `Extras promociones` (qué cambio + en qué parte de la promo); se suman al precio y van en el texto de la línea.
- **Oferta del día:** fila de Ajustes `Oferta` = JSON `{on, txt, pct, cat, dias}`; rebaja los precios de esa categoría (o toda la carta) los días marcados, muestra el precio tachado y un aviso flotante.
- Todo esto se edita en el panel, pestaña **Hoy**.
- **Pestañas del panel:** Pedidos (parte ahí), Disponible (disponible / agotado con un toque; tocar el producto lo abre para editar, `drawDisp`), Productos (con "+ Producto nuevo") y Hoy. En la oferta el aviso se escribe solo (`leeOf`); `mio:true` = texto propio.
- **Horario:** filas de Ajustes `Turnos` (`12:30-14:30, 17:00-22:30`, manda sobre `HOURS.turnos` de `menu.js`), `Días` (días fijos, `2,3,4,5,6,0`; si falta, `HOURS.days`), `Fechas` (calendario, JSON `{"2026-12-25":"c"}`: `c` cerrado, `a` abierto; manda sobre los días fijos), `Hoy estamos` y `Abierto el` (fecha en que se puso Abierto a mano: solo vale ese día y hasta el último cierre; Cerrado queda hasta que lo cambien). `Horario` es solo un resumen para versiones anteriores. La carta calcula el estado en `estadoAhora()`. Si está cerrado sale el cartel colgante (`#letrero`, una vez por visita, después del inicio) y un aviso rojo en el carrito; el pedido igual se puede enviar.
- No pongas la clave del panel en ningún archivo del repositorio.

## Archivos
- `menu.js` → **todo el contenido**: productos, precios, descripciones, fotos, opciones "a elección", horario, número de WhatsApp y destacados (Roll del mes). Casi todos los cambios se hacen aquí.
- `index.html` → diseño y funcionamiento. **No modificar** salvo que el usuario pida un cambio de diseño explícito.
- `fotos/` → fotos de productos (.jpg). `marca/` → logo (no tocar).

## Cómo hacer los cambios más comunes
- **Cambiar un precio:** en `menu.js`, busca el producto por su nombre (`n:'...'`) y cambia `p:`. Solo números, sin puntos ni `$` (ej. `p:6900`).
- **Se acabó por hoy:** agrega `agotado:true` al producto. Se ve en gris con "Agotado hoy" y no se puede pedir. Al día siguiente, bórralo.
- **Ocultar un producto** (ya no se vende o falta información): agrega `oculto:true`. Para mostrarlo de nuevo, bórralo. No borres el producto.
- **Agregados con precio** (ej. vegetal extra en handrolls): en `OPTS`, el grupo lleva `extra:500` y el precio se suma solo.
- **Agregar un producto:** copia uno de la misma categoría, dale un `id` nuevo y único (ej. `e12`), nombre, precio y descripción.
- **Cambiar el Roll del mes:** en `FEATURED`, el primer elemento es el Roll del mes: `['id-del-producto','nombre-foto','Roll del mes']`. La cuenta regresiva de días es automática.
- **Sugerencias del carrito ("¿Le sumas algo?"):** en `menu.js`, lista `SUGERIDOS`: `['id','opción','nombre corto']`. Solo aparecen si el cliente aún no los tiene en el pedido.
- **Horario:** los turnos se cambian en el panel; en `menu.js`, `HOURS` es el respaldo (días: 0=domingo, 1=lunes … 6=sábado; `turnos` = `[abre, cierra]` en `'HH:MM'`).
- **WhatsApp:** `WA_NUMBER` con código de país, sin `+` ni espacios.

## Fotos
- Antes de subir una foto nueva, **recórtala cuadrada y redúcela a 800×800 px, JPG calidad ~80** (las fotos del celular pesan 5–15 MB y harían lenta la página). Para destacados (`destacado-*.jpg`) usa 800×1000 px.
- Nombres en minúscula, sin tildes ni espacios, con guiones: `tiger-roll-salmon.jpg`.
- En `menu.js` se escribe el nombre **sin** `.jpg`: `img:'tiger-roll-salmon'`. Si hay varias fotos del mismo roll (variaciones), usa `imgs:['tiger-roll','tiger-roll-2']`; el cliente las desliza.
- Productos sin foto muestran el koi azul automáticamente.

## Antes de subir (para no romper la carta)
- Parte siempre de la versión actual de `main`, nunca de archivos viejos.
- Prueba en un celular (o simulado, ej. iPhone SE de 320 px): la página no puede quedar más ancha que la pantalla; abre y cierra fichas seguido y sigue bajando; agrega algo al carrito y revisa el mensaje de WhatsApp.
- Una fila de chips con `flex-wrap:nowrap` dentro de un grid/flex necesita `min-width:0` o columnas `minmax(0,1fr)`.
- No toques `show()`/`hide()` sin mantener el chequeo `openSheet !== s`.
- Cambios grandes primero en la rama `prueba` (Vercel crea un link de vista previa); recién cuando se probó en el teléfono, a `main`.

## Reglas
- Responde y escribe en español.
- Haz cambios mínimos; no reformatees todo `menu.js`.
- Después de editar, revisa que `menu.js` siga siendo JavaScript válido (comas, comillas, llaves). Un error ahí deja la carta en blanco.
- Mensaje de commit claro, ej: `Precio Luco Roll a $6.900`.
