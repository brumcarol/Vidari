-- =====================================================================
-- VIDARI — migração 0006: ornamentos próprios
-- Somente ADICIONA uma tabela nova (não altera nem apaga dados existentes):
--  • custom_ornaments: imagens PNG ou SVG enviadas por você para usar
--    como ornamento no cabeçalho e nas páginas vazias.
-- A imagem fica guardada como texto (data URL), com limite de tamanho.
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.custom_ornaments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  data_url text not null check (char_length(data_url) <= 600000 and (data_url like 'data:image/png;base64,%' or data_url like 'data:image/svg+xml;base64,%')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists custom_ornaments_user_idx on public.custom_ornaments (user_id);

alter table public.custom_ornaments enable row level security;
revoke all on public.custom_ornaments from anon;
grant select, insert, update, delete on public.custom_ornaments to authenticated;
drop policy if exists "custom_ornaments_select_own" on public.custom_ornaments;
drop policy if exists "custom_ornaments_insert_own" on public.custom_ornaments;
drop policy if exists "custom_ornaments_update_own" on public.custom_ornaments;
drop policy if exists "custom_ornaments_delete_own" on public.custom_ornaments;
create policy "custom_ornaments_select_own" on public.custom_ornaments for select using (user_id = auth.uid());
create policy "custom_ornaments_insert_own" on public.custom_ornaments for insert with check (user_id = auth.uid());
create policy "custom_ornaments_update_own" on public.custom_ornaments for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "custom_ornaments_delete_own" on public.custom_ornaments for delete using (user_id = auth.uid());
drop trigger if exists custom_ornaments_touch on public.custom_ornaments;
create trigger custom_ornaments_touch before update on public.custom_ornaments for each row execute function public.touch_updated_at();

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'custom_ornaments') then
    alter publication supabase_realtime add table public.custom_ornaments;
  end if;
end $$;

commit;
