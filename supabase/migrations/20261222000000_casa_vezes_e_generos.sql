-- VIDARI — pedidos de 14/12
--  • Casa: tarefa mais de uma vez no dia.
--  • Gêneros: página própria com mais informação (texto “Sobre”) e referências (links).
--
-- Casa
-- Ex.: lavar a louça 3 vezes por dia. A tarefa guarda quantas vezes; a atividade da rotina ligada a ela também;
-- e o registro do dia (routine_logs) guarda quantas vezes já foi feita. Fica "feita" quando chega no número.
alter table public.house_tasks add column if not exists times_per_day integer not null default 1;
alter table public.routine_blocks add column if not exists times_per_day integer not null default 1;
alter table public.routine_logs add column if not exists times integer;

-- Gêneros: “Sobre” (história, origem, características…) e referências (links com nome)
alter table public.genres add column if not exists about text;
alter table public.genres add column if not exists links jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'house_tasks_times_per_day_check') then
    alter table public.house_tasks add constraint house_tasks_times_per_day_check check (times_per_day between 1 and 12);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'routine_blocks_times_per_day_check') then
    alter table public.routine_blocks add constraint routine_blocks_times_per_day_check check (times_per_day between 1 and 12);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'routine_logs_times_check') then
    alter table public.routine_logs add constraint routine_logs_times_check check (times is null or times between 0 and 12);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'genres_about_check') then
    alter table public.genres add constraint genres_about_check check (char_length(about) <= 20000);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'genres_links_check') then
    alter table public.genres add constraint genres_links_check check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 50);
  end if;
end $$;
