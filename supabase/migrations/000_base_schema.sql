-- =============================================================================
-- 000_base_schema.sql  --  ESQUEMA BASE RECONSTRUIDO DESDE EL CODIGO (2026-12-05)
-- El proyecto Supabase original se borro y sus tablas base se crearon a mano en
-- el panel, sin SQL. Este archivo se dedujo leyendo la app (services/, store/,
-- app/, types/) y flashcard-api (api/index.js, backfill-profiles.js). No es un
-- volcado real: ver supabase/ESQUEMA-RECONSTRUIDO.md para evidencia y dudas.
-- Debe correr ANTES de 001-004. Crea: profiles (solo tabla; sus politicas y el
-- trigger de alta los pone 001/002), decks, cards (sin las columnas de 003),
-- deck_likes, funciones toggle_deck_like / increment_downloads, bucket
-- 'avatars' y sus politicas. pronunciation_attempts la crea 004.
-- Idempotente: se puede correr mas de una vez.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- profiles (misma definicion que 001 + columnas de 002; 001 y 002 usan
-- "if not exists", asi que no chocan). RLS y politicas: las crea 001.
-- Se crea aqui porque decks.user_id necesita la FK a profiles para que
-- PostgREST resuelva los embeds `profiles:user_id(...)` y `decks!inner(...)`.
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade not null primary key,
  current_streak int default 0,
  longest_streak int default 0,
  last_completed_date timestamptz,
  streak_shields_count int default 0,
  updated_at timestamptz default now(),
  full_name text,
  avatar_url text,
  username text
);
alter table public.profiles enable row level security;
create index if not exists profiles_current_streak_idx on public.profiles (current_streak desc);

-- Usuarios que ya existan sin perfil (la FK de decks lo exige).
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- decks
-- -----------------------------------------------------------------------------
create table if not exists public.decks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  user_id uuid references public.profiles(id) on delete cascade, -- null solo en mazos de invitado (nunca llegan a la nube)
  daily_new_limit int check (daily_new_limit is null or daily_new_limit between 1 and 100),
  is_public boolean not null default false,
  likes_count int not null default 0,
  downloads_count int not null default 0,
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists decks_user_created_idx on public.decks (user_id, created_at desc);
create index if not exists decks_public_likes_idx on public.decks (likes_count desc) where is_public;

-- -----------------------------------------------------------------------------
-- cards  (image_url, audio_url, audio_source los agrega 003)
-- -----------------------------------------------------------------------------
create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references public.decks(id) on delete cascade,
  front_word text not null,
  definition text not null default '',
  spanish_meaning text not null default '',
  phonetic text,
  examples text[] not null default '{}',
  example_sentence text, -- solo lo usa la API (import/fork/preview)
  status text not null default 'new' check (status in ('new','learning','review','mastered')),
  next_review_at timestamptz,
  "interval" int not null default 0,        -- dias
  ease_factor double precision not null default 2.5,
  created_at timestamptz not null default now()
);
create index if not exists cards_deck_created_idx on public.cards (deck_id, created_at);

-- -----------------------------------------------------------------------------
-- deck_likes  (solo la toca la API con service role, via toggle_deck_like)
-- -----------------------------------------------------------------------------
create table if not exists public.deck_likes (
  deck_id uuid not null references public.decks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (deck_id, user_id)
);
create index if not exists deck_likes_user_idx on public.deck_likes (user_id);

-- -----------------------------------------------------------------------------
-- Contadores: el cliente (anon/authenticated) no puede fijarlos; solo la API
-- (service role) y las funciones. La app sube likes_count/downloads_count = 0
-- al crear/migrar mazos, y eso se respeta; cualquier otro valor se ignora.
-- -----------------------------------------------------------------------------
create or replace function public.protect_deck_counters()
returns trigger
language plpgsql
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.likes_count := 0;
      new.downloads_count := 0;
    else
      new.likes_count := old.likes_count;
      new.downloads_count := old.downloads_count;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_deck_counters_trg on public.decks;
create trigger protect_deck_counters_trg
  before insert or update on public.decks
  for each row execute function public.protect_deck_counters();

