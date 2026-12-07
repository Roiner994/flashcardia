-- Módulos de captura, lecturas y juegos. Solo agrega tablas (nada existente cambia).

-- Uso diario de los endpoints de IA (tope por usuario). La escribe la API con la clave de servicio.
create table if not exists ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('define', 'capture', 'reading')),
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_user_kind_created_idx on ai_usage (user_id, kind, created_at desc);
alter table ai_usage enable row level security;
create policy "Users can view own ai usage." on ai_usage
  for select using (auth.uid() = user_id);

-- Lecturas guardadas: generadas con palabras del mazo, pegadas por el usuario o leídas de una foto.
create table if not exists readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  deck_id uuid references public.decks(id) on delete set null,
  source text not null check (source in ('generated', 'pasted', 'photo')),
  level text check (level is null or level in ('A2', 'B1', 'B2')),
  title text not null,
  body text not null,
  words text[] not null default '{}',
  questions jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index if not exists readings_user_deck_created_idx on readings (user_id, deck_id, created_at desc);
alter table readings enable row level security;
create policy "Users can view own readings." on readings
  for select using (auth.uid() = user_id);
create policy "Users can insert own readings." on readings
  for insert with check (auth.uid() = user_id);
create policy "Users can delete own readings." on readings
  for delete using (auth.uid() = user_id);

-- Resultados de los juegos (para el récord por mazo y juego).
create table if not exists game_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  deck_id uuid not null references public.decks(id) on delete cascade,
  game text not null check (game in ('pairs', 'fill', 'listen', 'order')),
  score int not null check (score >= 0),
  total int not null check (total > 0),
  duration_ms int not null check (duration_ms >= 0),
  created_at timestamptz not null default now()
);
create index if not exists game_results_user_deck_game_idx on game_results (user_id, deck_id, game, created_at desc);
alter table game_results enable row level security;
create policy "Users can view own game results." on game_results
  for select using (auth.uid() = user_id);
create policy "Users can insert own game results." on game_results
  for insert with check (auth.uid() = user_id);
