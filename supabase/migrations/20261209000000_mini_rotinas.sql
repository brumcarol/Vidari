-- =====================================================================
-- VIDARI — migração 0007: mini rotinas
-- Somente ADICIONA estruturas (não altera nem apaga dados existentes):
--  • mini_routines: mini rotinas reutilizáveis (ex.: "Skincare da manhã"),
--    com passos (o que fazer, produto e minutos) e, se quiser, outra
--    mini rotina dentro.
--  • routine_blocks.steps: os passos de cada atividade da rotina
--    (passos soltos ou mini rotinas).
--  • routine_logs.steps_done: quais passos foram feitos em cada dia.
-- Os passos ficam guardados como lista (jsonb), com limite de tamanho.
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.mini_routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  pillar pillar_key,
  steps jsonb not null default '[]' check (jsonb_typeof(steps) = 'array' and pg_column_size(steps) <= 60000),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists mini_routines_user_idx on public.mini_routines (user_id);

alter table public.routine_blocks add column if not exists steps jsonb not null default '[]';
alter table public.routine_blocks drop constraint if exists routine_blocks_steps_check;
alter table public.routine_blocks add constraint routine_blocks_steps_check check (jsonb_typeof(steps) = 'array' and pg_column_size(steps) <= 60000);

alter table public.routine_logs add column if not exists steps_done text[] not null default '{}';
alter table public.routine_logs drop constraint if exists routine_logs_steps_done_check;
alter table public.routine_logs add constraint routine_logs_steps_done_check check (cardinality(steps_done) <= 500);

alter table public.mini_routines enable row level security;
revoke all on public.mini_routines from anon;
grant select, insert, update, delete on public.mini_routines to authenticated;
drop policy if exists "mini_routines_select_own" on public.mini_routines;
drop policy if exists "mini_routines_insert_own" on public.mini_routines;
drop policy if exists "mini_routines_update_own" on public.mini_routines;
drop policy if exists "mini_routines_delete_own" on public.mini_routines;
create policy "mini_routines_select_own" on public.mini_routines for select using (user_id = auth.uid());
create policy "mini_routines_insert_own" on public.mini_routines for insert with check (user_id = auth.uid());
create policy "mini_routines_update_own" on public.mini_routines for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "mini_routines_delete_own" on public.mini_routines for delete using (user_id = auth.uid());
drop trigger if exists mini_routines_touch on public.mini_routines;
create trigger mini_routines_touch before update on public.mini_routines for each row execute function public.touch_updated_at();

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'mini_routines') then
    alter publication supabase_realtime add table public.mini_routines;
  end if;
end $$;

commit;
