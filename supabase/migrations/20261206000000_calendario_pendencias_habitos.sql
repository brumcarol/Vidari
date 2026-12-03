-- =====================================================================
-- VIDARI — migração 0004: Calendário, Pendências e Hábitos
-- Somente ADICIONA estruturas (não altera nem apaga dados existentes):
--  • tarefas: prioridade e em quais visões do Calendário aparecem
--  • tarefas que se repetem: conclusão de cada dia (task_logs)
--  • hábitos: frequência (diário, semanal, mensal) e meta de vezes
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

-- Tarefas: prioridade (Alta, Média, Baixa) — vazio = sem prioridade
alter table public.tasks add column if not exists priority text;
alter table public.tasks drop constraint if exists tasks_priority_check;
alter table public.tasks add constraint tasks_priority_check check (priority is null or priority in ('alta', 'media', 'baixa'));

-- Tarefas: visões do Calendário em que aparecem (mensal, semanal, diária)
alter table public.tasks add column if not exists views text[] not null default array['mes','semana','dia']::text[];
alter table public.tasks drop constraint if exists tasks_views_check;
alter table public.tasks add constraint tasks_views_check check (views <@ array['mes','semana','dia']::text[]);

-- Hábitos: frequência e meta (quantas vezes na semana ou no mês)
alter table public.habits add column if not exists frequency text not null default 'diario';
alter table public.habits drop constraint if exists habits_frequency_check;
alter table public.habits add constraint habits_frequency_check check (frequency in ('diario', 'semanal', 'mensal'));
alter table public.habits add column if not exists target smallint;
alter table public.habits drop constraint if exists habits_target_check;
alter table public.habits add constraint habits_target_check check (target is null or target between 1 and 31);

-- Tarefas que se repetem: conclusão de cada ocorrência
create table if not exists public.task_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  date date not null,
  done boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (task_id, date)
);
create index if not exists task_logs_user_date_idx on public.task_logs (user_id, date);

alter table public.task_logs enable row level security;
revoke all on public.task_logs from anon;
grant select, insert, update, delete on public.task_logs to authenticated;
drop policy if exists "task_logs_select_own" on public.task_logs;
drop policy if exists "task_logs_insert_own" on public.task_logs;
drop policy if exists "task_logs_update_own" on public.task_logs;
drop policy if exists "task_logs_delete_own" on public.task_logs;
create policy "task_logs_select_own" on public.task_logs for select using (user_id = auth.uid());
create policy "task_logs_insert_own" on public.task_logs for insert with check (user_id = auth.uid());
create policy "task_logs_update_own" on public.task_logs for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "task_logs_delete_own" on public.task_logs for delete using (user_id = auth.uid());
drop trigger if exists task_logs_touch on public.task_logs;
create trigger task_logs_touch before update on public.task_logs for each row execute function public.touch_updated_at();

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'task_logs') then
    alter publication supabase_realtime add table public.task_logs;
  end if;
end $$;

commit;
