-- =====================================================================
-- VIDARI — Pilar Espiritualidade: Bruxaria, Pombagira, os quatro livros
-- digitais, Tarô, Baralho Cigano, Sonhos, Rota do Ano e Conexão
-- Somente ADICIONA tabelas e colunas novas (não apaga nem muda dados existentes):
--  • spirit_nodes: tudo o que é página (capas dos livros, capítulos, páginas,
--    fichas, práticas, modelos, cartas, métodos, celebrações, propriedades,
--    tipos de prática, dúvidas e fontes). "book" separa Bruxaria de Pombagira.
--  • spirit_records: tudo o que tem data (cada realização de uma prática, o
--    plano e o relato do ano de uma celebração, tiragens e sonhos). Apagar a
--    ficha não apaga os registros dela.
--  • spirit_versions: versões anteriores das páginas, para recuperar.
--  • routine_blocks ganha a tradição, a ficha do ritual e as fases da Lua.
-- As relações usam as Ligações que já existem (entity_links).
-- Tudo é privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.spirit_nodes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  book text not null check (book in ('bruxaria-grimorio', 'bruxaria-sombras', 'pombagira-grimorio', 'pombagira-sombras', 'taro', 'cigano', 'ano', 'catalogo')),
  kind text not null check (kind in ('livro', 'capitulo', 'pagina', 'ficha', 'pratica', 'modelo', 'carta', 'metodo', 'celebracao', 'propriedade', 'tipo', 'duvida', 'fonte')),
  parent_id uuid references public.spirit_nodes(id) on delete set null,
  title text not null check (char_length(title) between 1 and 300),
  subtitle text check (char_length(subtitle) <= 400),
  summary text check (char_length(summary) <= 8000),
  icon text check (char_length(icon) <= 3000),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  -- imagem enviada (midia:...) ou link
  image text check (char_length(image) <= 3000),
  look jsonb not null default '{}' check (jsonb_typeof(look) = 'object' and pg_column_size(look) <= 20000),
  -- o texto em blocos (o mesmo editor dos Estudos)
  blocks jsonb not null default '[]' check (jsonb_typeof(blocks) = 'array' and pg_column_size(blocks) <= 2000000),
  plain text check (char_length(plain) <= 400000),
  -- campos da ficha ou do modelo: [{ "id", "label", "type", "origin", "value", "photos" }]
  fields jsonb not null default '[]' check (jsonb_typeof(fields) = 'array' and pg_column_size(fields) <= 1000000),
  template_id uuid references public.spirit_nodes(id) on delete set null,
  property_ids uuid[] not null default '{}' check (cardinality(property_ids) <= 60),
  type_id uuid references public.spirit_nodes(id) on delete set null,
  status text check (char_length(status) <= 40),
  study text not null default 'nao_estudado' check (study in ('nao_estudado', 'em_andamento', 'estudado', 'revisar')),
  study_blocks jsonb not null default '[]' check (jsonb_typeof(study_blocks) = 'array' and pg_column_size(study_blocks) <= 2000000),
  resources jsonb not null default '[]' check (jsonb_typeof(resources) = 'array' and pg_column_size(resources) <= 200000),
  materials jsonb not null default '[]' check (jsonb_typeof(materials) = 'array' and pg_column_size(materials) <= 200000),
  meta jsonb not null default '{}' check (jsonb_typeof(meta) = 'object' and pg_column_size(meta) <= 100000),
  favorite boolean not null default false,
  builtin_key text check (char_length(builtin_key) <= 160),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.spirit_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('realizacao', 'ano', 'tiragem', 'sonho')),
  node_id uuid references public.spirit_nodes(id) on delete set null,
  area text check (char_length(area) <= 40),
  title text not null default '' check (char_length(title) <= 300),
  date date,
  time text check (time is null or time ~ '^\d{2}:\d{2}$'),
  year integer check (year is null or year between 1900 and 2300),
  done boolean not null default false,
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 1000000),
  node_ids uuid[] not null default '{}' check (cardinality(node_ids) <= 200),
  cards jsonb not null default '[]' check (jsonb_typeof(cards) = 'array' and pg_column_size(cards) <= 400000),
  materials jsonb not null default '[]' check (jsonb_typeof(materials) = 'array' and pg_column_size(materials) <= 200000),
  photos text[] not null default '{}' check (cardinality(photos) <= 40),
  links jsonb not null default '[]' check (jsonb_typeof(links) = 'array' and pg_column_size(links) <= 200000),
  favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.spirit_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  node_id uuid not null references public.spirit_nodes(id) on delete cascade,
  snapshot jsonb not null default '{}' check (jsonb_typeof(snapshot) = 'object' and pg_column_size(snapshot) <= 3000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.routine_blocks add column if not exists spirit_area text check (char_length(spirit_area) <= 40);
alter table public.routine_blocks add column if not exists spirit_node_id uuid references public.spirit_nodes(id) on delete set null;
alter table public.routine_blocks add column if not exists moon_phases text[] not null default '{}' check (cardinality(moon_phases) <= 8);

create index if not exists spirit_nodes_book_idx on public.spirit_nodes (user_id, book);
create index if not exists spirit_nodes_parent_idx on public.spirit_nodes (parent_id);
create index if not exists spirit_nodes_template_idx on public.spirit_nodes (template_id);
create index if not exists spirit_nodes_type_idx on public.spirit_nodes (type_id);
create index if not exists spirit_records_node_idx on public.spirit_records (node_id);
create index if not exists spirit_records_date_idx on public.spirit_records (user_id, date);
create index if not exists spirit_versions_node_idx on public.spirit_versions (node_id);
create index if not exists routine_blocks_spirit_node_idx on public.routine_blocks (spirit_node_id);

-- Segurança: cada pessoa só vê e mexe nos próprios registros
do $$
declare t text;
begin
  foreach t in array array['spirit_nodes', 'spirit_records', 'spirit_versions'] loop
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

commit;
