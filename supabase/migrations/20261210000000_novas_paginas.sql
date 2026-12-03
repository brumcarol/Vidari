-- =====================================================================
-- VIDARI — migração 0008: páginas novas
-- Somente ADICIONA estruturas (não altera nem apaga dados existentes):
--  • Casa: house_rooms (cômodos) e house_tasks (catálogo de tarefas);
--    a Rotina da casa usa a rotina que já existe (routine_blocks.house_task_id).
--  • wishlist_items: a Wishlist (a Casa mostra só as coisas da casa).
--  • Metas: colunas novas em goals (como medir, meta, valor atual, marcos…).
--  • places: Explorar (lugares para conhecer).
--  • inspirations: Inspirações (categorias e subcategorias com links).
--  • genres: Gêneros e subgêneros.
--  • titles e franchises: Filmes e Séries (temporadas e episódios dentro).
--  • books e shelf_items: Biblioteca e Estante (enfeites e ajustes).
--  • reviews: Avaliações (escrita guiada) de filmes, séries e livros.
--  • hobbies: Hobbies (com fotos e diário).
--  • draws: histórico do Sorteio.
--  • Armazenamento "midia" (privado): fotos de lugares, pôsteres, capas,
--    lombadas, hobbies e enfeites. Cada pessoa só vê a própria pasta.
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

