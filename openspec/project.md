# KANCHA — contexto del proyecto (OpenSpec)

Tienda en línea de fútbol (y running, baloncesto, entrenamiento) de una marca ficticia colombiana.
Precios en COP, textos en español, pagos simulados (tarjeta, PSE, Nequi, contra entrega).

- **Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind 4 · Three.js + React Three Fiber + drei ·
  GSAP (ScrollTrigger, SplitText) + Lenis · Motion · Zustand · Zod · PostgreSQL + Prisma 6 · Vitest · Docker Compose.
- **Despliegue:** Vercel + Supabase (Postgres).
- **Especificaciones:** una carpeta por capacidad en `openspec/specs/`. Cada cambio nuevo va en
  `openspec/changes/<nombre>/` con `proposal.md`, `tasks.md` y los deltas de spec; al terminar se archiva.
- **Reglas de trabajo:** ver `CLAUDE.md`.
