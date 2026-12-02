# KANCHA ⚽

Tienda online de equipamiento deportivo con foco en fútbol (Colombia, COP). Marca propia, productos renderizados en 3D con Three.js, experiencias con scroll, minijuegos con cupones y pasarela de pago **simulada**.

## Stack

- **Next.js 16** (App Router) + **React 19** + TypeScript
- **Three.js** + React Three Fiber + drei — todos los productos son modelos 3D procedurales (sin archivos externos)
- **GSAP ScrollTrigger** + **Lenis** (scroll), **Motion** (microinteracciones)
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

## Estructura

```
prisma/            esquema y seed
src/app/           páginas y rutas de API (App Router)
src/components/    UI (home, tienda, checkout, juegos, admin, three)
src/three/         modelos 3D procedurales (balón, camisetas, guayos…)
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
