# App móvil KANCHA (APK Android)

La app va en **un proyecto y un repositorio aparte** (`kancha-app`). Esta web ya tiene lo que la app necesita:
una API pública versionada y la página `/app` con el QR de descarga.

## Qué ya está listo en la web

| Pieza | Dónde | Para qué |
|---|---|---|
| API v1 (JSON, CORS abierto) | `src/app/api/v1/*` | Catálogo, detalle, categorías, cuenta, juegos, datos de la app |
| Login por token | `POST /api/v1/auth/token` | Devuelve un JWT de 30 días; la app lo manda como `Authorization: Bearer <token>` |
| Sesión por encabezado | `src/lib/auth.ts` (`getSession`) | Todas las APIs existentes (`/api/games`, `/api/favorites`, `/api/checkout`, …) aceptan el token |
| Partidas con cupón | `POST /api/games` | `{ action: "start", game }` → token de partida; `{ action: "finish", token, score }` → cupón si ganó |
| Imágenes de producto | `image` en cada producto | WebP pre-renderizado (no hace falta 3D en el celular) |
| Página de descarga | `/app` | QR + botón; apunta a `NEXT_PUBLIC_APK_URL` cuando exista |
| Versión publicada | `GET /api/v1/app` | La app puede avisar si hay una versión nueva (`APK_VERSION`, `APK_MIN_VERSION`) |

Índice de todo: `GET /api/v1`.

## Stack recomendado: Expo (React Native + TypeScript)

- Mismo lenguaje que la web (TypeScript): se copian tal cual las reglas de los juegos (`src/lib/games.ts`),
  los tipos y el formato de precios.
- El APK sale con **EAS Build** (`eas build -p android --profile preview` con `buildType: "apk"`)
  o localmente con `npx expo prebuild` + `./gradlew assembleRelease` (Kotlin/Gradle por debajo).
- Flutter (Dart) también sirve consumiendo la misma API, pero no comparte código con la web.

## Pantallas

1. Inicio: destacados (`/api/v1/products?featured=1`) y acceso a los juegos.
2. Tienda: filtros por categoría y deporte, búsqueda (`q`), paginación (`limit`, `offset`).
3. Producto: fotos (render), tallas con stock, otros colores, reseñas; "Comprar" abre el checkout web o usa `/api/checkout`.
4. Juegos: Racha de penaltis y El muro.
5. Cuenta: login, cupones ganados, pedidos (`/api/v1/me`).

## Juegos en el celular (menos 3D)

Mismas reglas y mismo flujo de cupón que la web, con gráficos más livianos:

- **Racha de penaltis:** portería y arquero en 2D (sprites o `react-native-skia`), el dedo apunta y mantener
  presionado carga la potencia. El arquero se lanza con la misma lógica (lee la dirección del tiro).
- **El muro:** vista desde el arco; los guantes siguen el dedo; los remates crecen en pantalla (perspectiva falsa).
- Al terminar: `finish` con el puntaje; si el usuario tiene sesión, el cupón queda en su cuenta.
- Los recursos visuales salen de la web: renders del balón y los guantes (`public/renders`), logo y colores.

## Publicar el APK

1. Generar el APK (EAS o Gradle) y subirlo como *release* del repositorio `kancha-app` en GitHub.
2. En Vercel (proyecto de la web), definir `NEXT_PUBLIC_APK_URL` con el enlace directo al `.apk`
   y `APK_VERSION` con la versión. Al redesplegar, el QR de `/app` descarga el APK.
