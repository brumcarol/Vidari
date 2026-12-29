-- =====================================================================
-- VIDARI — Biblioteca › Autores: quem escreveu os livros
-- Somente ADICIONA a tabela book_authors (não apaga nem muda nada).
-- Os livros continuam onde estão: o app junta pelo nome escrito no campo do autor.
-- É tudo privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.book_authors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  photo text check (char_length(photo) <= 2000),
  genre_ids uuid[] not null default '{}' check (cardinality(genre_ids) <= 20),
  country text check (char_length(country) <= 80),
  url text check (url is null or (char_length(url) <= 2000 and url ~ '^https?://')),
  similar_ids uuid[] not null default '{}' check (cardinality(similar_ids) <= 60),
  notes text check (char_length(notes) <= 20000),
  rating numeric(2, 1) check (rating between 0 and 5),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists book_authors_user_idx on public.book_authors (user_id);

alter table public.book_authors enable row level security;
revoke all on public.book_authors from anon;
grant select, insert, update, delete on public.book_authors to authenticated;
drop policy if exists "book_authors_select_own" on public.book_authors;
drop policy if exists "book_authors_insert_own" on public.book_authors;
drop policy if exists "book_authors_update_own" on public.book_authors;
drop policy if exists "book_authors_delete_own" on public.book_authors;
create policy "book_authors_select_own" on public.book_authors for select using (user_id = auth.uid());
create policy "book_authors_insert_own" on public.book_authors for insert with check (user_id = auth.uid());
create policy "book_authors_update_own" on public.book_authors for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "book_authors_delete_own" on public.book_authors for delete using (user_id = auth.uid());
drop trigger if exists book_authors_touch on public.book_authors;
create trigger book_authors_touch before update on public.book_authors for each row execute function public.touch_updated_at();

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'book_authors') then
    alter publication supabase_realtime add table public.book_authors;
  end if;
end $$;

commit;
