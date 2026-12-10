-- Intentos de pronunciación (módulo de práctica). No se guarda el audio.
-- card_id es text sin FK: las tarjetas de invitado tienen ids locales.
create table if not exists pronunciation_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id text not null,
  target_text text not null,
  transcript text not null,
  score smallint not null check (score between 0 and 100),
  missed_words text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists pronunciation_attempts_user_created_idx
  on pronunciation_attempts (user_id, created_at desc);
create index if not exists pronunciation_attempts_user_card_idx
  on pronunciation_attempts (user_id, card_id);

alter table pronunciation_attempts enable row level security;

create policy "Users can view own pronunciation attempts." on pronunciation_attempts
  for select using (auth.uid() = user_id);

create policy "Users can insert own pronunciation attempts." on pronunciation_attempts
  for insert with check (auth.uid() = user_id);
