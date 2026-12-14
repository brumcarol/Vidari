-- =====================================================================
-- VIDARI — Diário terapêutico (grupo Palavras)
-- Somente ADICIONA tabelas novas (não apaga nem muda dados existentes):
--  • therapy_journeys: o andamento de cada jornada (status, início, fim e
--    onde parou). Uma linha por jornada.
--  • therapy_sessions: cada vez que um capítulo (ou a Integração da jornada)
--    é feito. As respostas ficam em `answers` junto com o texto da pergunta,
--    para nunca se perderem se o texto editorial mudar. Refazer um capítulo
--    cria uma nova linha (round + 1): a resposta antiga continua guardada.
--  • therapy_entries: os outros registros (registro emocional, reflexão do dia,
--    descoberta, revisão, gatilho, padrão, estratégia e item do inventário).
-- Tudo é privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.therapy_journeys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  journey text not null check (char_length(journey) between 1 and 60),
  status text not null default 'andamento' check (status in ('andamento', 'pausada', 'concluida')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  last_chapter integer check (last_chapter is null or last_chapter between 0 and 100),
  last_step integer check (last_step is null or last_step between 0 and 20),
  last_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.therapy_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  journey text not null check (char_length(journey) between 1 and 60),
  -- número do capítulo; 0 = a sessão de Integração da jornada
  chapter integer not null check (chapter between 0 and 100),
  -- 1 = a primeira vez; refazer o capítulo cria a 2, a 3...
  round integer not null default 1 check (round between 1 and 1000),
  status text not null default 'andamento' check (status in ('andamento', 'concluida')),
  step integer not null default 0 check (step between 0 and 20),
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  last_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.therapy_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('emocao', 'reflexao', 'descoberta', 'revisao', 'gatilho', 'padrao', 'estrategia', 'inventario')),
  -- quando aconteceu (data e hora escolhidas por ela)
  at timestamptz not null default now(),
  -- reflexão do dia: o dia (uma por dia)
  day date,
  title text check (char_length(title) <= 300),
  body text not null default '' check (char_length(body) <= 100000),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  tags text[] not null default '{}' check (cardinality(tags) <= 30),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Sem duplicar: uma linha por jornada, uma por capítulo e vez, uma reflexão por dia
create unique index if not exists therapy_journeys_one on public.therapy_journeys (user_id, journey) where deleted_at is null;
create unique index if not exists therapy_sessions_one on public.therapy_sessions (user_id, journey, chapter, round) where deleted_at is null;
create unique index if not exists therapy_entries_day_one on public.therapy_entries (user_id, day) where kind = 'reflexao' and deleted_at is null;
create index if not exists therapy_entries_kind_idx on public.therapy_entries (user_id, kind, at);

-- Segurança: cada pessoa só vê e mexe nos próprios registros
do $$
declare t text;
begin
  foreach t in array array['therapy_journeys', 'therapy_sessions', 'therapy_entries'] loop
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
