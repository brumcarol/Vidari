-- =====================================================================
-- VIDARI — A central: Pessoas, Viagens, Documentos, Linha da vida e Avisos
-- Somente ADICIONA (não apaga nem muda dados existentes):
--  • people, trips, documents, life_marks: as quatro páginas novas.
--  • fin_expenses ganha trip_id e trip_cat: o gasto da viagem é o MESMO gasto
--    de Finanças, nunca uma cópia.
--  • vault_files: a foto do documento, já cifrada no aparelho (AES-GCM). O
--    servidor só recebe texto embaralhado. Exclusão definitiva, como o Cofre.
--  • push_subscriptions, push_queue: os aparelhos que aceitaram avisos e os
--    avisos dos próximos dias. push_keys: as chaves de envio, trancadas (só a
--    função do servidor lê; nenhum aplicativo consegue).
-- Tudo é privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  circle text not null default 'familia' check (char_length(circle) <= 40),
  color text check (color ~ '^#[0-9a-fA-F]{6}$'),
  photo text check (char_length(photo) <= 3000000),
  birthday date,
  no_year boolean not null default false,
  likes jsonb not null default '[]' check (jsonb_typeof(likes) = 'array' and pg_column_size(likes) <= 400000),
  gifts jsonb not null default '[]' check (jsonb_typeof(gifts) = 'array' and pg_column_size(gifts) <= 400000),
  told jsonb not null default '[]' check (jsonb_typeof(told) = 'array' and pg_column_size(told) <= 1000000),
  asks jsonb not null default '[]' check (jsonb_typeof(asks) = 'array' and pg_column_size(asks) <= 400000),
  notes text check (char_length(notes) <= 20000),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists people_user_idx on public.people (user_id);

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  place text check (char_length(place) <= 200),
  starts_on date,
  ends_on date check (ends_on is null or (starts_on is not null and ends_on >= starts_on)),
  days jsonb not null default '[]' check (jsonb_typeof(days) = 'array' and pg_column_size(days) <= 1000000),
  bag jsonb not null default '[]' check (jsonb_typeof(bag) = 'array' and pg_column_size(bag) <= 1000000),
  costs jsonb not null default '[]' check (jsonb_typeof(costs) = 'array' and pg_column_size(costs) <= 100000),
  stops jsonb not null default '[]' check (jsonb_typeof(stops) = 'array' and pg_column_size(stops) <= 1000000),
  photos_before jsonb not null default '[]' check (jsonb_typeof(photos_before) = 'array'),
  photos_after jsonb not null default '[]' check (jsonb_typeof(photos_after) = 'array'),
  notes text check (char_length(notes) <= 20000),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists trips_user_idx on public.trips (user_id);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  kind text not null default 'pessoal' check (char_length(kind) <= 40),
  place text check (char_length(place) <= 200),
  due_on date,
  remind_days integer not null default 30 check (remind_days between 0 and 365),
  notes text check (char_length(notes) <= 8000),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists documents_user_idx on public.documents (user_id);

create table if not exists public.life_marks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  year integer not null check (year between 1900 and 2300),
  date date,
  title text not null check (char_length(title) between 1 and 300),
  body text check (char_length(body) <= 20000),
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array'),
  with_whom text check (char_length(with_whom) <= 300),
  color text check (color ~ '^#[0-9a-fA-F]{6}$'),
  ref_type text check (char_length(ref_type) <= 40),
  ref_id text check (char_length(ref_id) <= 120),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists life_marks_user_idx on public.life_marks (user_id);

alter table public.fin_expenses add column if not exists trip_id uuid references public.trips(id) on delete set null;
alter table public.fin_expenses add column if not exists trip_cat text check (char_length(trip_cat) <= 60);
create index if not exists fin_expenses_trip_idx on public.fin_expenses (trip_id) where trip_id is not null;

create table if not exists public.vault_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- o documento a que a foto pertence (só o número dele; o conteúdo está cifrado).
  -- Apagado de vez o documento, a foto vai junto.
  owner_id uuid not null references public.documents(id) on delete cascade,
  iv text not null check (char_length(iv) between 12 and 32),
  ct text not null check (char_length(ct) between 16 and 8000000),
  created_at timestamptz not null default now()
);
create index if not exists vault_files_owner_idx on public.vault_files (user_id, owner_id);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 2000),
  p256dh text not null check (char_length(p256dh) between 80 and 100),
  auth text not null check (char_length(auth) between 20 and 30),
  device text check (char_length(device) <= 80),
  created_at timestamptz not null default now()
);
create table if not exists public.push_queue (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key text not null check (char_length(key) between 1 and 160),
  at timestamptz not null,
  title text not null check (char_length(title) between 1 and 120),
  body text check (char_length(body) <= 240),
  url text check (url ~ '^/' and char_length(url) <= 300),
  sent_at timestamptz,
  primary key (user_id, key)
);
create index if not exists push_queue_due_idx on public.push_queue (at) where sent_at is null;
create table if not exists public.push_keys (
  id smallint primary key default 1 check (id = 1),
  public_key text not null,
  private_jwk jsonb not null,
  created_at timestamptz not null default now()
);

-- Segurança: cada pessoa só vê e mexe nos próprios registros
do $$
declare t text;
begin
  foreach t in array array['people', 'trips', 'documents', 'life_marks', 'vault_files', 'push_subscriptions', 'push_queue'] loop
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
  end loop;
  foreach t in array array['people', 'trips', 'documents', 'life_marks'] loop
    execute format('drop trigger if exists %1$s_touch on public.%1$I', t);
    execute format('create trigger %1$s_touch before update on public.%1$I for each row execute function public.touch_updated_at()', t);
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- As chaves de envio não têm política nenhuma: pelo aplicativo, ninguém lê
alter table public.push_keys enable row level security;
revoke all on public.push_keys from anon, authenticated;

-- Troca os avisos que ainda vão tocar pela lista nova, de uma vez. Os já enviados não voltam.
create or replace function public.push_replace(items jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
  delete from public.push_queue where user_id = auth.uid() and (sent_at is null or sent_at < now() - interval '40 days');
  insert into public.push_queue (user_id, key, at, title, body, url)
    select auth.uid(), x.key, x.at, x.title, x.body, x.url
    from jsonb_to_recordset(items) as x(key text, at timestamptz, title text, body text, url text)
    where x.at > now() - interval '10 minutes'
    limit 500
  on conflict (user_id, key) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.push_replace(jsonb) from public, anon;
grant execute on function public.push_replace(jsonb) to authenticated;

commit;
