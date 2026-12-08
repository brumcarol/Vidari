-- =====================================================================
-- VIDARI — migração 0016: Sorteio também no Explorar e na Música
-- Só amplia a lista de tipos que o Sorteio aceita (lugar, música e álbum).
-- Não altera nem apaga dados. Pode ser executada mais de uma vez sem erro.
-- =====================================================================

alter table public.draws drop constraint if exists draws_target_type_check;
alter table public.draws add constraint draws_target_type_check check (target_type in ('filme', 'serie', 'livro', 'hobby', 'lugar', 'musica', 'album'));
