-- =====================================================================
-- VIDARI — migração 0002: Dashboard
-- Somente ADICIONA estruturas (não altera nem apaga dados existentes):
--  • rotina: classificação "espiritual" e registro de conclusão por dia
--  • conexões espirituais (histórico da área de Espiritualidade)
--  • tipos de conexão criados pela usuária
--  • paletas próprias
-- Executar UMA vez no SQL Editor do Supabase. Roda numa transação.
-- =====================================================================

begin;

-- Rotina: atividade classificada como rotina espiritual
alter table public.routine_blocks add column if not exists spiritual boolean not null default false;

-- Rotina: conclusão de cada atividade em cada dia
create table public.routine_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  routine_block_id uuid not null references public.routine_blocks(id) on delete cascade,
  date date not null,
  done boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (routine_block_id, date)
);

-- Conexões espirituais (pertencem à área de Espiritualidade)
create table public.spiritual_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null check (char_length(type) between 1 and 80),
  title text check (char_length(title) <= 300),
  notes text check (char_length(notes) <= 20000),
  date date not null,
  time text check (time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  duration_minutes integer check (duration_minutes between 0 and 1440),
  extra_notes text check (char_length(extra_notes) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Tipos de conexão espiritual adicionados pela usuária
create table public.spiritual_types (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Paletas próprias
create table public.palettes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  tokens jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index on public.routine_logs (user_id, date);
create index on public.spiritual_connections (user_id, date);

do $$
declare t text;
begin
  foreach t in array array['routine_logs','spiritual_connections','spiritual_types','palettes']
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
