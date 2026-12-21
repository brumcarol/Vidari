-- =====================================================================
-- VIDARI — Revisão geral, Etapas 3 a 5 (ligações, leitura e saúde)
-- Somente ADICIONA tabelas e colunas novas (não apaga nem muda dados existentes):
--  • books: links do livro (audiobook, PDF, playlist), "tenho no Kindle" e as
--    versões que ela tem (físico, digital, áudio).
--  • wishlist_items e place_items: "quero comprar em" (o mês planejado da
--    compra; aparece como previsto em Finanças).
--  • reading_entries: o Diário de Leitura. Cada atualização é uma entrada
--    independente (página, capítulo, texto, sentimentos, citações, fotos);
--    nada é sobrescrito.
--  • health_situations: as situações de saúde (Ocorrências), com os campos
--    próprios de cada uma.
--  • health_episodes: cada episódio de uma situação (datas, intensidade,
--    sintomas, evolução, remédios com tempo, efeito e troca, consultas e
--    exames ligados, orientações, fotos). O dinheiro mora em Finanças.
-- Tudo é privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

alter table public.books add column if not exists audiobook_url text;
alter table public.books add column if not exists pdf_url text;
alter table public.books add column if not exists playlist_url text;
alter table public.books add column if not exists kindle boolean not null default false;
alter table public.books add column if not exists versions text[] not null default '{}';
alter table public.books drop constraint if exists books_links_extra_check;
alter table public.books add constraint books_links_extra_check check (char_length(audiobook_url) <= 2000 and char_length(pdf_url) <= 2000 and char_length(playlist_url) <= 2000);
alter table public.books drop constraint if exists books_versions_check;
alter table public.books add constraint books_versions_check check (versions <@ array['fisico', 'digital', 'audio']::text[]);

alter table public.wishlist_items add column if not exists planned_for date;
alter table public.place_items add column if not exists planned_for date;

create table if not exists public.reading_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  book_id uuid not null,
  date date not null,
  page integer check (page is null or page between 0 and 30000),
  chapter text check (char_length(chapter) <= 200),
  -- o que leu (texto livre)
  body text check (char_length(body) <= 20000),
  -- sentimentos (as emoções do Diário)
  feelings text[] not null default '{}' check (cardinality(feelings) <= 20),
  liked text check (char_length(liked) <= 4000),
  disliked text check (char_length(disliked) <= 4000),
  reflections text check (char_length(reflections) <= 8000),
  -- trechos e citações: [{id, text, page}]
  quotes jsonb not null default '[]' check (jsonb_typeof(quotes) = 'array' and pg_column_size(quotes) <= 40000),
  photos text[] not null default '{}' check (cardinality(photos) <= 12),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists reading_entries_book_idx on public.reading_entries (book_id, date);

create table if not exists public.health_situations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  description text check (char_length(description) <= 4000),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  -- os campos próprios dos episódios desta situação: [{id, label, type, options}]
  fields jsonb not null default '[]' check (jsonb_typeof(fields) = 'array' and pg_column_size(fields) <= 8000),
  notes text check (char_length(notes) <= 8000),
  favorite boolean not null default false,
  archived boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.health_episodes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  situation_id uuid not null,
  start_date date not null,
  end_date date,
  intensity smallint check (intensity is null or intensity between 0 and 10),
  -- impacto na rotina: nenhum | pouco | medio | muito | parou
  impact text check (impact is null or impact in ('nenhum', 'pouco', 'medio', 'muito', 'parou')),
  symptoms text[] not null default '{}' check (cardinality(symptoms) <= 40),
  -- evolução dia a dia: [{id, date, text, intensity}]
  evolution jsonb not null default '[]' check (jsonb_typeof(evolution) = 'array' and pg_column_size(evolution) <= 60000),
  -- remédios e tratamentos: [{id, name, dose, start, end, effect, switchedTo, cost, expenseId, notes}]
  meds jsonb not null default '[]' check (jsonb_typeof(meds) = 'array' and pg_column_size(meds) <= 40000),
  -- consultas, exames e procedimentos de Médicos ligados ao episódio
  item_ids uuid[] not null default '{}' check (cardinality(item_ids) <= 40),
  guidance text check (char_length(guidance) <= 8000),
  -- os valores dos campos próprios da situação: {id do campo: valor}
  extra jsonb not null default '{}' check (jsonb_typeof(extra) = 'object' and pg_column_size(extra) <= 8000),
  -- sinais de alerta marcados
  alerts text[] not null default '{}' check (cardinality(alerts) <= 20),
  photos text[] not null default '{}' check (cardinality(photos) <= 20),
  notes text check (char_length(notes) <= 8000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists health_episodes_situation_idx on public.health_episodes (situation_id, start_date);

do $$
declare t text;
begin
  foreach t in array array['reading_entries', 'health_situations', 'health_episodes'] loop
    execute format('create index if not exists %1$s_user_idx on public.%1$I (user_id)', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "%1$s_select_own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_insert_own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_update_own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_delete_own" on public.%1$I', t);
    execute format('create policy "%1$s_select_own" on public.%1$I for select using (user_id = auth.uid())', t);
    execute format('create policy "%1$s_insert_own" on public.%1$I for insert with check (user_id = auth.uid())', t);
    execute format('create policy "%1$s_update_own" on public.%1$I for update using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('create policy "%1$s_delete_own" on public.%1$I for delete using (user_id = auth.uid())', t);
    execute format('drop trigger if exists %1$s_touch on public.%1$I', t);
    execute format('create trigger %1$s_touch before update on public.%1$I for each row execute function public.touch_updated_at()', t);
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

commit;
