-- =====================================================================
-- VIDARI — migração 0013: Partes 5 e 6
-- Somente ADICIONA colunas (não altera nem apaga dados existentes).
-- - favorito (estrelinha) em filmes/séries, livros e itens da Wishlist
-- - "vezes que vi" nos filmes e séries e "vezes que li" nos livros
-- - visitas de cada lugar do Explorar
-- - um comentário opcional em cada ligação entre coisas
-- Pode ser executada mais de uma vez sem erro.
-- =====================================================================

alter table public.titles add column if not exists favorite boolean not null default false;
alter table public.titles add column if not exists watch_log jsonb not null default '[]'::jsonb;
alter table public.books add column if not exists favorite boolean not null default false;
alter table public.books add column if not exists read_log jsonb not null default '[]'::jsonb;
alter table public.wishlist_items add column if not exists favorite boolean not null default false;
alter table public.places add column if not exists visits jsonb not null default '[]'::jsonb;
alter table public.entity_links add column if not exists note text;
