-- =====================================================================
-- VIDARI — migração 0018: sagas de livros
-- Somente ADICIONA estruturas (não apaga dados existentes):
--  • sagas: a saga (nome, autora, sinopse, links e anotações).
--  • books.saga_id: a saga do livro (a ordem continua em series_order).
--  • books.links: links do livro (nome e endereço).
--  • reviews: passa a aceitar a avaliação da saga.
--  • As sagas que já estão escritas nos livros (series_name) viram sagas
--    de verdade, e cada livro fica ligado à dele.
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.sagas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  author text check (char_length(author) <= 300),
  synopsis text check (char_length(synopsis) <= 6000),
  notes text check (char_length(notes) <= 4000),
  links jsonb not null default '[]' check (jsonb_typeof(links) = 'array' and pg_column_size(links) <= 20000),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.books add column if not exists saga_id uuid references public.sagas(id) on delete set null;
alter table public.books add column if not exists links jsonb not null default '[]';
alter table public.books drop constraint if exists books_links_check;
alter table public.books add constraint books_links_check check (jsonb_typeof(links) = 'array' and pg_column_size(links) <= 20000);
create index if not exists books_saga_idx on public.books (saga_id);

alter table public.reviews drop constraint if exists reviews_target_type_check;
alter table public.reviews add constraint reviews_target_type_check check (target_type in ('filme','serie','temporada','episodio','franquia','livro','lugar','saga'));

-- Segurança: cada pessoa só vê as próprias sagas
create index if not exists sagas_user_idx on public.sagas (user_id);
alter table public.sagas enable row level security;
revoke all on public.sagas from anon;
grant select, insert, update, delete on public.sagas to authenticated;
drop policy if exists "sagas_select_own" on public.sagas;
drop policy if exists "sagas_insert_own" on public.sagas;
drop policy if exists "sagas_update_own" on public.sagas;
drop policy if exists "sagas_delete_own" on public.sagas;
create policy "sagas_select_own" on public.sagas for select using (user_id = auth.uid());
create policy "sagas_insert_own" on public.sagas for insert with check (user_id = auth.uid());
create policy "sagas_update_own" on public.sagas for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "sagas_delete_own" on public.sagas for delete using (user_id = auth.uid());
drop trigger if exists sagas_touch on public.sagas;
create trigger sagas_touch before update on public.sagas for each row execute function public.touch_updated_at();
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sagas') then
    alter publication supabase_realtime add table public.sagas;
  end if;
end $$;

-- As sagas já escritas nos livros viram sagas (uma por nome, por pessoa)
insert into public.sagas (user_id, name, author)
select b.user_id, min(trim(b.series_name)), min(b.author)
from public.books b
where b.deleted_at is null and coalesce(trim(b.series_name), '') <> ''
  and not exists (select 1 from public.sagas s where s.user_id = b.user_id and s.deleted_at is null and lower(s.name) = lower(trim(b.series_name)))
group by b.user_id, lower(trim(b.series_name));

update public.books b
set saga_id = s.id
from public.sagas s
where b.saga_id is null and s.user_id = b.user_id and s.deleted_at is null
  and coalesce(trim(b.series_name), '') <> '' and lower(s.name) = lower(trim(b.series_name));

commit;
