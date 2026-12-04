-- =====================================================================
-- VIDARI — migração 0009: cor dos cômodos e músicas
-- Somente ADICIONA estruturas (não altera nem apaga dados existentes):
--  • house_rooms.color: a cor de cada cômodo (aparece no Calendário e na
--    página principal), no formato #rrggbb.
--  • music_links: os links das suas playlists (Spotify, YouTube ou outro),
--    usados pelo botão de música e pelo bloco Música.
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

alter table public.house_rooms add column if not exists color text;
alter table public.house_rooms drop constraint if exists house_rooms_color_check;
alter table public.house_rooms add constraint house_rooms_color_check check (color is null or color ~ '^#[0-9a-fA-F]{6}$');

create table if not exists public.music_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  url text not null check (char_length(url) <= 2000 and url ~ '^https?://'),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists music_links_user_idx on public.music_links (user_id);

alter table public.music_links enable row level security;
revoke all on public.music_links from anon;
grant select, insert, update, delete on public.music_links to authenticated;
drop policy if exists "music_links_select_own" on public.music_links;
drop policy if exists "music_links_insert_own" on public.music_links;
drop policy if exists "music_links_update_own" on public.music_links;
drop policy if exists "music_links_delete_own" on public.music_links;
create policy "music_links_select_own" on public.music_links for select using (user_id = auth.uid());
create policy "music_links_insert_own" on public.music_links for insert with check (user_id = auth.uid());
create policy "music_links_update_own" on public.music_links for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "music_links_delete_own" on public.music_links for delete using (user_id = auth.uid());
drop trigger if exists music_links_touch on public.music_links;
create trigger music_links_touch before update on public.music_links for each row execute function public.touch_updated_at();

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'music_links') then
    alter publication supabase_realtime add table public.music_links;
  end if;
end $$;

commit;
