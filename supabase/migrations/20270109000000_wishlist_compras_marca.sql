-- 27/12: Wishlist "a caminho", avaliação das compras, marca no estoque, página do Fichário, produtos nas tarefas da casa e movimento dos exercícios.
-- Só acrescenta: nada do que já está salvo muda. Pode ser rodado mais de uma vez.
alter table public.wishlist_items drop constraint if exists wishlist_items_status_check;
alter table public.wishlist_items add constraint wishlist_items_status_check
  check (status in ('quero', 'pesquisando', 'caminho', 'comprado'));
alter table public.wishlist_items add column if not exists arrives_on date;

alter table public.reviews drop constraint if exists reviews_target_type_check;
alter table public.reviews add constraint reviews_target_type_check
  check (target_type in ('filme', 'serie', 'temporada', 'episodio', 'franquia', 'livro', 'lugar', 'saga', 'album', 'desejo', 'compra'));

alter table public.food_items add column if not exists brand text check (brand is null or char_length(brand) <= 120);

-- Página do Fichário: capa, ícone, largura e propriedades de cada anotação.
alter table public.study_notes add column if not exists page jsonb not null default '{}'::jsonb;

-- Tarefa da casa: os produtos do estoque que ela usa (id e quanto gasta por vez).
alter table public.house_tasks add column if not exists stock_uses jsonb not null default '[]'::jsonb;

-- Exercício: qual movimento a animação mostra.
alter table public.fit_exercises add column if not exists movement text check (movement is null or char_length(movement) <= 60);
