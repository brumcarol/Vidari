-- =====================================================================
-- VIDARI — Diário (o do dia a dia) e Diário de leitura (22/12)
--  • journal_days: um registro por dia escrito (título, respostas das
--    perguntas, escrita livre). Dia sem nada não tem registro.
--  • journal_pages: as páginas extras de um dia (editor em blocos).
--  • reading_entries: três colunas novas — página inicial do trecho,
--    tempo de leitura (minutos) e o assunto das impressões.
-- O emocional do Diário usa o Diário emocional que já existe
-- (therapy_entries); as frases usam as dos livros (books.quotes).
-- Tudo é privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.journal_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  title text check (char_length(title) <= 300),
  -- as respostas: { id da pergunta: { q: pergunta, c: categoria, a: resposta } }
  answers jsonb not null default '{}' check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) <= 1000000),
  free_text text check (char_length(free_text) <= 200000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists journal_days_day_idx on public.journal_days (user_id, day);

create table if not exists public.journal_pages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  title text not null default '' check (char_length(title) <= 200),
  template text check (char_length(template) <= 40),
  blocks jsonb not null default '[]' check (jsonb_typeof(blocks) = 'array' and pg_column_size(blocks) <= 2000000),
  plain text check (char_length(plain) <= 400000),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists journal_pages_day_idx on public.journal_pages (user_id, day);

alter table public.reading_entries add column if not exists page_from integer;
alter table public.reading_entries add column if not exists minutes integer;
alter table public.reading_entries add column if not exists topic text;
alter table public.reading_entries drop constraint if exists reading_entries_extra_check;
alter table public.reading_entries add constraint reading_entries_extra_check check (
  (page_from is null or page_from between 0 and 30000)
  and (minutes is null or minutes between 0 and 1440)
  and (topic is null or char_length(topic) <= 40)
);

do $$
declare t text;
begin
  foreach t in array array['journal_days', 'journal_pages'] loop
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
