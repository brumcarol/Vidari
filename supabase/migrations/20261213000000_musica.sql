-- =====================================================================
-- VIDARI — migração 0011: página Música
-- Somente ADICIONA estruturas (não apaga dados existentes):
--  • music_tracks: as suas músicas (artista, álbum, gênero, clima, link).
--  • music_albums: os seus álbuns (capa, artista, ano, gênero, link).
--  • music_links (as playlists que já existem) ganham descrição, capa,
--    favorita, clima e a lista de músicas na ordem que você escolher;
--    o link passa a ser opcional (playlist só com as suas músicas).
--  • genres: os gêneros também podem valer para Músicas.
--  • pasta privada "midia": aceita também áudio (para o "+ Som seu"),
--    até 5 MB por arquivo.
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

-- ---------- Gêneros também para músicas ----------
alter table public.genres drop constraint if exists genres_applies_to_check;
alter table public.genres add constraint genres_applies_to_check check (applies_to <@ array['filme', 'serie', 'livro', 'musica']);

-- ---------- Álbuns ----------
create table if not exists public.music_albums (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  artist text check (char_length(artist) <= 200),
  year smallint check (year between 1000 and 2200),
  cover text check (char_length(cover) <= 2000),
  url text check (url is null or (char_length(url) <= 2000 and url ~ '^https?://')),
  genre_ids uuid[] not null default '{}' check (cardinality(genre_ids) <= 20),
  moods text[] not null default '{}' check (cardinality(moods) <= 30),
  notes text check (char_length(notes) <= 4000),
  rating numeric(2, 1) check (rating between 0 and 5),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------- Músicas ----------
create table if not exists public.music_tracks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  artist text check (char_length(artist) <= 200),
  album_id uuid references public.music_albums(id) on delete set null,
  url text check (url is null or (char_length(url) <= 2000 and url ~ '^https?://')),
  genre_ids uuid[] not null default '{}' check (cardinality(genre_ids) <= 20),
  moods text[] not null default '{}' check (cardinality(moods) <= 30),
  notes text check (char_length(notes) <= 4000),
  rating numeric(2, 1) check (rating between 0 and 5),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists music_tracks_album_idx on public.music_tracks (album_id);

-- ---------- Playlists (a tabela music_links que já existe) ----------
alter table public.music_links alter column url drop not null;
alter table public.music_links drop constraint if exists music_links_url_check;
alter table public.music_links add constraint music_links_url_check check (url is null or (char_length(url) <= 2000 and url ~ '^https?://'));
alter table public.music_links add column if not exists description text;
alter table public.music_links drop constraint if exists music_links_description_check;
alter table public.music_links add constraint music_links_description_check check (char_length(description) <= 2000);
alter table public.music_links add column if not exists cover text;
alter table public.music_links drop constraint if exists music_links_cover_check;
alter table public.music_links add constraint music_links_cover_check check (char_length(cover) <= 2000);
alter table public.music_links add column if not exists track_ids uuid[] not null default '{}';
alter table public.music_links drop constraint if exists music_links_track_ids_check;
alter table public.music_links add constraint music_links_track_ids_check check (cardinality(track_ids) <= 500);
alter table public.music_links add column if not exists moods text[] not null default '{}';
alter table public.music_links drop constraint if exists music_links_moods_check;
alter table public.music_links add constraint music_links_moods_check check (cardinality(moods) <= 30);
alter table public.music_links add column if not exists favorite boolean not null default false;

-- ---------- Segurança, índices e sincronização das tabelas novas ----------
do $$
declare t text;
begin
  foreach t in array array['music_albums','music_tracks']
  loop
    execute format('create index if not exists %1$s_user_idx on public.%1$I (user_id)', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "%1$s_select_own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_insert_own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_update_own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_delete_own" on public.%1$I', t);
    execute format('create policy "%1$s_select_own" on public.%1$I for select using (user_id = auth.uid())', t);
    execute format('create policy "%1$s_insert_own" on public.%1$I for insert with check (user_id = auth.uid())', t);
    execute format('create policy "%1$s_update_own" on public.%1$I for update using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('create policy "%1$s_delete_own" on public.%1$I for delete using (user_id = auth.uid())', t);
    execute format('drop trigger if exists %1$s_touch on public.%1$I', t);
    execute format('create trigger %1$s_touch before update on public.%1$I for each row execute function public.touch_updated_at()', t);
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------- Pasta privada: fotos e também áudio (até 5 MB) ----------
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/webm']
where id = 'midia';

commit;
