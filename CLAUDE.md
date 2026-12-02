@AGENTS.md

# Reglas de trabajo en KANCHA

1. No rehacer lo que funciona: la lógica de juegos (`src/lib/games.ts`, `src/app/api/games/route.ts`) solo se toca con pruebas.
2. Un cambio = un commit, mensaje en español, autor `jmorenoyepes-ai` y sin coautores.
   Antes de cada commit: `npm run lint` (tsc), `npm test` (Vitest) y `npm run build`.
3. Las capacidades están especificadas en `openspec/specs/`; un cambio nuevo se propone en `openspec/changes/<nombre>/`.
4. Si cambia cómo se renderiza un producto 3D, subir `RENDER_VERSION` (`src/three/renderKey.ts`) y `DB_VERSION_KEY`
   (`src/three/snapshot.ts`) y regenerar `public/renders` (`/dev/render` + `npm run renders:check`).
5. Toda animación nueva respeta `prefers-reduced-motion`.
6. No inventar assets: todo modelo o textura externa con licencia clara y anotado en `public/CREDITOS.md`.
7. Si cambia `prisma/schema.prisma`, correr `prisma db push` también contra la base de producción (Vercel no lo hace).
