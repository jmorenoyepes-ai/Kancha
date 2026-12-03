# Navegación más rápida, botones con estado de carga y nuevo hero

## Por qué
- Al hacer clic en el menú, la página tardaba en responder:
  - El inicio tardaba de 1,7 a 3,5 s en dar el primer byte y la tienda unos 1,5 s, porque consultaban la base en cada visita, una consulta tras otra.
  - Mientras tanto no se veía ninguna señal de carga.
- Un doble clic en "Crear" del panel creó el mismo producto dos veces. La causa: el botón solo se bloqueaba después de que el servidor respondía, no mientras esperaba.
- El hero se veía genérico: un titular sobre una cancha vacía, sin ningún producto.

## Qué cambia
- **Caché del catálogo:**
  - Las tarjetas de productos, las tallas con stock y los datos del inicio se guardan con `unstable_cache` bajo la etiqueta `catalogo`.
  - Cada acción del admin que cambia productos, stock o drops, y cada pedido nuevo, vence la caché al instante con `revalidateTag(..., { expire: 0 })`, así el cambio se ve de inmediato.
  - Las tablas de los juegos se guardan 30 s.
- **Pantallas de carga:**
  - `loading.tsx` general con el guayo pateando, y esqueletos en la tienda y en la ficha de producto, para que el clic responda al instante.
  - `MotionDirector` espera a que React hidrate cada elemento antes de animarlo y vigila el contenido que llega después. Sin esto, la pantalla de carga hacía que el texto quedara oculto.
- **Botón `Btn`:**
  - Mientras carga, el texto se desenfoca y aparece un guayo pateando un balón (solo CSS, con `transform` y `opacity`).
  - El botón se deshabilita y marca `aria-busy`. Con movimiento reducido el guayo queda quieto y solo parpadea.
  - Se usa en el panel de administración, el pago, la cuenta, las opiniones, el contacto, la lista de espera, los clubes y el boletín.
- **Doble envío:**
  - `useAdmin` bloquea con un candado síncrono durante la petición.
  - El servidor rechaza crear el mismo producto (nombre y color) dos veces en menos de un minuto y no duplica un drop con el mismo nombre y fecha.
- **Hero:**
  - El guayo Origen Élite FG Noche en 3D pisa el balón. Al bajar toma impulso y patea, y el balón rueda.
  - La palabra KANCHA va gigante, en contorno, detrás de la escena.
  - Una barra con el guayo en escena (con enlace) y la cuenta regresiva del próximo drop, con datos reales.
