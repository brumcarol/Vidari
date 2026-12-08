-- =====================================================================
-- VIDARI — migração 0017: compromissos com cor, tipos próprios e etapas
-- Somente ADICIONA colunas e afrouxa uma regra (não apaga dados).
--  • events.kind: passa a aceitar os tipos que ela cria (antes só 5 fixos)
--  • events.color: cor própria do compromisso (mesmo sem pilar)
--  • events.steps: etapas do compromisso (lista)
--  • event_logs.steps_done: etapas feitas em cada dia (quando repete, cada dia tem as suas)
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

alter table public.events drop constraint if exists events_kind_check;
alter table public.events
  add constraint events_kind_check check (char_length(kind) between 1 and 40);

alter table public.events add column if not exists color text;
alter table public.events drop constraint if exists events_color_check;
alter table public.events
  add constraint events_color_check check (color is null or color ~ '^#[0-9a-fA-F]{6}$');

alter table public.events add column if not exists steps jsonb not null default '[]';
alter table public.events drop constraint if exists events_steps_check;
alter table public.events
  add constraint events_steps_check check (jsonb_typeof(steps) = 'array' and pg_column_size(steps) <= 30000);

alter table public.event_logs add column if not exists steps_done text[] not null default '{}';
alter table public.event_logs drop constraint if exists event_logs_steps_done_check;
alter table public.event_logs
  add constraint event_logs_steps_done_check check (cardinality(steps_done) <= 500);

commit;
