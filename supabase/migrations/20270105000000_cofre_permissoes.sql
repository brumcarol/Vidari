-- Cofre (21/12): a migração anterior criou as tabelas e as políticas (RLS), mas esqueceu a permissão
-- de uso para quem está logado. Sem ela, o Supabase recusa toda leitura e o Cofre mostra "tente de novo".
-- As políticas continuam valendo: cada pessoa só vê e mexe nas próprias linhas. Visitantes (anon) seguem sem acesso.
grant select, insert, update, delete on public.vault_keys to authenticated;
grant select, insert, update, delete on public.vault_items to authenticated;
