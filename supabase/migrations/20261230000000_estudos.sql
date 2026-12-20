-- =====================================================================
-- VIDARI — Pilar Estudos: Idiomas, Estudos Pessoais, Curiosidades, Países,
-- Biblioteca, Fichário Geral e Calendário de Estudos
-- Somente ADICIONA tabelas e colunas novas (não apaga nem muda dados existentes):
--  • study_groups: os idiomas, as categorias (de Estudos Pessoais, Curiosidades
--    e dentro de cada nível de idioma) e os continentes. Podem ser criados,
--    renomeados, escondidos, apagados e reordenados.
--  • study_topics: cada tópico de estudo (também cada país), com status,
--    os marcadores Estudei / Fiz exercícios / Revisei, datas e subtópicos.
--  • study_notes: o caderno de cada tópico (um só por tópico, em blocos).
--    O Fichário Geral lê estes mesmos registros: nada é copiado.
--  • study_materials: vídeos, links, PDFs e apostilas de cada tópico.
--    Livros, filmes, séries e músicas NÃO ficam aqui: são os do app,
--    ligados aos estudos pelas Ligações (entity_links).
--  • events ganha study_topic_id e study_group_id: a sessão de estudo é um
--    compromisso do Calendário (o mesmo registro aparece nos dois calendários).
-- Tudo é privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.study_groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- idiomas | pessoais | curiosidades | paises
  area text not null check (area in ('idiomas', 'pessoais', 'curiosidades', 'paises')),
  -- idioma | categoria | continente
  kind text not null default 'categoria' check (kind in ('idioma', 'categoria', 'continente')),
  -- a categoria de um nível fica dentro do idioma
  parent_id uuid references public.study_groups(id) on delete cascade,
  -- nível do idioma (A1, A2, B1, B2, C) quando é categoria de um nível
  level text check (level is null or level in ('A1', 'A2', 'B1', 'B2', 'C')),
  name text not null check (char_length(name) between 1 and 160),
  description text check (char_length(description) <= 4000),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  -- emoji ou bandeira
  icon text check (char_length(icon) <= 40),
  -- idioma: { "reference": "Reino Unido", "flag": "🇬🇧", "colors": ["#..."], "level": "A1" }
  meta jsonb not null default '{}' check (jsonb_typeof(meta) = 'object' and pg_column_size(meta) <= 20000),
  -- de onde veio na estrutura inicial (vazio = criada por ela)
  builtin_key text check (char_length(builtin_key) <= 120),
  hidden boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.study_topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  area text not null check (area in ('idiomas', 'pessoais', 'curiosidades', 'paises')),
  -- a categoria, o idioma (ou a categoria do nível) ou o continente
  group_id uuid references public.study_groups(id) on delete set null,
  -- subtópico (página interna de outro tópico)
  parent_id uuid references public.study_topics(id) on delete cascade,
  -- país | tópico
  kind text not null default 'topico' check (kind in ('topico', 'pais')),
  level text check (level is null or level in ('A1', 'A2', 'B1', 'B2', 'C')),
  title text not null check (char_length(title) between 1 and 200),
  description text check (char_length(description) <= 4000),
  objective text check (char_length(objective) <= 4000),
  status text not null default 'nao_iniciei' check (status in ('nao_iniciei', 'ja_iniciei', 'em_andamento', 'concluido', 'revisado')),
  studied boolean not null default false,
  exercised boolean not null default false,
  reviewed boolean not null default false,
  started_on date,
  completed_on date,
  favorite boolean not null default false,
  -- país: { "capital": "", "idiomas": "", "moeda": "", "populacao": "", "localizacao": "", "flag": "🇯🇵" }
  info jsonb not null default '{}' check (jsonb_typeof(info) = 'object' and pg_column_size(info) <= 20000),
  builtin_key text check (char_length(builtin_key) <= 120),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.study_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id uuid not null references public.study_topics(id) on delete cascade,
  -- o caderno em blocos: [{ "id", "type": "h1|h2|h3|p|ul|ol|todo|callout|quote|image|link|divider|toggle", "text", "checked", "url", "ref", "color" }]
  blocks jsonb not null default '[]' check (jsonb_typeof(blocks) = 'array' and pg_column_size(blocks) <= 2000000),
  -- o texto puro (para a busca do Fichário)
  plain text check (char_length(plain) <= 400000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.study_materials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id uuid not null references public.study_topics(id) on delete cascade,
  kind text not null default 'link' check (kind in ('video', 'playlist', 'aula', 'documentario', 'link', 'pdf', 'apostila', 'outro')),
  title text not null check (char_length(title) between 1 and 300),
  url text check (char_length(url) <= 3000),
  -- arquivo enviado (midia:...)
  file text check (char_length(file) <= 3000),
  notes text check (char_length(notes) <= 4000),
  done boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Sessão de estudo = compromisso do Calendário ligado ao que vai estudar
alter table public.events add column if not exists study_topic_id uuid references public.study_topics(id) on delete set null;
alter table public.events add column if not exists study_group_id uuid references public.study_groups(id) on delete set null;

create index if not exists study_groups_parent_idx on public.study_groups (parent_id);
create index if not exists study_topics_group_idx on public.study_topics (group_id);
create index if not exists study_topics_parent_idx on public.study_topics (parent_id);
create unique index if not exists study_notes_topic_idx on public.study_notes (topic_id);
create index if not exists study_materials_topic_idx on public.study_materials (topic_id);
create index if not exists events_study_topic_idx on public.events (study_topic_id);
create index if not exists events_study_group_idx on public.events (study_group_id);

-- Segurança: cada pessoa só vê e mexe nos próprios registros
do $$
declare t text;
begin
  foreach t in array array['study_groups', 'study_topics', 'study_notes', 'study_materials'] loop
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