-- ---------- Casa ----------
create table if not exists public.house_rooms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  icon text check (char_length(icon) <= 40),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.house_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  room_id uuid references public.house_rooms(id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  frequency text not null default 'semanal' check (frequency in ('diario', 'semanal', 'mensal')),
  weekdays smallint[] not null default '{}' check (cardinality(weekdays) <= 7),
  month_days smallint[] not null default '{}' check (cardinality(month_days) <= 31),
  time_of_day text check (time_of_day ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  period text check (period in ('manha', 'tarde', 'noite')),
  minutes smallint check (minutes between 0 and 1440),
  effort text check (effort in ('leve', 'medio', 'pesado')),
  description text check (char_length(description) <= 4000),
  steps jsonb not null default '[]' check (jsonb_typeof(steps) = 'array' and pg_column_size(steps) <= 30000),
  products text[] not null default '{}' check (cardinality(products) <= 50),
  cautions text check (char_length(cautions) <= 2000),
  tips text check (char_length(tips) <= 2000),
  last_done date,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.routine_blocks add column if not exists house_task_id uuid references public.house_tasks(id) on delete cascade;

-- ---------- Wishlist ----------
create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  area text check (char_length(area) <= 40),
  room_id uuid references public.house_rooms(id) on delete set null,
  priority text check (priority in ('alta', 'media', 'baixa')),
  price numeric(12, 2) check (price >= 0),
  url text check (char_length(url) <= 2000),
  store text check (char_length(store) <= 120),
  status text not null default 'quero' check (status in ('quero', 'pesquisando', 'comprado')),
  image text check (char_length(image) <= 2000),
  notes text check (char_length(notes) <= 4000),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------- Metas ----------
alter table public.goals add column if not exists measure jsonb not null default '{"kind":"manual"}';
alter table public.goals add column if not exists target numeric(14, 2);
alter table public.goals add column if not exists current numeric(14, 2);
alter table public.goals add column if not exists unit text;
alter table public.goals add column if not exists why text;
alter table public.goals add column if not exists start_date date;
alter table public.goals add column if not exists milestones jsonb not null default '[]';
alter table public.goals add column if not exists reflections text;
alter table public.goals drop constraint if exists goals_measure_check;
alter table public.goals add constraint goals_measure_check check (jsonb_typeof(measure) = 'object' and pg_column_size(measure) <= 4000);
alter table public.goals drop constraint if exists goals_milestones_check;
alter table public.goals add constraint goals_milestones_check check (jsonb_typeof(milestones) = 'array' and pg_column_size(milestones) <= 20000);
alter table public.goals drop constraint if exists goals_texts_check;
alter table public.goals add constraint goals_texts_check check (char_length(unit) <= 30 and char_length(why) <= 4000 and char_length(reflections) <= 20000);

-- ---------- Explorar ----------
create table if not exists public.places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  kind text check (char_length(kind) <= 60),
  photo text check (char_length(photo) <= 2000),
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array' and pg_column_size(photos) <= 20000),
  address text check (char_length(address) <= 400),
  city text check (char_length(city) <= 120),
  map_url text check (char_length(map_url) <= 2000),
  hours text check (char_length(hours) <= 300),
  price text check (char_length(price) <= 200),
  best_time text check (char_length(best_time) <= 300),
  with_whom text check (char_length(with_whom) <= 200),
  links jsonb not null default '[]' check (jsonb_typeof(links) = 'array' and pg_column_size(links) <= 10000),
  tags text[] not null default '{}' check (cardinality(tags) <= 30),
  notes text check (char_length(notes) <= 4000),
  status text not null default 'quero' check (status in ('quero', 'planejado', 'visitado')),
  visit_event_id uuid references public.events(id) on delete set null,
  visited_on date,
  rating numeric(2, 1) check (rating between 0 and 5),
  review jsonb not null default '{}' check (jsonb_typeof(review) = 'object' and pg_column_size(review) <= 30000),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------- Inspirações ----------
create table if not exists public.inspirations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  parent_id uuid references public.inspirations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  pillar pillar_key,
  area text check (char_length(area) <= 40),
  description text check (char_length(description) <= 2000),
  links jsonb not null default '{}' check (jsonb_typeof(links) = 'object' and pg_column_size(links) <= 20000),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------- Gêneros ----------
create table if not exists public.genres (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  parent_id uuid references public.genres(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  applies_to text[] not null default '{filme,serie,livro}' check (applies_to <@ array['filme', 'serie', 'livro']),
  description text check (char_length(description) <= 4000),
  vibe text[] not null default '{}' check (cardinality(vibe) <= 40),
  examples text check (char_length(examples) <= 4000),
  refs jsonb not null default '[]' check (jsonb_typeof(refs) = 'array' and pg_column_size(refs) <= 20000),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------- Filmes e Séries ----------
create table if not exists public.franchises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  notes text check (char_length(notes) <= 4000),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.titles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('filme', 'serie')),
  title text not null check (char_length(title) between 1 and 300),
  original_title text check (char_length(original_title) <= 300),
  year smallint check (year between 1870 and 2200),
  genre_ids uuid[] not null default '{}' check (cardinality(genre_ids) <= 20),
  platform text check (char_length(platform) <= 80),
  status text not null default 'quero' check (status in ('quero', 'assistindo', 'finalizado', 'pausado', 'abandonado')),
  poster text check (char_length(poster) <= 2000),
  synopsis text check (char_length(synopsis) <= 6000),
  creators text check (char_length(creators) <= 1000),
  cast_list text check (char_length(cast_list) <= 2000),
  minutes smallint check (minutes between 0 and 1500),
  rating numeric(2, 1) check (rating between 0 and 5),
  started_on date,
  finished_on date,
  watched_with text check (char_length(watched_with) <= 200),
  franchise_id uuid references public.franchises(id) on delete set null,
  franchise_order smallint,
  seasons jsonb not null default '[]' check (jsonb_typeof(seasons) = 'array' and pg_column_size(seasons) <= 200000),
  characters jsonb not null default '[]' check (jsonb_typeof(characters) = 'array' and pg_column_size(characters) <= 60000),
  soundtrack jsonb not null default '[]' check (jsonb_typeof(soundtrack) = 'array' and pg_column_size(soundtrack) <= 30000),
  favorites jsonb not null default '[]' check (jsonb_typeof(favorites) = 'array' and pg_column_size(favorites) <= 30000),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------- Biblioteca ----------
create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  author text check (char_length(author) <= 300),
  publisher text check (char_length(publisher) <= 200),
  year smallint check (year between 0 and 2200),
  isbn text check (char_length(isbn) <= 20),
  pages smallint check (pages between 1 and 30000),
  format text check (format in ('bolso', 'padrao', 'grande', 'outro')),
  width_cm numeric(4, 1) check (width_cm between 3 and 60),
  height_cm numeric(4, 1) check (height_cm between 5 and 80),
  thickness_cm numeric(4, 1) check (thickness_cm between 0.1 and 30),
  cover_type text check (cover_type in ('brochura', 'capa_dura')),
  cover text check (char_length(cover) <= 2000),
  spine jsonb not null default '{}' check (jsonb_typeof(spine) = 'object' and pg_column_size(spine) <= 4000),
  genre_ids uuid[] not null default '{}' check (cardinality(genre_ids) <= 20),
  status text not null default 'quero' check (status in ('quero', 'lendo', 'lido', 'abandonado')),
  current_page smallint check (current_page >= 0),
  started_on date,
  finished_on date,
  rating numeric(2, 1) check (rating between 0 and 5),
  book_format text check (book_format in ('fisico', 'ebook', 'audio')),
  language text check (char_length(language) <= 40),
  series_name text check (char_length(series_name) <= 200),
  series_order smallint,
  bought_at text check (char_length(bought_at) <= 200),
  lent_to text check (char_length(lent_to) <= 200),
  shelf_pose text not null default 'em_pe' check (shelf_pose in ('em_pe', 'inclinado_dir', 'inclinado_esq', 'deitado')),
  stack_on uuid references public.books(id) on delete set null,
  quotes jsonb not null default '[]' check (jsonb_typeof(quotes) = 'array' and pg_column_size(quotes) <= 60000),
  reading_log jsonb not null default '[]' check (jsonb_typeof(reading_log) = 'array' and pg_column_size(reading_log) <= 60000),
  synopsis text check (char_length(synopsis) <= 6000),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.shelf_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (char_length(kind) between 1 and 40),
  image text check (char_length(image) <= 2000),
  shelf smallint not null default 0 check (shelf between 0 and 200),
  position double precision not null default 0,
  size numeric(4, 2) not null default 1 check (size between 0.2 and 4),
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------- Avaliações ----------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('filme', 'serie', 'temporada', 'episodio', 'franquia', 'livro')),
  target_id uuid not null,
  season smallint,
  episode smallint,
  status text not null default 'rascunho' check (status in ('rascunho', 'feita')),
  rating numeric(2, 1) check (rating between 0 and 5),
  feelings text[] not null default '{}' check (cardinality(feelings) <= 30),
  answers jsonb not null default '{}' check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) <= 100000),
  aspects jsonb not null default '{}' check (jsonb_typeof(aspects) = 'object' and pg_column_size(aspects) <= 4000),
  finished_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------- Hobbies ----------
