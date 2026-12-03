-- =====================================================================
-- VIDARI — migração 0003: visões do Calendário em cada compromisso
-- Somente ADICIONA uma coluna (não altera nem apaga dados existentes).
-- Compromissos que já existem passam a aparecer nas 3 visões.
-- Executar UMA vez no SQL Editor do Supabase.
-- =====================================================================

alter table public.events
  add column if not exists views text[] not null default array['mes','semana','dia']::text[];

alter table public.events drop constraint if exists events_views_check;
alter table public.events
  add constraint events_views_check check (views <@ array['mes','semana','dia']::text[]);
