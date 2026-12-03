-- =====================================================================
-- VIDARI — migração 0005: Rotina (diária, semanal, mensal) e exceções
-- Somente ADICIONA estruturas (não altera nem apaga dados existentes):
--  • compromissos, tarefas e rotina: datas puladas ("excluir só este dia")
--  • rotina: frequência (diária, semanal, mensal), dias do mês e meta
--  • rotina: horário passa a ser opcional (ex.: "1 vez no mês")
--  • rotina: atividade de um dia só ("editar só este dia")
--  • compromissos: "feito" de cada dia (event_logs)
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

-- Datas puladas de itens que se repetem
alter table public.events add column if not exists exdates date[] not null default '{}';
alter table public.tasks add column if not exists exdates date[] not null default '{}';
alter table public.routine_blocks add column if not exists exdates date[] not null default '{}';

-- Rotina: frequência, dias do mês e meta de vezes
alter table public.routine_blocks add column if not exists frequency text not null default 'diario';
alter table public.routine_blocks drop constraint if exists routine_blocks_frequency_check;
alter table public.routine_blocks add constraint routine_blocks_frequency_check check (frequency in ('diario', 'semanal', 'mensal'));
alter table public.routine_blocks add column if not exists month_days smallint[] not null default '{}';
alter table public.routine_blocks drop constraint if exists routine_blocks_month_days_check;
alter table public.routine_blocks add constraint routine_blocks_month_days_check check (month_days <@ array[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31]::smallint[]);
alter table public.routine_blocks add column if not exists target smallint;
alter table public.routine_blocks drop constraint if exists routine_blocks_target_check;
alter table public.routine_blocks add constraint routine_blocks_target_check check (target is null or target between 1 and 31);
alter table public.routine_blocks alter column start_time drop not null;
-- Rotina: "editar só este dia" cria uma cópia que vale só naquela data
alter table public.routine_blocks add column if not exists only_date date;

-- Compromissos: "feito" de cada dia
create table if not exists public.event_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  date date not null,
  done boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (event_id, date)
);
create index if not exists event_logs_user_date_idx on public.event_logs (user_id, date);

alter table public.event_logs enable row level security;
revoke all on public.event_logs from anon;
grant select, insert, update, delete on public.event_logs to authenticated;
drop policy if exists "event_logs_select_own" on public.event_logs;
drop policy if exists "event_logs_insert_own" on public.event_logs;
drop policy if exists "event_logs_update_own" on public.event_logs;
drop policy if exists "event_logs_delete_own" on public.event_logs;
create policy "event_logs_select_own" on public.event_logs for select using (user_id = auth.uid());
create policy "event_logs_insert_own" on public.event_logs for insert with check (user_id = auth.uid());
create policy "event_logs_update_own" on public.event_logs for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "event_logs_delete_own" on public.event_logs for delete using (user_id = auth.uid());
drop trigger if exists event_logs_touch on public.event_logs;
create trigger event_logs_touch before update on public.event_logs for each row execute function public.touch_updated_at();

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'event_logs') then
    alter publication supabase_realtime add table public.event_logs;
  end if;
end $$;

commit;
