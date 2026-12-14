-- =====================================================================
-- VIDARI — Beleza no formato da Casa + Montar a rotina (Casa e Beleza)
-- Só ADICIONA colunas (e troca o nome de uma coluna nova da Beleza). Não apaga dados.
--  • house_tasks.per_period e beauty_tasks.per_period: quantas vezes na semana ou no mês
--    (ex.: lavar o cabelo 2 vezes na semana). Os dias ela escolhe em "Montar a rotina".
--  • beauty_tasks vira o "cuidado" do Catálogo de áreas: ganha os produtos usados
--    (product_ids, escolhidos em Produtos) e o passo a passo (steps, cada passo pode ter um produto).
--  • beauty_tasks.area_id passa a se chamar room_id (o mesmo nome da Casa; os dados ficam).
--  • beauty_packs.expense_id: a compra que foi lançada em Finanças (Despesas variáveis), para não repetir.
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

alter table public.house_tasks add column if not exists per_period smallint;
alter table public.beauty_tasks add column if not exists per_period smallint;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'house_tasks_per_period_check') then
    alter table public.house_tasks add constraint house_tasks_per_period_check check (per_period is null or per_period between 1 and 31);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'beauty_tasks_per_period_check') then
    alter table public.beauty_tasks add constraint beauty_tasks_per_period_check check (per_period is null or per_period between 1 and 31);
  end if;
  -- o cuidado mora numa área: mesmo nome de coluna da Casa
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'beauty_tasks' and column_name = 'area_id')
     and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'beauty_tasks' and column_name = 'room_id') then
    alter table public.beauty_tasks rename column area_id to room_id;
  end if;
end $$;

alter table public.beauty_tasks add column if not exists product_ids uuid[] not null default '{}';
alter table public.beauty_tasks add column if not exists steps jsonb not null default '[]';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'beauty_tasks_product_ids_check') then
    alter table public.beauty_tasks add constraint beauty_tasks_product_ids_check check (cardinality(product_ids) <= 50);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'beauty_tasks_steps_check') then
    alter table public.beauty_tasks add constraint beauty_tasks_steps_check check (jsonb_typeof(steps) = 'array' and pg_column_size(steps) <= 30000);
  end if;
end $$;

alter table public.beauty_packs add column if not exists expense_id uuid references public.fin_expenses(id) on delete set null;

drop index if exists public.beauty_tasks_area_idx;
create index if not exists beauty_tasks_room_idx on public.beauty_tasks (room_id);

commit;
