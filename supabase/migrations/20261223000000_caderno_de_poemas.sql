-- =====================================================================
-- VIDARI — Caderno de Poemas (grupo Palavras)
-- Somente ADICIONA tabelas novas (não apaga nem muda dados existentes):
--  • poems: os poemas. Só o texto (body) é preciso; tudo o mais é opcional.
--    Aparência (style), capa (cover), referências (refs), versos favoritos
--    (fav_lines) e a “Minha leitura” (reading, separada do texto) ficam aqui.
--  • poem_versions: as versões salvas à mão de cada poema (nunca a cada letra).
--  • poem_collections: coleções; poem_ids guarda a ordem escolhida. Um poema
--    pode estar em várias coleções sem ser copiado.
--  • poem_fragments: palavras, frases e versos soltos, com status. Quando vira
--    poema, o fragmento continua igual e guarda o poema (poem_id).
-- O padrão de aparência dos poemas novos fica na preferência "poemas"
-- (tabela preferences, que já existe).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.poems (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text check (char_length(title) <= 300),
  -- o texto exatamente como foi escrito (espaços, quebras de linha e estrofes)
  body text not null default '' check (char_length(body) <= 200000),
  status text not null default 'rascunho' check (status in ('rascunho', 'pronto')),
  category text check (char_length(category) <= 60),
  tags text[] not null default '{}' check (cardinality(tags) <= 30),
  favorite boolean not null default false,
  archived boolean not null default false,
  style jsonb not null default '{}'::jsonb check (jsonb_typeof(style) = 'object'),
  cover jsonb check (cover is null or jsonb_typeof(cover) = 'object'),
  refs jsonb not null default '[]'::jsonb check (jsonb_typeof(refs) = 'array' and jsonb_array_length(refs) <= 30),
  fav_lines jsonb not null default '[]'::jsonb check (jsonb_typeof(fav_lines) = 'array' and jsonb_array_length(fav_lines) <= 300),
  reading jsonb not null default '{}'::jsonb check (jsonb_typeof(reading) = 'object'),
  -- onde parou de escrever (posição do cursor no texto)
  caret integer check (caret is null or caret >= 0),
  -- quando o título ou o texto mudou pela última vez (updated_at muda com qualquer coisa, até a estrela)
  edited_at timestamptz not null default now(),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.poem_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  poem_id uuid not null references public.poems(id) on delete cascade,
  number integer not null check (number between 1 and 100000),
  title text check (char_length(title) <= 300),
  body text not null default '' check (char_length(body) <= 200000),
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.poem_collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  description text check (char_length(description) <= 4000),
  color text check (char_length(color) <= 40),
  cover jsonb check (cover is null or jsonb_typeof(cover) = 'object'),
  -- os poemas, na ordem escolhida
  poem_ids uuid[] not null default '{}' check (cardinality(poem_ids) <= 2000),
  status text not null default 'andamento' check (status in ('andamento', 'concluida')),
  -- para o PDF da coleção (tudo opcional)
  dedication text check (char_length(dedication) <= 2000),
  opening text check (char_length(opening) <= 20000),
  closing text check (char_length(closing) <= 20000),
  favorite boolean not null default false,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.poem_fragments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 5000),
  status text not null default 'guardado' check (status in ('guardado', 'desenvolvimento', 'transformado')),
  tags text[] not null default '{}' check (cardinality(tags) <= 30),
  favorite boolean not null default false,
  -- o poema em que ele virou (o fragmento continua igual)
  poem_id uuid references public.poems(id) on delete set null,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists poem_versions_poem_idx on public.poem_versions (poem_id);
create index if not exists poem_fragments_poem_idx on public.poem_fragments (poem_id);

-- Segurança: cada pessoa só vê e mexe nos próprios registros
do $$
declare t text;
begin
  foreach t in array array['poems', 'poem_versions', 'poem_collections', 'poem_fragments'] loop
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

-- A versão e o fragmento só podem apontar para um poema da mesma pessoa
create or replace function public.poem_same_owner() returns trigger
language plpgsql security invoker set search_path = public as $$
declare parent_user uuid;
begin
  if new.poem_id is null then
    return new;
  end if;
  select user_id into parent_user from public.poems where id = new.poem_id;
  if parent_user is null or parent_user <> new.user_id then
    raise exception 'registro ligado a outro dono';
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['poem_versions', 'poem_fragments'] loop
    execute format('drop trigger if exists %1$s_owner on public.%1$I', t);
    execute format('create trigger %1$s_owner before insert or update on public.%1$I for each row execute function public.poem_same_owner()', t);
  end loop;
end $$;

commit;
