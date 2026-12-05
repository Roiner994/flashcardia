# Esquema reconstruido desde el codigo (2026-12-05)

Fuente de verdad: `migrations/000_base_schema.sql`. Esto NO es un volcado real. Rutas relativas a `flashcardia-app-pronunciation/` (app) y `flashcard-api/` (API).

## Tablas
**profiles** (000 la crea igual que 001+002; politicas y trigger de alta: 001/002)
- id, current_streak, longest_streak, last_completed_date, streak_shields_count: `services/StreakService.ts:14-125`, `types/index.ts` Profile
- username, avatar_url, full_name: `store/slices/createAuthSlice.ts:50-56`, `api/index.js:285-290`, `backfill-profiles.js:31-37`
- updated_at: `backfill-profiles.js:36`

**decks**: id uuid, title, user_id (FK profiles), daily_new_limit, is_public, likes_count, downloads_count, tags text[], created_at
- `services/DataService.ts:51-119`, `types/index.ts` Deck, `components/deck/DeckSettingsSheet.tsx:47`, `MigrationService.ts:33` (upsert), `api/index.js:236,416,492,546`
- FK a profiles (no a auth.users): `api/index.js:237,331` (`profiles:user_id(...)`, `decks!inner`) lo necesitan para el embed.

**cards**: id uuid, deck_id (FK), front_word, definition, spanish_meaning, phonetic, examples text[], example_sentence, status, next_review_at, "interval", ease_factor, created_at (+ image_url, audio_url, audio_source por 003)
- `DataService.ts:30-48,138-271`, `types/index.ts` Card, `api/index.js:427,476-523` (example_sentence solo aqui)

**deck_likes**: deck_id, user_id, created_at, PK(deck_id,user_id): `api/index.js:247,353`

**pronunciation_attempts**: la crea 004 (`api/index.js:175,210`); no esta en 000.

## Funciones
- `toggle_deck_like(p_deck_id, p_user_id) -> boolean` (`api/index.js:398`): borra/inserta en deck_likes y ajusta likes_count; devuelve el estado final.
- `increment_downloads(p_deck_id)` (`api/index.js:528,594`).
- Ambas solo ejecutables por service_role (reciben user_id por parametro).
- Trigger `protect_deck_counters`: el cliente no puede fijar likes/downloads.
- Alta de perfil al registrarse: ya la cubren 001/002 (`handle_new_user`).

## Storage
Bucket publico `avatars` (`DataService.ts:8,315`, `app/edit-profile.tsx:106`): avatares en `{uid}/...`, media de tarjetas en `cards/{uid}/{deck}/...`. Politicas: lectura publica, escritura/update/delete solo en carpeta propia.

## Compatibilidad con 001-004 (000 corre antes)
- 001: `create table if not exists profiles` se salta; 000 NO crea politicas ni trigger de profiles (si no, `create policy` de 001 fallaria por duplicado).
- 002: `add column if not exists`, ok aunque 000 ya trae las 3 columnas.
- 003: 000 no trae image_url/audio_url/audio_source; 003 las agrega. Sin 003, cards queda incompleta.
- 004: independiente (referencia solo auth.users).

## Dudas (suposiciones)
1. Tipos de ids: uuid en decks/cards (la app usa `Crypto.randomUUID()` y la API pasa ids de Supabase). Si el original usaba text/bigint, los datos viejos no cambian nada, pero un export no importaria directo.
2. Likes y descargas: supuse conteo por codigo en funciones RPC (no triggers), por el nombre y uso de `toggle_deck_like`/`increment_downloads`; el cuerpo exacto original es desconocido.
3. Politicas: lectura publica de decks `is_public` y sus cards, aunque la app hoy lee comunidad via API (service role). Es la opcion minima segura; si no se quiere, quitar `is_public or` en las dos politicas de select.
4. `decks.user_id` nullable y FK a profiles: se asume que todo usuario tiene perfil (000 hace backfill). `daily_new_limit` con check 1..100 (la UI lo limita asi, `DeckSettingsSheet.tsx:96-111`).
5. `username` sin unique (el codigo no maneja conflicto y la UI puede mandar ""). Bucket con limite 10 MB y sin restriccion de mime (contentType `image/jpg` etc.). `ease_factor` double; `status` con check de 4 valores.
6. Politicas de profiles (001) permiten lectura publica de todo, incluidas rachas, y no limitan columnas; no se tocaron.
