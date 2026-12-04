-- =====================================================================
-- VIDARI — migração 0010: ajustes de gêneros, avaliações e preferências
-- Somente ADICIONA estruturas (não apaga dados existentes):
--  • genres.color: a cor de cada gênero/subgênero (#rrggbb).
--  • genres.answers: as respostas das perguntas guiadas do gênero.
--  • genres.music: músicas e artistas que combinam com o gênero.
--  • reviews: passa a aceitar avaliação de lugar (Explorar) e ganha
--    links (“me lembra”: filmes, livros, playlists…).
--  • preferences: suas escolhas da página (cores das fases da Lua,
--    etiquetas da Lua, perguntas próprias das avaliações, etc.).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

alter table public.genres add column if not exists color text;
alter table public.genres drop constraint if exists genres_color_check;
alter table public.genres add constraint genres_color_check check (color is null or color ~ '^#[0-9a-fA-F]{6}$');
alter table public.genres add column if not exists answers jsonb not null default '{}'::jsonb;
alter table public.genres drop constraint if exists genres_answers_check;
alter table public.genres add constraint genres_answers_check check (jsonb_typeof(answers) = 'object');
alter table public.genres add column if not exists music text[] not null default '{}';

alter table public.reviews drop constraint if exists reviews_target_type_check;
alter table public.reviews add constraint reviews_target_type_check check (target_type in ('filme','serie','temporada','episodio','franquia','livro','lugar'));
alter table public.reviews add column if not exists links jsonb not null default '[]'::jsonb;
alter table public.reviews drop constraint if exists reviews_links_check;
alter table public.reviews add constraint reviews_links_check check (jsonb_typeof(links) = 'array');

create table if not exists public.preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key text not null check (char_length(key) between 1 and 80),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists preferences_user_idx on public.preferences (user_id);

alter table public.preferences enable row level security;
revoke all on public.preferences from anon;
grant select, insert, update, delete on public.preferences to authenticated;
drop policy if exists "preferences_select_own" on public.preferences;
drop policy if exists "preferences_insert_own" on public.preferences;
drop policy if exists "preferences_update_own" on public.preferences;
drop policy if exists "preferences_delete_own" on public.preferences;
create policy "preferences_select_own" on public.preferences for select using (user_id = auth.uid());
create policy "preferences_insert_own" on public.preferences for insert with check (user_id = auth.uid());
create policy "preferences_update_own" on public.preferences for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "preferences_delete_own" on public.preferences for delete using (user_id = auth.uid());
drop trigger if exists preferences_touch on public.preferences;
create trigger preferences_touch before update on public.preferences for each row execute function public.touch_updated_at();

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'preferences') then
    alter publication supabase_realtime add table public.preferences;
  end if;
end $$;

commit;
