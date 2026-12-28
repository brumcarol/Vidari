-- Avisos (28/12): a função "avisos" roda com o papel interno do Supabase (service_role).
-- Tabelas novas não dão mais permissão sozinhas a ele: aqui vai só o que a função usa. Pode rodar de novo.
grant usage on schema public to service_role;
grant select, insert on public.push_keys to service_role;
grant select, update on public.push_queue to service_role;
grant select, delete on public.push_subscriptions to service_role;
