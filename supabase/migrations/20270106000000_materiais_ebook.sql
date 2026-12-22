-- Materiais de Estudos: tipo novo "E-book" (pedido de 21/12).
-- Os tipos que já existiam continuam iguais; só a regra do tipo passa a aceitar 'ebook'.
alter table public.study_materials drop constraint if exists study_materials_kind_check;
alter table public.study_materials add constraint study_materials_kind_check
  check (kind in ('video', 'playlist', 'ebook', 'aula', 'documentario', 'link', 'pdf', 'apostila', 'outro'));
