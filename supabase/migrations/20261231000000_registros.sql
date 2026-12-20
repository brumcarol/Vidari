-- =====================================================================
-- VIDARI — Registros ao concluir (hábitos, tarefas, atividades da rotina
-- e compromissos)
-- Somente ADICIONA uma tabela nova (não apaga nem muda dados existentes):
--  • check_records: o que ela registra quando marca algo como feito
--    (comentário, fotos, cor, número e a coisa ligada, ex.: o livro lido).
--    Cada registro é independente: vários no mesmo dia, nada é sobrescrito.
-- Tudo é privado: cada pessoa só lê e mexe nos próprios registros (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.check_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- habit | task | routine | event
  item_kind text not null check (item_kind in ('habit', 'task', 'routine', 'event')),
  item_id uuid not null,
  date date not null,
  note text check (char_length(note) <= 8000),
  photos text[] not null default '{}' check (cardinality(photos) <= 12),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  -- nome da cor (ex.: o nome do esmalte)
  color_name text check (char_length(color_name) <= 120),
  amount double precision,
  -- a coisa ligada ao registro (ex.: livro, produto), pelo tipo das Ligações
  ref_type text check (char_length(ref_type) <= 40),
  ref_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists check_records_item_idx on public.check_records (item_kind, item_id, date);
create index if not exists check_records_ref_idx on public.check_records (ref_type, ref_id);

do $$
declare t text;
begin
  foreach t in array array['check_records'] loop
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
