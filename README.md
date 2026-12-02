# KANCHA ⚽

Tienda online de equipamiento deportivo con foco en fútbol (Colombia, COP). Marca propia, productos renderizados en 3D con Three.js, experiencias con scroll, minijuegos con cupones y pasarela de pago **simulada**.

## Stack

- **Next.js 16** (App Router) + **React 19** + TypeScript
- **Three.js** + React Three Fiber + drei — modelos GLB reales optimizados (guayo, balones, guantes, uniforme, tenis, jugador con esqueleto) pintados con texturas generadas en canvas; respaldo procedural para lo que no tiene modelo
- **GSAP** (ScrollTrigger, SplitText) + **Lenis** (scroll), **Motion** (microinteracciones)
- **Zod** (validación compartida cliente/servidor), **Zustand** (carrito), **jose** (JWT), **sonner** (avisos)
- **Vitest** (pruebas)
- **Tailwind CSS 4**
- **PostgreSQL** + **Prisma 6**
- **Docker Compose** (web + base de datos)

## Arrancar con Docker (todo en uno)

```bash
docker compose up --build
```

Abre http://localhost:3000. Al iniciar se crea el esquema y se carga el catálogo automáticamente.

## Arrancar en modo desarrollo

```bash
cp .env.example .env          # en Windows: copy .env.example .env
npm install
docker compose up -d db       # solo la base de datos
npm run db:setup              # crea tablas y carga el catálogo
npm run dev
```

## Cuentas de prueba

| Rol     | Correo               | Contraseña |
| ------- | -------------------- | ---------- |
| Cliente | hincha@kancha.test   | kancha123  |
| Admin   | admin@kancha.test    | kancha123  |

## Pasarela simulada

| Medio          | Para probar                                                       |
| -------------- | ----------------------------------------------------------------- |
| Tarjeta        | `4242 4242 4242 4242` aprobada · `4000 0000 0000 0002` sin fondos · `4000 0000 0000 9995` bloqueada |
| PSE            | Cualquier banco aprueba · "Banco de Pruebas Rechazo" rechaza       |
| Nequi          | Cualquier celular aprueba · `3000000000` rechaza                    |
| Contra entrega | Pedidos hasta $1.000.000                                           |

Cupones de la casa: `BIENVENIDO10`, `PRIMERTIEMPO`.

## Pruebas

```bash
npm run lint    # TypeScript
npm test        # Vitest: cupones, diseño, carrito, envío, precios de club, tarjeta y anti-trampa de juegos
npm run build
```

## API para la app móvil

`GET /api/v1` lista todo: catálogo, detalle, categorías, login por token (`POST /api/v1/auth/token`),
cuenta (`/api/v1/me` con `Authorization: Bearer`), juegos y datos del APK. La página `/app` muestra el QR de descarga
(variable `NEXT_PUBLIC_APK_URL`). Plan de la app: [docs/APP-MOVIL.md](docs/APP-MOVIL.md).

## Documentación

- [docs/PRESENTACION.md](docs/PRESENTACION.md): tecnologías, efectos y arquitectura explicados para exponer el proyecto.
- `openspec/specs/`: especificación de cada capacidad (formato OpenSpec). Reglas de trabajo en `CLAUDE.md`.
- `public/CREDITOS.md`: autores y licencias de los modelos 3D.

## Estructura

```
prisma/            esquema y seed
src/app/           páginas y rutas de API (App Router)
src/components/    UI (home, tienda, checkout, juegos, admin, three)
src/three/         carga de modelos GLB, texturas en canvas, poses del jugador, renders del catálogo
scripts/models/    conversión y optimización de los modelos (gltf-transform, meshoptimizer, Blender)
public/models/     modelos .glb comprimidos · public/renders/ imágenes WebP del catálogo
openspec/          especificaciones · tests/ pruebas Vitest · docs/ documentación
src/data/          catálogo, álbum, drops, departamentos
src/lib/           auth, carrito, sonido, formato, cupones
```

## Desplegar en Vercel (con Supabase)

1. En Supabase → **Connect** copia dos cadenas: **Transaction pooler** (puerto 6543) y **Session pooler** (puerto 5432).
2. Crea las tablas y el catálogo una sola vez desde tu PC, usando la cadena de sesión en `DATABASE_URL` y `DIRECT_URL`:
   ```bash
   npm run db:setup
   ```
3. En Vercel → importa el repositorio y agrega las variables:
   - `DATABASE_URL` = transaction pooler + `?pgbouncer=true&connection_limit=1`
   - `DIRECT_URL` = session pooler
   - `AUTH_SECRET` = un texto largo y aleatorio
   - `COOKIE_SECURE` = `1`
4. **Deploy**. Cada `git push` a `main` vuelve a desplegar la web sola.
5. Si cambia `prisma/schema.prisma`, corre `npx prisma db push` contra Supabase: el despliegue no cambia las tablas.
