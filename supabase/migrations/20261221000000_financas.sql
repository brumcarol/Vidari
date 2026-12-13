-- =====================================================================
-- VIDARI — migração 0021: pilar Finanças
-- Somente ADICIONA tabelas novas (não apaga nem muda dados existentes):
--  • fin_recurrences: as contas e entradas que se repetem (a "série"). Cada
--    vencimento vira uma linha própria em fin_bills / fin_incomes.
--  • fin_incomes: entradas (previstas e recebidas).
--  • fin_bills: vencimentos das despesas fixas (pendente ou paga).
--  • fin_expenses: despesas variáveis (gastos do dia a dia).
--  • fin_investments + fin_investment_moves: investimentos e os aportes,
--    resgates e atualizações de valor de cada um.
--  • fin_reserves + fin_reserve_moves: reserva de emergência, com depósitos,
--    retiradas e ajustes.
-- Categorias, formas de pagamento, limites e o saldo inicial ficam na
-- preferência "financas" (tabela preferences, que já existe).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.fin_recurrences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('entrada', 'fixa')),
  name text not null check (char_length(name) between 1 and 200),
  amount numeric(14, 2) not null check (amount >= 0),
  category text check (char_length(category) <= 60),
  frequency text not null default 'mensal' check (frequency in ('semanal', 'mensal', 'anual', 'personalizada')),
  -- personalizada: a cada "every" unidades
  every integer not null default 1 check (every between 1 and 365),
  unit text not null default 'mes' check (unit in ('dia', 'semana', 'mes', 'ano')),
  start_date date not null,
  end_date date check (end_date is null or end_date >= start_date),
  payment_method text check (char_length(payment_method) <= 60),
  source text check (char_length(source) <= 120),
  income_type text check (char_length(income_type) <= 60),
  notes text check (char_length(notes) <= 2000),
  active boolean not null default true,
  -- até que dia os vencimentos já foram criados (excluir um vencimento não faz ele voltar)
  generated_until date,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.fin_incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  description text not null check (char_length(description) between 1 and 200),
  amount numeric(14, 2) not null check (amount >= 0),
  expected_date date not null,
  received_date date,
  category text check (char_length(category) <= 60),
  source text check (char_length(source) <= 120),
  income_type text check (char_length(income_type) <= 60),
  -- "atrasado" é calculado (previsto com a data passada), nunca gravado
  status text not null default 'previsto' check (status in ('previsto', 'recebido')),
  recurrence_id uuid references public.fin_recurrences(id) on delete set null,
  -- a data da série que gerou esta entrada (para não gerar de novo)
  recurrence_date date,
  notes text check (char_length(notes) <= 2000),
  favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (status <> 'recebido' or received_date is not null)
);

create table if not exists public.fin_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  recurrence_id uuid references public.fin_recurrences(id) on delete set null,
  recurrence_date date,
  name text not null check (char_length(name) between 1 and 200),
  amount numeric(14, 2) not null check (amount >= 0),
  due_date date not null,
  category text check (char_length(category) <= 60),
  payment_method text check (char_length(payment_method) <= 60),
  -- "atrasada" é calculado (pendente com o vencimento passado), nunca gravado
  status text not null default 'pendente' check (status in ('pendente', 'paga')),
  paid_date date,
  notes text check (char_length(notes) <= 2000),
  favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (status <> 'paga' or paid_date is not null)
);

create table if not exists public.fin_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  description text not null check (char_length(description) between 1 and 200),
  amount numeric(14, 2) not null check (amount >= 0),
  date date not null,
  category text check (char_length(category) <= 60),
  payment_method text check (char_length(payment_method) <= 60),
  notes text check (char_length(notes) <= 2000),
  receipt text check (char_length(receipt) <= 2000),
  favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.fin_investments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  category text check (char_length(category) <= 60),
  institution text check (char_length(institution) <= 120),
  -- a rentabilidade contratada, como ela escreve (ex.: 110% do CDI)
  rate text check (char_length(rate) <= 120),
  notes text check (char_length(notes) <= 4000),
  attachments jsonb not null default '[]' check (jsonb_typeof(attachments) = 'array' and pg_column_size(attachments) <= 20000),
  archived boolean not null default false,
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.fin_investment_moves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  investment_id uuid not null references public.fin_investments(id) on delete cascade,
  -- aporte: sai do saldo; resgate: volta para o saldo; valor: atualização do valor atual (não mexe no saldo)
  kind text not null check (kind in ('aporte', 'resgate', 'valor')),
  date date not null,
  amount numeric(14, 2) not null check (amount >= 0),
  quantity numeric(18, 6) check (quantity >= 0),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.fin_reserves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  goal_mode text not null default 'manual' check (goal_mode in ('manual', 'meses')),
  goal_amount numeric(14, 2) check (goal_amount >= 0),
  months integer check (months between 1 and 60),
  -- categorias (ids) das despesas essenciais, para a meta em meses
  essential_categories jsonb not null default '[]' check (jsonb_typeof(essential_categories) = 'array' and pg_column_size(essential_categories) <= 8000),
  -- o que já estava guardado no início (não sai do saldo disponível)
  initial_amount numeric(14, 2) not null default 0 check (initial_amount >= 0),
  location text check (char_length(location) <= 200),
  start_date date,
  notes text check (char_length(notes) <= 2000),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.fin_reserve_moves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reserve_id uuid not null references public.fin_reserves(id) on delete cascade,
  -- depósito: sai do saldo; retirada: volta para o saldo; ajuste: corrige o saldo da reserva (ex.: rendimento), sem mexer no saldo disponível
  kind text not null check (kind in ('deposito', 'retirada', 'ajuste')),
  date date not null,
  -- depósito e retirada são positivos; o ajuste pode ser negativo
  amount numeric(14, 2) not null check (kind = 'ajuste' or amount >= 0),
  description text check (char_length(description) <= 200),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists fin_incomes_rec_idx on public.fin_incomes (recurrence_id);
create index if not exists fin_bills_rec_idx on public.fin_bills (recurrence_id);
create index if not exists fin_investment_moves_inv_idx on public.fin_investment_moves (investment_id);
create index if not exists fin_reserve_moves_res_idx on public.fin_reserve_moves (reserve_id);

-- Segurança: cada pessoa só vê e mexe nos próprios registros
do $$
declare t text;
begin
  foreach t in array array['fin_recurrences', 'fin_incomes', 'fin_bills', 'fin_expenses', 'fin_investments', 'fin_investment_moves', 'fin_reserves', 'fin_reserve_moves'] loop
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

-- As ligações entre registros precisam ser da mesma pessoa
create or replace function public.fin_same_owner() returns trigger
language plpgsql security invoker set search_path = public as $$
declare parent_user uuid;
begin
  if tg_table_name = 'fin_investment_moves' then
    select user_id into parent_user from public.fin_investments where id = new.investment_id;
  elsif tg_table_name = 'fin_reserve_moves' then
    select user_id into parent_user from public.fin_reserves where id = new.reserve_id;
  elsif new.recurrence_id is not null then
    select user_id into parent_user from public.fin_recurrences where id = new.recurrence_id;
  else
    return new;
  end if;
  if parent_user is null or parent_user <> new.user_id then
    raise exception 'registro ligado a outro dono';
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['fin_incomes', 'fin_bills', 'fin_investment_moves', 'fin_reserve_moves'] loop
    execute format('drop trigger if exists %1$s_owner on public.%1$I', t);
    execute format('create trigger %1$s_owner before insert or update on public.%1$I for each row execute function public.fin_same_owner()', t);
  end loop;
end $$;

commit;
