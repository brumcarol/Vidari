-- =====================================================================
-- VIDARI — migração: ícone dos hobbies
-- Somente ADICIONA duas colunas em hobbies (não apaga nem muda dados):
--  • icon: o ícone do hobby (GIF ou PNG enviado, ou o link de uma imagem).
--  • icon_bg: a cor do fundo do ícone (#rrggbb). Vazio = a cor do pilar.
-- A foto de capa continua existindo (opcional), só sai do cartão.
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

alter table public.hobbies add column if not exists icon text;
alter table public.hobbies drop constraint if exists hobbies_icon_check;
alter table public.hobbies add constraint hobbies_icon_check check (char_length(icon) <= 2000);
alter table public.hobbies add column if not exists icon_bg text;
alter table public.hobbies drop constraint if exists hobbies_icon_bg_check;
alter table public.hobbies add constraint hobbies_icon_bg_check check (icon_bg ~ '^#[0-9a-fA-F]{6}$');

commit;
