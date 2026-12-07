#!/bin/sh
set -e

mkdir -p /app/data /app/storage/uploads/gigs /app/storage/uploads/avatars

echo "[GigsKampus] Running Prisma migrations..."
npx --no-install prisma migrate deploy

if [ "${SEED_ON_START:-true}" = "true" ]; then
  echo "[GigsKampus] Ensuring initial seed data..."
  node prisma/seed.mjs
fi

echo "[GigsKampus] Starting Next.js server on ${HOSTNAME:-0.0.0.0}:${PORT:-3000}..."
exec npx --no-install next start -H "${HOSTNAME:-0.0.0.0}" -p "${PORT:-3000}"
