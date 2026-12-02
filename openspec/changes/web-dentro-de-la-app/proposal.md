# Cambio: la web dentro de la app móvil

## Por qué
La app móvil debe tener los mismos gráficos que la web en los juegos y en el personalizador. En vez de rehacer
el 3D en React Native, la app abre esas páginas de la web en un WebView.

## Qué cambia
- `POST /api/v1/embed` (formulario `next`, `token`) y `GET /api/v1/embed?next=`: marca la cookie `kancha_embed`,
  abre la sesión con el token de la app y redirige. Solo permite `/juegos/penaltis`, `/juegos/portero` y `/embed/camiseta`.
- Con `kancha_embed=1` el layout pone `<html data-embed="1">` y no muestra menú, pie ni carrito; `--nav-h` queda en 56px
  para el botón de cerrar de la app.
- `/embed/camiseta`: visor 3D de la camiseta; la app lo controla con `window.kancha.set(diseño)` y `window.kancha.view("back")`.
- Mensajes a la app (`src/lib/embed.ts`, `window.ReactNativeWebView.postMessage`): `ready`, `event` (gol, atajada…),
  `finish` (puntaje y cupón), `close` y `login`.

## Qué no cambia
La lógica de los juegos y la validación de partidas en `/api/games` siguen iguales; solo se agregan avisos a la app.