create table if not exists public.hobbies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  category text check (char_length(category) <= 80),
  pillar pillar_key,
  status text not null default 'quero' check (status in ('quero', 'praticando', 'pausado')),
  cover text check (char_length(cover) <= 2000),
  description text check (char_length(description) <= 4000),
  materials text check (char_length(materials) <= 4000),
  links jsonb not null default '[]' check (jsonb_typeof(links) = 'array' and pg_column_size(links) <= 20000),
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array' and pg_column_size(photos) <= 60000),
  journal jsonb not null default '[]' check (jsonb_typeof(journal) = 'array' and pg_column_size(journal) <= 100000),
  started_on date,
  last_practiced date,
  rating numeric(2, 1) check (rating between 0 and 5),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------- Sorteio ----------
create table if not exists public.draws (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('filme', 'serie', 'livro', 'hobby')),
  target_id uuid not null,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------- Segurança, índices e sincronização (todas as tabelas novas) ----------
do $$
declare t text;
begin
  foreach t in array array['house_rooms','house_tasks','wishlist_items','places','inspirations','genres','franchises','titles','books','shelf_items','reviews','hobbies','draws']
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

create index if not exists house_tasks_room_idx on public.house_tasks (room_id);
create index if not exists reviews_target_idx on public.reviews (target_type, target_id);
create index if not exists routine_blocks_house_task_idx on public.routine_blocks (house_task_id);

-- ---------- Armazenamento de fotos (privado; cada pessoa só a própria pasta) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('midia', 'midia', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "midia_select_own" on storage.objects;
drop policy if exists "midia_insert_own" on storage.objects;
drop policy if exists "midia_update_own" on storage.objects;
drop policy if exists "midia_delete_own" on storage.objects;
create policy "midia_select_own" on storage.objects for select to authenticated using (bucket_id = 'midia' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "midia_insert_own" on storage.objects for insert to authenticated with check (bucket_id = 'midia' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "midia_update_own" on storage.objects for update to authenticated using (bucket_id = 'midia' and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id = 'midia' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "midia_delete_own" on storage.objects for delete to authenticated using (bucket_id = 'midia' and (storage.foldername(name))[1] = auth.uid()::text);

commit;
