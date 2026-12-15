-- =====================================================================
-- VIDARI — Minha identidade visual (subpágina da Beleza)
-- Somente ADICIONA tabelas novas (não apaga nem muda dados existentes):
--  • visual_categories: as categorias que ela cria (Universo estético e Arquivo visual).
--  • visual_refs: cada referência do Arquivo visual (a imagem fica guardada UMA vez só;
--    as categorias e os painéis só apontam para ela).
--  • visual_palettes: as paletas de cores (sem limite).
--  • visual_looks: as combinações do Laboratório (e as variações delas).
--  • visual_panels: os painéis de inspiração (elementos, fundo, modelo, status).
--  • visual_panel_versions: o histórico de versões de cada painel.
--  • visual_answers: as respostas da Jornada e dos testes (uma por pergunta, editável).
--  • visual_traits: o perfil, o estilo atual, o desejado e as hipóteses (aceitas/recusadas).
--  • visual_library: estilos e termos criados por ela e as marcações dos que vêm no app.
--  • visual_snapshots: Minha evolução — retratos congelados de um momento.
-- Tudo é privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.visual_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text check (char_length(description) <= 2000),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  -- universo = Meu universo estético; arquivo = só para organizar o Arquivo visual
  kind text not null default 'universo' check (kind in ('universo', 'arquivo')),
  favorite boolean not null default false,
  archived boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.visual_refs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  image text check (char_length(image) <= 2000),
  title text not null check (char_length(title) between 1 and 200),
  description text check (char_length(description) <= 4000),
  source_url text check (char_length(source_url) <= 2000),
  category_ids uuid[] not null default '{}' check (cardinality(category_ids) <= 100),
  style_keys text[] not null default '{}' check (cardinality(style_keys) <= 40),
  tags text[] not null default '{}' check (cardinality(tags) <= 40),
  colors text[] not null default '{}' check (cardinality(colors) <= 12),
  date date,
  favorite boolean not null default false,
  archived boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.visual_palettes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  -- [{ id, hex, name?, role: principal | complementar | apoio | destaque, note? }]
  colors jsonb not null default '[]' check (jsonb_typeof(colors) = 'array' and pg_column_size(colors) <= 20000),
  notes text check (char_length(notes) <= 4000),
  tags text[] not null default '{}' check (cardinality(tags) <= 30),
  favorite boolean not null default false,
  archived boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.visual_looks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  -- { <parte>: { color?, label?, refId?, texture? } } — roupa, sapato, bolsa, acessórios, maquiagem, cabelo, estampa, textura
  parts jsonb not null default '{}' check (jsonb_typeof(parts) = 'object' and pg_column_size(parts) <= 20000),
  base_id uuid references public.visual_looks(id) on delete set null,
  notes text check (char_length(notes) <= 4000),
  tags text[] not null default '{}' check (cardinality(tags) <= 30),
  favorite boolean not null default false,
  archived boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.visual_panels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  description text check (char_length(description) <= 4000),
  template text check (char_length(template) <= 40),
  status text not null default 'rascunho' check (status in ('rascunho', 'andamento', 'pronto')),
  background text check (char_length(background) <= 40),
  width integer not null default 1200 check (width between 200 and 6000),
  height integer not null default 900 check (height between 200 and 6000),
  -- os elementos (imagem → refId do Arquivo, texto, cor, forma, textura), em camadas
  elements jsonb not null default '[]' check (jsonb_typeof(elements) = 'array' and pg_column_size(elements) <= 400000),
  tags text[] not null default '{}' check (cardinality(tags) <= 30),
  favorite boolean not null default false,
  archived boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.visual_panel_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  panel_id uuid not null references public.visual_panels(id) on delete cascade,
  note text check (char_length(note) <= 400),
  background text check (char_length(background) <= 40),
  elements jsonb not null default '[]' check (jsonb_typeof(elements) = 'array' and pg_column_size(elements) <= 400000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.visual_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  stage text not null check (char_length(stage) between 1 and 60),
  question text not null check (char_length(question) between 1 and 80),
  -- gosto | nao_gosto | talvez | nao_sei | nenhuma | pulei | uma opção da pergunta
  choice text check (char_length(choice) <= 200),
  choices text[] not null default '{}' check (cardinality(choices) <= 40),
  text text check (char_length(text) <= 8000),
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.visual_traits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- perfil = Perfil da minha identidade visual; atual / desejado = Meu estilo
  side text not null default 'perfil' check (side in ('perfil', 'atual', 'desejado')),
  topic text not null check (char_length(topic) between 1 and 60),
  text text not null check (char_length(text) between 1 and 2000),
  -- hipotese = sugestão do app ainda sem resposta; aceita; recusada
  status text not null default 'aceita' check (status in ('hipotese', 'aceita', 'recusada')),
  source text check (char_length(source) <= 120),
  image text check (char_length(image) <= 2000),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.visual_library (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('estilo', 'termo')),
  -- os que vêm no app: a chave dele (a marcação e as notas dela); os criados por ela: vazio
  builtin_key text check (char_length(builtin_key) <= 60),
  name text not null check (char_length(name) between 1 and 120),
  description text check (char_length(description) <= 4000),
  -- características, cores, exemplos, parecidos, combinações
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 30000),
  mark text check (mark in ('gostei', 'nao_gostei', 'explorar')),
  notes text check (char_length(notes) <= 4000),
  tags text[] not null default '{}' check (cardinality(tags) <= 30),
  favorite boolean not null default false,
  archived boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.visual_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  date date not null,
  note text check (char_length(note) <= 8000),
  -- cópia congelada: perfil, estilo, paletas, preferências, referências e painéis favoritos
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 400000),
  favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists visual_panel_versions_panel_idx on public.visual_panel_versions (panel_id, created_at);
create index if not exists visual_answers_stage_idx on public.visual_answers (user_id, stage);
create index if not exists visual_looks_base_idx on public.visual_looks (base_id);

-- Segurança: cada pessoa só vê e mexe nos próprios registros
do $$
declare t text;
begin
  foreach t in array array['visual_categories', 'visual_refs', 'visual_palettes', 'visual_looks', 'visual_panels', 'visual_panel_versions', 'visual_answers', 'visual_traits', 'visual_library', 'visual_snapshots'] loop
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