-- -----------------------------------------------------------------------------
-- RPC (las llama la API con service role; no expuestas al cliente porque
-- reciben user_id por parametro y cualquiera podria suplantar a otro)
-- -----------------------------------------------------------------------------
create or replace function public.toggle_deck_like(p_deck_id uuid, p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.deck_likes where deck_id = p_deck_id and user_id = p_user_id;
  if found then
    update public.decks set likes_count = greatest(likes_count - 1, 0) where id = p_deck_id;
    return false;
  end if;

  insert into public.deck_likes (deck_id, user_id) values (p_deck_id, p_user_id)
  on conflict do nothing;
  if found then
    update public.decks set likes_count = likes_count + 1 where id = p_deck_id;
  end if;
  return true;
end;
$$;

create or replace function public.increment_downloads(p_deck_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.decks set downloads_count = downloads_count + 1 where id = p_deck_id;
$$;

revoke execute on function public.toggle_deck_like(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.increment_downloads(uuid) from public, anon, authenticated;
grant execute on function public.toggle_deck_like(uuid, uuid) to service_role;
grant execute on function public.increment_downloads(uuid) to service_role;

-- -----------------------------------------------------------------------------
-- RLS: decks
-- -----------------------------------------------------------------------------
alter table public.decks enable row level security;

drop policy if exists "decks_select_own_or_public" on public.decks;
create policy "decks_select_own_or_public" on public.decks
  for select using (is_public or auth.uid() = user_id);

drop policy if exists "decks_insert_own" on public.decks;
create policy "decks_insert_own" on public.decks
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "decks_update_own" on public.decks;
create policy "decks_update_own" on public.decks
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "decks_delete_own" on public.decks;
create policy "decks_delete_own" on public.decks
  for delete to authenticated using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- RLS: cards (heredan permisos del mazo)
-- -----------------------------------------------------------------------------
alter table public.cards enable row level security;

drop policy if exists "cards_select_own_or_public_deck" on public.cards;
create policy "cards_select_own_or_public_deck" on public.cards
  for select using (
    exists (select 1 from public.decks d
            where d.id = cards.deck_id and (d.is_public or d.user_id = auth.uid()))
  );

drop policy if exists "cards_insert_own_deck" on public.cards;
create policy "cards_insert_own_deck" on public.cards
  for insert to authenticated with check (
    exists (select 1 from public.decks d where d.id = cards.deck_id and d.user_id = auth.uid())
  );

drop policy if exists "cards_update_own_deck" on public.cards;
create policy "cards_update_own_deck" on public.cards
  for update to authenticated
  using (exists (select 1 from public.decks d where d.id = cards.deck_id and d.user_id = auth.uid()))
  with check (exists (select 1 from public.decks d where d.id = cards.deck_id and d.user_id = auth.uid()));

drop policy if exists "cards_delete_own_deck" on public.cards;
create policy "cards_delete_own_deck" on public.cards
  for delete to authenticated using (
    exists (select 1 from public.decks d where d.id = cards.deck_id and d.user_id = auth.uid())
  );

-- -----------------------------------------------------------------------------
-- RLS: deck_likes (el cliente no escribe; solo puede ver los suyos)
-- -----------------------------------------------------------------------------
alter table public.deck_likes enable row level security;

drop policy if exists "deck_likes_select_own" on public.deck_likes;
create policy "deck_likes_select_own" on public.deck_likes
  for select to authenticated using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- Storage: bucket publico 'avatars' (avatares y multimedia de tarjetas)
--   avatares:        {user_id}/{timestamp}.{ext}
--   media tarjetas:  cards/{user_id}/{deck_id}/{image|audio}-{timestamp}.{ext}
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('avatars', 'avatars', true, 10485760)
on conflict (id) do update set public = true;

drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read" on storage.objects
  for select using (bucket_id = 'avatars');

drop policy if exists "avatars_insert_own_folder" on storage.objects;
create policy "avatars_insert_own_folder" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'avatars' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or ((storage.foldername(name))[1] = 'cards' and (storage.foldername(name))[2] = auth.uid()::text)
    )
  );

-- upsert:true en el cliente exige tambien update
drop policy if exists "avatars_update_own_folder" on storage.objects;
create policy "avatars_update_own_folder" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'avatars' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or ((storage.foldername(name))[1] = 'cards' and (storage.foldername(name))[2] = auth.uid()::text)
    )
  )
  with check (
    bucket_id = 'avatars' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or ((storage.foldername(name))[1] = 'cards' and (storage.foldername(name))[2] = auth.uid()::text)
    )
  );

drop policy if exists "avatars_delete_own_folder" on storage.objects;
create policy "avatars_delete_own_folder" on storage.objects
  for delete to authenticated using (
    bucket_id = 'avatars' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or ((storage.foldername(name))[1] = 'cards' and (storage.foldername(name))[2] = auth.uid()::text)
    )
  );
