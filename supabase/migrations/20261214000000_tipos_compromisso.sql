-- =====================================================================
-- VIDARI — migração 0012: tipo de cada compromisso do Calendário
-- Somente ADICIONA uma coluna (não altera nem apaga dados existentes).
-- Os compromissos que já existem ficam como "compromisso".
-- Tipos: compromisso, consulta, aniversario, evento, viagem.
-- Pode ser executada mais de uma vez sem erro.
-- =====================================================================

alter table public.events
  add column if not exists kind text not null default 'compromisso';

alter table public.events drop constraint if exists events_kind_check;
alter table public.events
  add constraint events_kind_check check (kind in ('compromisso', 'consulta', 'aniversario', 'evento', 'viagem'));
