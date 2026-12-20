-- =====================================================================
-- VIDARI — migração: tipo e link dos itens de um lugar (Explorar)
-- Somente ADICIONA duas colunas em place_items (não apaga nem muda dados):
--  • kind: comida, bebida, produto ou experiência (vazio = o app escolhe
--    pelo tipo do lugar: comida em restaurante/café, produto nos outros).
--  • url: um link do item (cardápio on-line, página do produto…).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

alter table public.place_items add column if not exists kind text;
alter table public.place_items drop constraint if exists place_items_kind_check;
alter table public.place_items add constraint place_items_kind_check check (kind in ('comida', 'bebida', 'produto', 'experiencia'));
alter table public.place_items add column if not exists url text;
alter table public.place_items drop constraint if exists place_items_url_check;
alter table public.place_items add constraint place_items_url_check check (char_length(url) <= 2000);

commit;
