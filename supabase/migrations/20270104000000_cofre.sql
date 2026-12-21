-- =====================================================================
-- VIDARI — migração: Cofre (senhas e acessos)
-- Cria DUAS tabelas novas (não apaga nem muda nada que já existe):
--  • vault_keys: uma linha por conta. Guarda só as chaves do cofre TRANCADAS
--    (cifradas com a senha e com a chave de recuperação) e a lista de categorias cifrada.
--  • vault_items: um acesso por linha. Nome, link, login, observações e senha
--    chegam aqui já cifrados no aparelho (AES-GCM). Nenhuma coluna tem texto legível.
-- O servidor nunca recebe a senha nem a chave: só textos embaralhados (base64).
-- Exclusão é definitiva (sem Lixeira). Só a dona da conta lê e grava (RLS).
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

create table if not exists public.vault_keys (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  version smallint not null default 1 check (version between 1 and 10),
  -- derivação da chave a partir da senha (PBKDF2-SHA256)
  kdf text not null default 'PBKDF2-SHA256' check (kdf in ('PBKDF2-SHA256')),
  iterations integer not null check (iterations between 100000 and 10000000),
  salt text not null check (char_length(salt) between 16 and 64),
  -- as chaves do cofre, cifradas com a senha
  wrap_iv text not null check (char_length(wrap_iv) between 12 and 32),
  wrap_ct text not null check (char_length(wrap_ct) between 40 and 400),
  -- as mesmas chaves, cifradas com a chave de recuperação
  rec_salt text not null check (char_length(rec_salt) between 16 and 64),
  rec_iv text not null check (char_length(rec_iv) between 12 and 32),
  rec_ct text not null check (char_length(rec_ct) between 40 and 400),
  -- as categorias (cifradas)
  cats_iv text check (cats_iv is null or char_length(cats_iv) between 12 and 32),
  cats_ct text check (cats_ct is null or char_length(cats_ct) <= 40000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vault_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- nome, link, login, observações, categoria e ícone (cifrados juntos)
  meta_iv text not null check (char_length(meta_iv) between 12 and 32),
  meta_ct text not null check (char_length(meta_ct) between 16 and 40000),
  -- a senha (cifrada com outra chave, que só abre quando você confirma a senha)
  secret_iv text not null check (char_length(secret_iv) between 12 and 32),
  secret_ct text not null check (char_length(secret_ct) between 16 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vault_items_user_idx on public.vault_items (user_id);

do $$
declare t text;
begin
  foreach t in array array['vault_keys', 'vault_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('drop policy if exists "%1$s_select_own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_insert_own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_update_own" on public.%1$I', t);
    execute format('drop policy if exists "%1$s_delete_own" on public.%1$I', t);
    execute format('create policy "%1$s_select_own" on public.%1$I for select to authenticated using (user_id = auth.uid())', t);
    execute format('create policy "%1$s_insert_own" on public.%1$I for insert to authenticated with check (user_id = auth.uid())', t);
    execute format('create policy "%1$s_update_own" on public.%1$I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('create policy "%1$s_delete_own" on public.%1$I for delete to authenticated using (user_id = auth.uid())', t);
  end loop;
end $$;

commit;
