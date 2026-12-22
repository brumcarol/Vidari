-- =====================================================================
-- VIDARI — Alimentação (Saúde) e Compras (Finanças), com um Mercado só (22/12)
--  • food_items: a Biblioteca. Ingredientes, receitas e preparos (cafés,
--    vitaminas, sucos, sobremesas…), montagens de prato e produtos de casa.
--    O estoque de cada coisa fica nela (quantidade, mínimo, ideal, local).
--  • food_meals: o planejamento (um horário de um dia, com os itens).
--  • stock_moves: entradas e saídas do estoque; as compras guardam preço,
--    mercado e data (a média de preço sai daqui, só de compras reais).
--  • shop_lists: as listas de compras (compartilhadas entre as páginas).
--  • shop_items: o que comprar, do Mercado e das Compras gerais. Itens da
--    Wishlist e da Beleza não são copiados: guardam só a origem (origin_id).
-- Tudo é privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.food_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'ingrediente' check (kind in ('ingrediente', 'preparo', 'montagem', 'produto')),
  name text not null check (char_length(name) between 1 and 200),
  category text check (char_length(category) <= 60),
  market_cat text check (char_length(market_cat) <= 60),
  photo text check (char_length(photo) <= 2000),
  description text check (char_length(description) <= 4000),
  unit text check (char_length(unit) <= 20),
  stock numeric check (stock is null or stock between -1000000 and 1000000),
  stock_min numeric check (stock_min is null or stock_min between 0 and 1000000),
  stock_ideal numeric check (stock_ideal is null or stock_ideal between 0 and 1000000),
  location text check (char_length(location) <= 60),
  price_est numeric check (price_est is null or price_est between 0 and 10000000),
  ingredients jsonb not null default '[]' check (jsonb_typeof(ingredients) = 'array' and pg_column_size(ingredients) <= 200000),
  parts jsonb not null default '[]' check (jsonb_typeof(parts) = 'array' and pg_column_size(parts) <= 100000),
  steps jsonb not null default '[]' check (jsonb_typeof(steps) = 'array' and pg_column_size(steps) <= 200000),
  minutes integer check (minutes is null or minutes between 0 and 10000),
  servings numeric not null default 2 check (servings > 0 and servings <= 1000),
  yield_text text check (char_length(yield_text) <= 120),
  glasses integer check (glasses is null or glasses between 0 and 1000),
  difficulty text check (char_length(difficulty) <= 20),
  links jsonb not null default '[]' check (jsonb_typeof(links) = 'array' and pg_column_size(links) <= 100000),
  notes text check (char_length(notes) <= 8000),
  uses jsonb not null default '[]' check (jsonb_typeof(uses) = 'array' and pg_column_size(uses) <= 1000000),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.food_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  slot text not null check (slot in ('cafe', 'almoco', 'lanche', 'jantar', 'sobremesa', 'extra')),
  title text check (char_length(title) <= 120),
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and pg_column_size(items) <= 100000),
  done boolean not null default false,
  stock_done boolean not null default false,
  note text check (char_length(note) <= 2000),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists food_meals_day_idx on public.food_meals (user_id, day);

create table if not exists public.stock_moves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_id uuid not null references public.food_items(id) on delete cascade,
  day date not null,
  delta numeric not null check (delta between -1000000 and 1000000),
  reason text not null check (reason in ('compra', 'uso', 'ajuste')),
  price numeric check (price is null or price between 0 and 10000000),
  store text check (char_length(store) <= 120),
  note text check (char_length(note) <= 500),
  ref text check (char_length(ref) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists stock_moves_item_idx on public.stock_moves (user_id, item_id);

create table if not exists public.shop_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  planned_for date,
  category text check (char_length(category) <= 60),
  store text check (char_length(store) <= 120),
  notes text check (char_length(notes) <= 4000),
  status text not null default 'aberta' check (status in ('aberta', 'concluida')),
  done_on date,
  expense_id uuid,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.shop_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'geral' check (kind in ('mercado', 'geral')),
  list_id uuid references public.shop_lists(id) on delete set null,
  item_id uuid references public.food_items(id) on delete set null,
  name text not null check (char_length(name) between 1 and 200),
  category text check (char_length(category) <= 60),
  image text check (char_length(image) <= 2000),
  description text check (char_length(description) <= 4000),
  qty numeric check (qty is null or qty between 0 and 1000000),
  unit text check (char_length(unit) <= 20),
  price_est numeric check (price_est is null or price_est between 0 and 10000000),
  url text check (char_length(url) <= 2000),
  store text check (char_length(store) <= 120),
  priority text check (priority is null or priority in ('baixa', 'media', 'alta')),
  due_date date,
  notes text check (char_length(notes) <= 4000),
  origin text check (char_length(origin) <= 30),
  origin_id text check (char_length(origin_id) <= 80),
  sources jsonb not null default '[]' check (jsonb_typeof(sources) = 'array' and pg_column_size(sources) <= 50000),
  status text not null default 'pendente' check (status in ('desejado', 'pendente', 'selecionado', 'comprado', 'cancelado')),
  bought_qty numeric check (bought_qty is null or bought_qty between 0 and 1000000),
  paid numeric check (paid is null or paid between 0 and 10000000),
  bought_on date,
  bought_store text check (char_length(bought_store) <= 120),
  expense_id uuid,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists shop_items_list_idx on public.shop_items (user_id, list_id);

do $$
declare t text;
begin
  foreach t in array array['food_items', 'food_meals', 'stock_moves', 'shop_lists', 'shop_items'] loop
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
