-- =====================================================================
-- VIDARI — migração 0020: cardápio, planejamento dos lugares e favoritos
-- Somente ADICIONA estruturas (não apaga nem muda dados existentes):
--  • place_items: os itens de um lugar (pratos, bebidas, sobremesas…) e os
--    produtos experimentados ou comprados, com a avaliação de cada um.
--  • places: descrição, fotos do cardápio, orçamento desejado e orçamento
--    por visita (os gastos de verdade ficam em cada visita, em visits).
--  • favorite (★) em lugares, hobbies e franquias, como já existe nos outros.
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

alter table public.places add column if not exists description text;
alter table public.places drop constraint if exists places_description_check;
alter table public.places add constraint places_description_check check (char_length(description) <= 4000);
alter table public.places add column if not exists menu_photos jsonb not null default '[]';
alter table public.places drop constraint if exists places_menu_photos_check;
alter table public.places add constraint places_menu_photos_check check (jsonb_typeof(menu_photos) = 'array' and pg_column_size(menu_photos) <= 20000);
alter table public.places add column if not exists budget numeric(12, 2);
alter table public.places drop constraint if exists places_budget_check;
alter table public.places add constraint places_budget_check check (budget >= 0);
alter table public.places add column if not exists visit_budget numeric(12, 2);
alter table public.places drop constraint if exists places_visit_budget_check;
alter table public.places add constraint places_visit_budget_check check (visit_budget >= 0);

alter table public.places add column if not exists favorite boolean not null default false;
alter table public.hobbies add column if not exists favorite boolean not null default false;
alter table public.franchises add column if not exists favorite boolean not null default false;

create table if not exists public.place_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- o lugar de onde é (vazio = produto sem lugar); excluir o lugar de vez não apaga o item
  place_id uuid references public.places(id) on delete set null,
  name text not null check (char_length(name) between 1 and 200),
  description text check (char_length(description) <= 2000),
  category text check (char_length(category) <= 60),
  photo text check (char_length(photo) <= 2000),
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array' and pg_column_size(photos) <= 20000),
  -- preço do cardápio (estimativa; nunca conta como gasto)
  price numeric(12, 2) check (price >= 0),
  notes text check (char_length(notes) <= 2000),
  status text not null default 'quero' check (status in ('quero', 'experimentei', 'sem_interesse')),
  -- a avaliação do item
  tried_on date,
  price_paid numeric(12, 2) check (price_paid >= 0),
  rating numeric(2, 1) check (rating between 0 and 5),
  comments text check (char_length(comments) <= 4000),
  pros text check (char_length(pros) <= 2000),
  cons text check (char_length(cons) <= 2000),
  buy_again text check (buy_again in ('sim', 'talvez', 'nao')),
  recommend text check (recommend in ('sim', 'talvez', 'nao')),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Segurança: cada pessoa só vê os próprios itens
create index if not exists place_items_user_idx on public.place_items (user_id);
create index if not exists place_items_place_idx on public.place_items (place_id);
alter table public.place_items enable row level security;
revoke all on public.place_items from anon;
grant select, insert, update, delete on public.place_items to authenticated;
drop policy if exists "place_items_select_own" on public.place_items;
drop policy if exists "place_items_insert_own" on public.place_items;
drop policy if exists "place_items_update_own" on public.place_items;
drop policy if exists "place_items_delete_own" on public.place_items;
create policy "place_items_select_own" on public.place_items for select using (user_id = auth.uid());
create policy "place_items_insert_own" on public.place_items for insert with check (user_id = auth.uid());
create policy "place_items_update_own" on public.place_items for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "place_items_delete_own" on public.place_items for delete using (user_id = auth.uid());
drop trigger if exists place_items_touch on public.place_items;
create trigger place_items_touch before update on public.place_items for each row execute function public.touch_updated_at();
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'place_items') then
    alter publication supabase_realtime add table public.place_items;
  end if;
end $$;

commit;
