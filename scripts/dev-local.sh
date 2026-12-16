#!/usr/bin/env bash
# Levanta Flashcardia entero en tu máquina: API local + app web.
# Uso (desde la raíz de la app): ./scripts/dev-local.sh [--reset]
# Usuario de prueba: ver scripts/seed-local.js.
set -euo pipefail
cd "$(dirname "$0")/.."

API_DIR="${FLASHCARD_API_DIR:-../flashcard-api}"
API_PORT="${API_PORT:-3055}"
WEB_PORT="${WEB_PORT:-8083}"
ENV_LOCAL=".env.local"

if [ "$#" -gt 1 ] || { [ "$#" -eq 1 ] && [ "$1" != "--reset" ]; }; then
  echo "Uso: ./scripts/dev-local.sh [--reset]" >&2
  exit 1
fi
if [ -e "$ENV_LOCAL" ]; then
  echo "Ya existe $ENV_LOCAL; muévelo antes de seguir." >&2
  exit 1
fi
if curl -s -o /dev/null "http://localhost:$API_PORT/"; then
  echo "Ya hay un servidor en el puerto $API_PORT; ciérralo antes de seguir." >&2
  exit 1
fi
if [ "$#" -eq 1 ]; then
  rm -rf "$API_DIR/.wrangler/state"
fi

(cd "$API_DIR" && npx --no-install wrangler d1 migrations apply flashcardia --local --persist-to .wrangler/state)
(cd "$API_DIR" && exec npx --no-install wrangler dev --port "$API_PORT" --persist-to .wrangler/state \
  --var BETTER_AUTH_SECRET:local-dev-only-not-a-secret \
  --var BETTER_AUTH_URL:http://localhost:3055 \
  --var ADMIN_EMAILS:prueba@flashcardia.test \
  --var APP_ORIGINS:http://localhost:8083) &
API_PID=$!
ENV_CREATED=0
cleanup() {
  kill "$API_PID" 2>/dev/null || true
  wait "$API_PID" 2>/dev/null || true
  if [ "$ENV_CREATED" -eq 1 ]; then rm -f "$ENV_LOCAL"; fi
}
trap cleanup EXIT

for attempt in $(seq 1 60); do
  if ! kill -0 "$API_PID" 2>/dev/null; then
    echo "No pude arrancar la API local." >&2
    exit 1
  fi
  if curl -s -o /dev/null "http://localhost:$API_PORT/"; then break; fi
  if [ "$attempt" -eq 60 ]; then
    echo "No pude arrancar la API local." >&2
    exit 1
  fi
  sleep 1
done
API_URL="http://localhost:$API_PORT" node scripts/seed-local.js

# Expo lee esta dirección local por encima de la configuración habitual.
printf 'EXPO_PUBLIC_FLASHCARD_API_URL=http://localhost:%s\n' "$API_PORT" > "$ENV_LOCAL"
printf 'EXPO_PUBLIC_WEB_URL=http://localhost:%s\n' "$WEB_PORT" >> "$ENV_LOCAL"
ENV_CREATED=1

echo "API en http://localhost:$API_PORT · app en http://localhost:$WEB_PORT"
BROWSER=none npx --no-install expo start --web --port "$WEB_PORT" --clear
