-- =====================================================================
-- VIDARI — migração 0019: sagas completas e o Ouvir novo
-- Somente ADICIONA estruturas (não apaga dados existentes):
--  • sagas: capa, quantos livros a saga tem e a estrela de favorita.
--  • music_tracks: a duração (em segundos) e a letra da música.
--  • reviews: passa a aceitar a avaliação guiada do álbum.
-- Pode ser executada mais de uma vez sem erro. Roda numa transação.
-- =====================================================================

begin;

alter table public.sagas add column if not exists cover text;
alter table public.sagas add column if not exists total_books integer;
alter table public.sagas add column if not exists favorite boolean not null default false;
alter table public.sagas drop constraint if exists sagas_cover_check;
alter table public.sagas add constraint sagas_cover_check check (cover is null or char_length(cover) <= 2000);
alter table public.sagas drop constraint if exists sagas_total_books_check;
alter table public.sagas add constraint sagas_total_books_check check (total_books is null or total_books between 1 and 200);

alter table public.music_tracks add column if not exists duration_sec integer;
alter table public.music_tracks add column if not exists lyrics text;
alter table public.music_tracks drop constraint if exists music_tracks_duration_sec_check;
alter table public.music_tracks add constraint music_tracks_duration_sec_check check (duration_sec is null or duration_sec between 1 and 36000);
alter table public.music_tracks drop constraint if exists music_tracks_lyrics_check;
alter table public.music_tracks add constraint music_tracks_lyrics_check check (lyrics is null or char_length(lyrics) <= 20000);

alter table public.reviews drop constraint if exists reviews_target_type_check;
alter table public.reviews add constraint reviews_target_type_check check (target_type in ('filme','serie','temporada','episodio','franquia','livro','lugar','saga','album'));

commit;
