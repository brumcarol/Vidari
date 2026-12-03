-- =====================================================================
-- VIDARI — migração 0001: fundação
-- Entidades centrais compartilhadas + aparência + visualizações.
-- Todas as tabelas: user_id preenchido automaticamente (auth.uid()),
-- Row Level Security ativado e exclusão suave (deleted_at).
-- Executar UMA vez no SQL Editor do Supabase. Roda dentro de uma transação:
-- se qualquer comando falhar, nada é criado.
-- =====================================================================

begin;

create extension if not exists "pgcrypto";

-- Tipos fixos ---------------------------------------------------------
create type pillar_key as enum ('financas', 'estudos', 'espiritualidade', 'saude', 'beleza');
create type stored_status as enum ('pendente', 'em_andamento', 'concluido', 'cancelado', 'pausado');
-- "atrasado" não é gravado: é calculado pela data no aplicativo.

-- Função utilitária: atualiza updated_at ------------------------------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Macro mental: cada tabela segue o mesmo padrão de colunas base -------
-- id uuid, user_id uuid, created_at, updated_at, deleted_at

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 500),
  notes text,
  area text not null,
  pillar pillar_key,
  status stored_status not null default 'pendente',
  due_date date,
  due_time text check (due_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  project_id uuid,
  goal_id uuid,
  recurrence text,
  completed_at timestamptz,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 500),
  notes text,
  pillar pillar_key,
  date date not null,
  start_time text check (start_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  end_time text check (end_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  all_day boolean not null default false,
  location text,
  recurrence text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  pillar pillar_key,
  weekdays smallint[] not null default '{}',
  archived boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete cascade,
  date date not null,
  done boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (habit_id, date)
);

create table public.routine_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  start_time text not null check (start_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  end_time text check (end_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  weekdays smallint[] not null default '{}',
  pillar pillar_key,
  habit_id uuid references public.habits(id) on delete set null,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  pillar pillar_key,
  status stored_status not null default 'pendente',
  target_date date,
  progress smallint not null default 0 check (progress between 0 and 100),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  pillar pillar_key,
  status stored_status not null default 'pendente',
  goal_id uuid references public.goals(id) on delete set null,
  start_date date,
  due_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.tasks
  add constraint tasks_project_fk foreign key (project_id) references public.projects(id) on delete set null,
  add constraint tasks_goal_fk foreign key (goal_id) references public.goals(id) on delete set null;

create table public.entity_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  from_type text not null,
  from_id uuid not null,
  to_type text not null,
  to_id uuid not null,
  relation text not null default 'related',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Sistema de visualizações
create table public.views (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  page_key text not null,
  source text not null,
  type text not null,
  name text not null,
  position double precision not null default 0,
  config jsonb not null default '{"filters":[],"match":"all","sorts":[]}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Personalização em camadas (global + exceções por página)
create table public.appearance_layers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  scope text not null check (scope in ('global', 'page')),
  page_key text,
  tokens jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check ((scope = 'global' and page_key is null) or (scope = 'page' and page_key is not null))
);
create unique index appearance_layers_unique on public.appearance_layers (user_id, scope, coalesce(page_key, ''));

-- Layout do Dashboard
create table public.dashboard_layouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null default 'Principal',
  widgets jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Índices de consulta frequente
create index on public.tasks (user_id, area) where deleted_at is null;
create index on public.tasks (user_id, due_date) where deleted_at is null;
create index on public.events (user_id, date) where deleted_at is null;
create index on public.habit_logs (user_id, date);
create index on public.views (user_id, page_key);

-- RLS + gatilhos para todas as tabelas ---------------------------------
do $$
declare t text;
begin
  foreach t in array array['tasks','events','habits','habit_logs','routine_blocks','goals','projects','entity_links','views','appearance_layers','dashboard_layouts']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "%1$s_select_own" on public.%1$I for select using (user_id = auth.uid())', t);
    execute format('create policy "%1$s_insert_own" on public.%1$I for insert with check (user_id = auth.uid())', t);
    execute format('create policy "%1$s_update_own" on public.%1$I for update using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('create policy "%1$s_delete_own" on public.%1$I for delete using (user_id = auth.uid())', t);
    execute format('create trigger %1$s_touch before update on public.%1$I for each row execute function public.touch_updated_at()', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end $$;

commit;
