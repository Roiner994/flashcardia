#!/usr/bin/env bash
# Levanta Flashcardia entero en tu máquina: Supabase local (Docker) + API + app web.
# No toca producción ni los .env: pasa las direcciones locales solo a estos procesos.
#
# Uso (desde la raíz de la app):  ./scripts/dev-local.sh
# Requiere Docker abierto. Usuario de prueba: ver scripts/seed-local.js.
set -euo pipefail
cd "$(dirname "$0")/.."

API_DIR="${FLASHCARD_API_DIR:-../flashcard-api}"
API_PORT="${API_PORT:-3055}"
WEB_PORT="${WEB_PORT:-8083}"

if ! docker info >/dev/null 2>&1; then
  echo "Abre Docker y vuelve a correr este script." >&2
  exit 1
fi

if ! npx supabase status >/dev/null 2>&1; then
  echo "Arrancando Supabase local (la primera vez descarga imágenes)…"
  npx supabase start -x realtime,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
fi

STATUS="$(npx supabase status -o env 2>/dev/null)"
val() { echo "$STATUS" | sed -n "s/^$1=\"\{0,1\}\([^\"]*\)\"\{0,1\}$/\1/p" | head -1; }
SB_URL="$(val API_URL)"
SB_ANON="$(val ANON_KEY)"
SB_SERVICE="$(val SERVICE_ROLE_KEY)"
if [ -z "$SB_URL" ] || [ -z "$SB_ANON" ] || [ -z "$SB_SERVICE" ]; then
  echo "No pude leer las claves del Supabase local (npx supabase status)." >&2
  exit 1
fi

SUPABASE_URL="$SB_URL" SUPABASE_SERVICE_ROLE_KEY="$SB_SERVICE" node scripts/seed-local.js

# Expo en desarrollo lee los .env del proyecto por encima del entorno del proceso, así que las
# direcciones locales van en .env.local (gana sobre .env). Se crea al arrancar y se borra al salir.
ENV_LOCAL=".env.local"
if [ -e "$ENV_LOCAL" ] && ! grep -q "dev-local.sh" "$ENV_LOCAL"; then
  echo "Ya existe $ENV_LOCAL y no lo creó este script; muévelo antes de seguir." >&2
  exit 1
fi
cat > "$ENV_LOCAL" <<EOT
# Creado por scripts/dev-local.sh; se borra al cerrar el script. Solo valores del Supabase local.
EXPO_PUBLIC_SUPABASE_URL=$SB_URL
EXPO_PUBLIC_SUPABASE_ANON_KEY=$SB_ANON
EXPO_PUBLIC_FLASHCARD_API_URL=http://localhost:$API_PORT
EOT

# node --watch: la API se reinicia sola cuando cambia su código.
echo "API en http://localhost:$API_PORT · app en http://localhost:$WEB_PORT"
(cd "$API_DIR" && SUPABASE_URL="$SB_URL" SUPABASE_SERVICE_ROLE_KEY="$SB_SERVICE" SUPABASE_ANON_KEY="$SB_ANON" PORT="$API_PORT" node --watch api/index.js) &
API_PID=$!
trap 'kill $API_PID 2>/dev/null || true; rm -f "$ENV_LOCAL"' EXIT

# BROWSER=none: Expo no abre el navegador por defecto; abre la dirección tú (o el agente, en Ego).
# --clear: Metro guarda en caché las variables EXPO_PUBLIC_*; sin limpiar, la app seguiría apuntando al .env.
BROWSER=none npx expo start --web --port "$WEB_PORT" --clear
