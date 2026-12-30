-- =====================================================================
-- VIDARI — Cartão de crédito, Remédios, Vacinas e consulta ligada ao Calendário
-- Somente ADICIONA (não apaga nem muda nada do que já existe):
--  • fin_cards: o apelido do cartão, o dia que fecha e o dia que vence (nunca o número).
--  • fin_expenses / fin_bills: de que cartão, de que compra e de que fatura é.
--  • health_meds, health_med_logs, health_vaccines: remédios, o que foi tomado e vacinas.
--  • health_items.event_id: o compromisso do Calendário que é a mesma consulta.
-- É tudo privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.fin_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  color text not null default '#5c4185' check (color ~ '^#[0-9a-fA-F]{6}$'),
  closing_day integer not null check (closing_day between 1 and 31),
  due_day integer not null check (due_day between 1 and 31),
  notes text check (char_length(notes) <= 2000),
  archived boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.fin_expenses
  add column if not exists card_id uuid references public.fin_cards(id) on delete set null,
  add column if not exists purchase_id uuid,
  add column if not exists parcel integer check (parcel between 1 and 60),
  add column if not exists parcels integer check (parcels between 1 and 60),
  add column if not exists invoice text check (invoice ~ '^\d{4}-\d{2}$');
alter table public.fin_bills
  add column if not exists card_id uuid references public.fin_cards(id) on delete set null,
  add column if not exists invoice text check (invoice ~ '^\d{4}-\d{2}$');
create index if not exists fin_expenses_card_idx on public.fin_expenses (card_id) where card_id is not null;
create index if not exists fin_bills_card_idx on public.fin_bills (card_id) where card_id is not null;

create table if not exists public.health_meds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  dose text check (char_length(dose) <= 120),
  times text[] not null default '{}' check (cardinality(times) <= 12),
  weekdays integer[] not null default '{}' check (cardinality(weekdays) <= 7),
  starts_on date not null default current_date,
  ends_on date,
  stock numeric(10, 2) check (stock >= 0),
  stock_at timestamptz,
  per_dose numeric(6, 2) not null default 1 check (per_dose > 0),
  notify boolean not null default true,
  notes text check (char_length(notes) <= 4000),
  archived boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.health_med_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  med_id uuid not null references public.health_meds(id) on delete cascade,
  date date not null,
  time text not null check (time ~ '^\d{2}:\d{2}$'),
  taken boolean not null default true,
  taken_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists health_med_logs_med_idx on public.health_med_logs (med_id, date);

create table if not exists public.health_vaccines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  dose text check (char_length(dose) <= 80),
  date date,
  next_on date,
  place text check (char_length(place) <= 200),
  notes text check (char_length(notes) <= 4000),
  files text[] not null default '{}' check (cardinality(files) <= 10),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.health_items add column if not exists event_id uuid references public.events(id) on delete set null;
create index if not exists health_items_event_idx on public.health_items (event_id) where event_id is not null;

do $$
declare t text;
begin
  foreach t in array array['fin_cards', 'health_meds', 'health_med_logs', 'health_vaccines'] loop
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

-- O que se liga (cartão, remédio, compromisso) precisa ser da mesma pessoa
create or replace function public.card_med_same_owner() returns trigger
language plpgsql security invoker set search_path = public as $$
declare parent_user uuid;
begin
  if tg_table_name = 'health_med_logs' then
    select user_id into parent_user from public.health_meds where id = new.med_id;
  elsif tg_table_name = 'health_items' then
    if new.event_id is null then return new; end if;
    select user_id into parent_user from public.events where id = new.event_id;
  else
    if new.card_id is null then return new; end if;
    select user_id into parent_user from public.fin_cards where id = new.card_id;
  end if;
  if parent_user is null or parent_user <> new.user_id then
    raise exception 'registro ligado a outro dono';
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['fin_expenses', 'fin_bills', 'health_med_logs', 'health_items'] loop
    execute format('drop trigger if exists %1$s_link_owner on public.%1$I', t);
    execute format('create trigger %1$s_link_owner before insert or update on public.%1$I for each row execute function public.card_med_same_owner()', t);
  end loop;
end $$;

commit;
