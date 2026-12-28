-- =====================================================================
-- VIDARI — Favoritos do Mês
-- Somente ADICIONA quatro tabelas novas (não apaga nem muda dados existentes):
--  • fav_categories: categorias e subcategorias (editáveis).
--  • fav_questions: as perguntas sugeridas, todas opcionais.
--  • fav_editions: uma edição por mês (capa, palavra, frase, fotos, cor,
--    anotações, respostas do mês e o encerramento, que é a tarefa do Calendário).
--  • fav_items: os favoritos de cada mês. ref_type + ref_id apontam para o
--    registro original (livro, filme, receita, lugar...), sem copiar o cadastro;
--    "snapshot" guarda só um resumo, para o histórico não se perder.
-- As respostas guardam o texto da pergunta: mudar o modelo não mexe no passado.
-- Tudo é privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.fav_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  -- [{ "id", "name", "src": ["livro"], "archived" }]
  subs jsonb not null default '[]' check (jsonb_typeof(subs) = 'array' and pg_column_size(subs) <= 200000),
  archived boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.fav_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 400),
  scope text not null default 'favorito' check (scope in ('favorito', 'edicao')),
  category_id uuid references public.fav_categories(id) on delete set null,
  sub_id text check (char_length(sub_id) <= 40),
  active boolean not null default true,
  archived boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.fav_editions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  title text check (char_length(title) <= 200),
  word text check (char_length(word) <= 80),
  phrase text check (char_length(phrase) <= 1000),
  notes text check (char_length(notes) <= 40000),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  cover_mode text not null default 'favoritos' check (cover_mode in ('favoritos', 'foto', 'colagem')),
  cover text check (char_length(cover) <= 3000),
  photos text[] not null default '{}' check (cardinality(photos) <= 40),
  answers jsonb not null default '[]' check (jsonb_typeof(answers) = 'array' and pg_column_size(answers) <= 1000000),
  layout jsonb not null default '[]' check (jsonb_typeof(layout) = 'array' and pg_column_size(layout) <= 10000),
  done boolean not null default false,
  done_at timestamptz,
  task_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, month)
);

create table if not exists public.fav_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  chosen_on date,
  category_id uuid references public.fav_categories(id) on delete set null,
  sub_id text check (char_length(sub_id) <= 40),
  ref_type text check (char_length(ref_type) <= 40),
  ref_id text check (char_length(ref_id) <= 120),
  review_id text check (char_length(review_id) <= 120),
  snapshot jsonb not null default '{}' check (jsonb_typeof(snapshot) = 'object' and pg_column_size(snapshot) <= 40000),
  title text check (char_length(title) <= 400),
  image text check (char_length(image) <= 3000),
  description text check (char_length(description) <= 8000),
  rating numeric check (rating is null or rating between 0 and 5),
  why text check (char_length(why) <= 20000),
  quote text check (char_length(quote) <= 4000),
  tags text[] not null default '{}' check (cardinality(tags) <= 40),
  notes text check (char_length(notes) <= 20000),
  answers jsonb not null default '[]' check (jsonb_typeof(answers) = 'array' and pg_column_size(answers) <= 1000000),
  main boolean not null default false,
  top boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists fav_items_month_idx on public.fav_items (user_id, month);
create index if not exists fav_items_ref_idx on public.fav_items (user_id, ref_type, ref_id);
create index if not exists fav_items_category_idx on public.fav_items (category_id);
create index if not exists fav_questions_category_idx on public.fav_questions (category_id);

-- Segurança: cada pessoa só vê e mexe nos próprios registros
do $$
declare t text;
begin
  foreach t in array array['fav_categories', 'fav_questions', 'fav_editions', 'fav_items'] loop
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
