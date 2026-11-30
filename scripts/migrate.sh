#!/bin/sh
# Neon (via Vercel) provides a pooled DATABASE_URL and a direct DATABASE_URL_UNPOOLED;
# migrations should use the direct one when it exists.
set -e
if [ -n "$DATABASE_URL_UNPOOLED" ]; then export DATABASE_URL="$DATABASE_URL_UNPOOLED"; fi
exec npx prisma migrate deploy
