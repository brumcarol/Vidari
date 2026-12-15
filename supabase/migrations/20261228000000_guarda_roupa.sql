-- =====================================================================
-- VIDARI — Guarda-roupa (subpágina da Beleza)
-- Somente ADICIONA tabelas novas (não apaga nem muda dados existentes):
--  • wardrobe_options: as listas que ela personaliza (categorias e subcategorias,
--    estados, cores, estampas, estilos, ocasiões, climas, etiquetas, materiais,
--    estações, locais e campos personalizados). As sugeridas vêm no app; aqui
--    ficam só as que ela cria e as mudanças nas sugeridas (nome, cor, ordem, escondida).
--  • wardrobe_items: cada peça (fotos, ficha, estado, local).
--  • wardrobe_looks: os looks (composição visual + peças associadas).
--  • wardrobe_plans: o calendário (look planejado ou usado num dia, com período).
--  • wardrobe_wears: o histórico de uso (uma linha por peça e dia).
-- As contagens (vezes usada, última vez) são calculadas do histórico: nada é somado à mão.
-- Tudo é privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.wardrobe_options (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('categoria', 'estado', 'cor', 'estampa', 'estilo', 'ocasiao', 'clima', 'etiqueta', 'material', 'estacao', 'local', 'campo')),
  -- a chave da sugerida do app que esta linha muda (nome, cor, ordem, escondida); vazio = criada por ela
  builtin_key text check (char_length(builtin_key) <= 60),
  name text not null check (char_length(name) between 1 and 80),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  -- categoria → subcategoria; local → sublocal (a chave da sugerida ou o id)
  parent text check (char_length(parent) <= 60),
  hidden boolean not null default false,
  -- estado: { "default": bool, "available": bool }; campo: { "type": texto|numero|data|selecao|multipla, "choices": [] }
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 20000),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.wardrobe_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 120),
  -- a primeira é a principal (frente, costas, detalhes…)
  photos text[] not null default '{}' check (cardinality(photos) <= 12),
  category text check (char_length(category) <= 60),
  subcategory text check (char_length(subcategory) <= 60),
  kind text check (char_length(kind) <= 80),
  colors text[] not null default '{}' check (cardinality(colors) <= 20),
  patterns text[] not null default '{}' check (cardinality(patterns) <= 20),
  size text check (char_length(size) <= 40),
  brand text check (char_length(brand) <= 80),
  materials text[] not null default '{}' check (cardinality(materials) <= 20),
  seasons text[] not null default '{}' check (cardinality(seasons) <= 10),
  styles text[] not null default '{}' check (cardinality(styles) <= 20),
  occasions text[] not null default '{}' check (cardinality(occasions) <= 20),
  climates text[] not null default '{}' check (cardinality(climates) <= 10),
  tags text[] not null default '{}' check (cardinality(tags) <= 40),
  notes text check (char_length(notes) <= 4000),
  acquired_on date,
  price numeric(12, 2) check (price is null or price >= 0),
  store text check (char_length(store) <= 120),
  location text check (char_length(location) <= 60),
  care text check (char_length(care) <= 2000),
  fit text check (char_length(fit) <= 2000),
  comfort smallint check (comfort is null or comfort between 1 and 5),
  -- campos personalizados: { <id do campo>: valor }
  custom jsonb not null default '{}' check (jsonb_typeof(custom) = 'object' and pg_column_size(custom) <= 20000),
  status text check (char_length(status) <= 60),
  -- cadastro rápido: falta completar a ficha
  incomplete boolean not null default false,
  favorite boolean not null default false,
  archived boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.wardrobe_looks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  -- [{ id, itemId, photo, label, x, y, w, h, rot }]: a foto e o nome ficam guardados para o look antigo não se perder
  elements jsonb not null default '[]' check (jsonb_typeof(elements) = 'array' and pg_column_size(elements) <= 200000),
  item_ids uuid[] not null default '{}' check (cardinality(item_ids) <= 60),
  occasions text[] not null default '{}' check (cardinality(occasions) <= 20),
  styles text[] not null default '{}' check (cardinality(styles) <= 20),
  seasons text[] not null default '{}' check (cardinality(seasons) <= 10),
  climates text[] not null default '{}' check (cardinality(climates) <= 10),
  notes text check (char_length(notes) <= 4000),
  base_id uuid references public.wardrobe_looks(id) on delete set null,
  favorite boolean not null default false,
  archived boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.wardrobe_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  look_id uuid references public.wardrobe_looks(id) on delete set null,
  -- manhã, tarde, noite, dia todo… ou o que ela escrever
  period text check (char_length(period) <= 40),
  -- a finalidade (trabalho, passeio…): chave de ocasião ou texto
  purpose text check (char_length(purpose) <= 60),
  -- planejado | usado (não confirmado = planejado com a data já passada)
  status text not null default 'planejado' check (status in ('planejado', 'usado')),
  notes text check (char_length(notes) <= 2000),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.wardrobe_wears (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_id uuid not null references public.wardrobe_items(id) on delete cascade,
  date date not null,
  look_id uuid references public.wardrobe_looks(id) on delete set null,
  -- registrado pelo calendário: o dia planejado que confirmou (desfazer apaga só estes)
  plan_id uuid references public.wardrobe_plans(id) on delete set null,
  source text not null default 'manual' check (source in ('manual', 'calendario')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists wardrobe_options_kind_idx on public.wardrobe_options (user_id, kind);
create index if not exists wardrobe_plans_date_idx on public.wardrobe_plans (user_id, date);
create index if not exists wardrobe_wears_item_idx on public.wardrobe_wears (item_id, date);
create index if not exists wardrobe_wears_plan_idx on public.wardrobe_wears (plan_id);
create index if not exists wardrobe_looks_base_idx on public.wardrobe_looks (base_id);

-- Segurança: cada pessoa só vê e mexe nos próprios registros
do $$
declare t text;
begin
  foreach t in array array['wardrobe_options', 'wardrobe_items', 'wardrobe_looks', 'wardrobe_plans', 'wardrobe_wears'] loop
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
