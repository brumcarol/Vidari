-- =====================================================================
-- VIDARI — Ouvir › Artistas: as bandas, os cantores e as cantoras
-- Somente ADICIONA a tabela music_artists (não apaga nem muda nada).
-- As músicas e os álbuns continuam onde estão: o app junta pelo nome do artista.
-- É tudo privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.music_artists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  kind text check (kind in ('banda', 'cantora', 'cantor')),
  photo text check (char_length(photo) <= 2000),
  genre_ids uuid[] not null default '{}' check (cardinality(genre_ids) <= 20),
  country text check (char_length(country) <= 80),
  since text check (char_length(since) <= 80),
  url text check (url is null or (char_length(url) <= 2000 and url ~ '^https?://')),
  members jsonb not null default '[]' check (jsonb_typeof(members) = 'array' and pg_column_size(members) <= 200000),
  shows jsonb not null default '[]' check (jsonb_typeof(shows) = 'array' and pg_column_size(shows) <= 200000),
  notes text check (char_length(notes) <= 20000),
  rating numeric(2, 1) check (rating between 0 and 5),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists music_artists_user_idx on public.music_artists (user_id);

alter table public.music_artists enable row level security;
revoke all on public.music_artists from anon;
grant select, insert, update, delete on public.music_artists to authenticated;
drop policy if exists "music_artists_select_own" on public.music_artists;
drop policy if exists "music_artists_insert_own" on public.music_artists;
drop policy if exists "music_artists_update_own" on public.music_artists;
drop policy if exists "music_artists_delete_own" on public.music_artists;
create policy "music_artists_select_own" on public.music_artists for select using (user_id = auth.uid());
create policy "music_artists_insert_own" on public.music_artists for insert with check (user_id = auth.uid());
create policy "music_artists_update_own" on public.music_artists for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "music_artists_delete_own" on public.music_artists for delete using (user_id = auth.uid());
drop trigger if exists music_artists_touch on public.music_artists;
create trigger music_artists_touch before update on public.music_artists for each row execute function public.touch_updated_at();

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'music_artists') then
    alter publication supabase_realtime add table public.music_artists;
  end if;
end $$;

commit;
