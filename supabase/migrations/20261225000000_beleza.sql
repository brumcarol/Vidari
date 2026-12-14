-- =====================================================================
-- VIDARI — Pilar Beleza
-- Somente ADICIONA tabelas e colunas novas (não apaga nem muda dados existentes):
--  • beauty_areas: as áreas (cabelo, rosto, corpo, unhas…), como os cômodos da Casa.
--  • beauty_cares: o Catálogo de cuidados (passo a passo, produtos usados, fotos…).
--  • beauty_care_logs: o histórico e os resultados de cada cuidado.
--  • beauty_products: os produtos (com status: quero comprar, em uso, pausado…).
--  • beauty_packs: cada embalagem de um produto (compra, abertura e fim).
--  • beauty_uses: cada vez que um produto foi usado (a data é a que ela marcou).
--  • beauty_tasks: as tarefas de beleza que se repetem (como o Catálogo da Casa);
--    ao ir para a rotina viram uma atividade da rotina ligada a elas
--    (routine_blocks.beauty_task_id), que aparece no Calendário e recebe o check.
--  • tasks: as tarefas de uma vez só (Pendências) ganham área e cuidado de beleza
--    e a duração estimada.
-- Tudo é privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.beauty_areas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  icon text check (char_length(icon) <= 40),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.beauty_products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  area_id uuid references public.beauty_areas(id) on delete set null,
  name text not null check (char_length(name) between 1 and 200),
  brand text check (char_length(brand) <= 120),
  category text check (char_length(category) <= 80),
  photo text check (char_length(photo) <= 2000),
  -- preço, loja e tamanho de referência (cada embalagem guarda os seus)
  price numeric(12, 2) check (price >= 0),
  store text check (char_length(store) <= 120),
  url text check (char_length(url) <= 2000),
  size text check (char_length(size) <= 60),
  status text not null default 'em_uso' check (status in ('quero', 'em_uso', 'pausado', 'finalizado', 'descartado')),
  -- "rende X usos", quando ela souber (usado na previsão enquanto não há embalagem terminada)
  yield_uses integer check (yield_uses between 1 and 100000),
  rating smallint check (rating between 1 and 5),
  notes text check (char_length(notes) <= 4000),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.beauty_cares (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  area_id uuid references public.beauty_areas(id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  category text check (char_length(category) <= 80),
  description text check (char_length(description) <= 4000),
  -- passo a passo: [{ id, title, productId?, amount? }]
  steps jsonb not null default '[]' check (jsonb_typeof(steps) = 'array' and pg_column_size(steps) <= 30000),
  -- produtos usados fora dos passos (escolhidos em Produtos, nunca digitados de novo)
  product_ids uuid[] not null default '{}' check (cardinality(product_ids) <= 50),
  frequency text check (char_length(frequency) <= 120),
  minutes smallint check (minutes between 0 and 1440),
  application text check (char_length(application) <= 2000),
  photos text[] not null default '{}' check (cardinality(photos) <= 12),
  notes text check (char_length(notes) <= 4000),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.beauty_care_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  care_id uuid not null references public.beauty_cares(id) on delete cascade,
  date date not null,
  note text check (char_length(note) <= 4000),
  rating smallint check (rating between 1 and 5),
  photos text[] not null default '{}' check (cardinality(photos) <= 8),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.beauty_packs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id uuid not null references public.beauty_products(id) on delete cascade,
  price numeric(12, 2) check (price >= 0),
  bought_on date,
  store text check (char_length(store) <= 120),
  size text check (char_length(size) <= 60),
  opened_on date,
  finished_on date,
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.beauty_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  area_id uuid references public.beauty_areas(id) on delete set null,
  care_id uuid references public.beauty_cares(id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  frequency text not null default 'semanal' check (frequency in ('diario', 'semanal', 'mensal')),
  weekdays smallint[] not null default '{}' check (cardinality(weekdays) <= 7),
  month_days smallint[] not null default '{}' check (cardinality(month_days) <= 31),
  time_of_day text check (time_of_day ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  period text check (period in ('manha', 'tarde', 'noite')),
  minutes smallint check (minutes between 0 and 1440),
  priority text check (priority in ('alta', 'media', 'baixa')),
  description text check (char_length(description) <= 4000),
  notes text check (char_length(notes) <= 4000),
  times_per_day integer not null default 1 check (times_per_day between 1 and 12),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.beauty_uses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id uuid not null references public.beauty_products(id) on delete cascade,
  pack_id uuid references public.beauty_packs(id) on delete set null,
  date date not null,
  care_id uuid references public.beauty_cares(id) on delete set null,
  routine_block_id uuid references public.routine_blocks(id) on delete set null,
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- A rotina e as pendências ligadas à Beleza
alter table public.routine_blocks add column if not exists beauty_task_id uuid references public.beauty_tasks(id) on delete cascade;
alter table public.tasks add column if not exists beauty_area_id uuid references public.beauty_areas(id) on delete set null;
alter table public.tasks add column if not exists beauty_care_id uuid references public.beauty_cares(id) on delete set null;
alter table public.tasks add column if not exists minutes smallint;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'tasks_minutes_check') then
    alter table public.tasks add constraint tasks_minutes_check check (minutes is null or minutes between 0 and 1440);
  end if;
end $$;

create index if not exists routine_blocks_beauty_task_idx on public.routine_blocks (beauty_task_id);
create index if not exists beauty_cares_area_idx on public.beauty_cares (area_id);
create index if not exists beauty_products_area_idx on public.beauty_products (area_id);
create index if not exists beauty_tasks_area_idx on public.beauty_tasks (area_id);
create index if not exists beauty_care_logs_care_idx on public.beauty_care_logs (care_id, date);
create index if not exists beauty_packs_product_idx on public.beauty_packs (product_id);
create index if not exists beauty_uses_product_idx on public.beauty_uses (product_id, date);

-- Segurança: cada pessoa só vê e mexe nos próprios registros
do $$
declare t text;
begin
  foreach t in array array['beauty_areas', 'beauty_products', 'beauty_cares', 'beauty_care_logs', 'beauty_packs', 'beauty_tasks', 'beauty_uses'] loop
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
