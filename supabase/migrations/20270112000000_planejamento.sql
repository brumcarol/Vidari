-- =====================================================================
-- VIDARI — Planejamento mensal e revisão semanal
-- Somente ADICIONA uma tabela nova (não apaga nem muda dados existentes):
--  • plan_cycles: um planejamento por mês ou por semana de destino. Guarda só
--    o andamento (etapas revisadas e puladas, anotações, prioridades, o que foi
--    escolhido e como a semana estava). Os registros continuam nas páginas deles.
-- Tudo é privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.plan_cycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('mes', 'semana')),
  key text not null,
  started_at timestamptz,
  done boolean not null default false,
  done_at timestamptz,
  task_date date,
  current text check (char_length(current) <= 60),
  steps jsonb not null default '{}' check (jsonb_typeof(steps) = 'object' and pg_column_size(steps) <= 100000),
  notes jsonb not null default '{}' check (jsonb_typeof(notes) = 'object' and pg_column_size(notes) <= 1000000),
  priorities jsonb not null default '[]' check (jsonb_typeof(priorities) = 'array' and pg_column_size(priorities) <= 100000),
  picks jsonb not null default '[]' check (jsonb_typeof(picks) = 'array' and pg_column_size(picks) <= 400000),
  roster jsonb not null default '[]' check (jsonb_typeof(roster) = 'array' and pg_column_size(roster) <= 100000),
  snaps jsonb not null default '{}' check (jsonb_typeof(snaps) = 'object' and pg_column_size(snaps) <= 1000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, kind, key),
  constraint plan_cycles_key_check check ((kind = 'mes' and key ~ '^\d{4}-(0[1-9]|1[0-2])$') or (kind = 'semana' and key ~ '^\d{4}-\d{2}-\d{2}$'))
);

create index if not exists plan_cycles_user_idx on public.plan_cycles (user_id);

-- Segurança: cada pessoa só vê e mexe nos próprios registros
alter table public.plan_cycles enable row level security;
revoke all on public.plan_cycles from anon;
grant select, insert, update, delete on public.plan_cycles to authenticated;
drop policy if exists "plan_cycles_select_own" on public.plan_cycles;
drop policy if exists "plan_cycles_insert_own" on public.plan_cycles;
drop policy if exists "plan_cycles_update_own" on public.plan_cycles;
drop policy if exists "plan_cycles_delete_own" on public.plan_cycles;
create policy "plan_cycles_select_own" on public.plan_cycles for select using (user_id = auth.uid());
create policy "plan_cycles_insert_own" on public.plan_cycles for insert with check (user_id = auth.uid());
create policy "plan_cycles_update_own" on public.plan_cycles for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "plan_cycles_delete_own" on public.plan_cycles for delete using (user_id = auth.uid());

drop trigger if exists plan_cycles_touch on public.plan_cycles;
create trigger plan_cycles_touch before update on public.plan_cycles for each row execute function public.touch_updated_at();

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'plan_cycles') then
    alter publication supabase_realtime add table public.plan_cycles;
  end if;
end $$;

commit;
