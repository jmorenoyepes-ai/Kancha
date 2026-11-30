#!/bin/sh
set -e
echo "⚽ KANCHA: sincronizando base de datos..."
npx prisma db push --skip-generate
echo "⚽ KANCHA: cargando catálogo (seed idempotente)..."
npx tsx prisma/seed.ts
echo "⚽ KANCHA: arrancando en http://localhost:3000"
exec node server.js
