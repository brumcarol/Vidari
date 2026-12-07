import { useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useCollection } from '@/data/hooks'
import { pillarVar } from '@/domain/pillars'
import { LINK_TYPE_LABELS, type LinkType, type Ref } from '@/domain/links'
import { usePeek, type PeekKind } from '../item/peek'

const EMPTY: never[] = []
export type Linkable = { type: LinkType; id: string; title: string; sub: string; color: string; image?: string | null }

/** Tudo o que dá para ligar, num índice só (para buscar em “+ Ligar” e mostrar o nome do outro lado). */
export function useLinkables() {
  const titles = useCollection('titles').data ?? EMPTY
  const books = useCollection('books').data ?? EMPTY
  const tracks = useCollection('music_tracks').data ?? EMPTY
  const albums = useCollection('music_albums').data ?? EMPTY
  const playlists = useCollection('music_links').data ?? EMPTY
  const places = useCollection('places').data ?? EMPTY
  const hobbies = useCollection('hobbies').data ?? EMPTY
  const wishes = useCollection('wishlist_items').data ?? EMPTY
  const inspirations = useCollection('inspirations').data ?? EMPTY
  const genres = useCollection('genres').data ?? EMPTY
  const goals = useCollection('goals').data ?? EMPTY
  const projects = useCollection('projects').data ?? EMPTY
  return useMemo(() => {
    const all: Linkable[] = [
      ...titles.map((t) => ({ type: 'titulo' as const, id: t.id, title: t.title, sub: `${t.kind === 'serie' ? 'Série' : 'Filme'}${t.year ? ` · ${t.year}` : ''}`, color: '#8a3550', image: t.poster })),
      ...books.map((b) => ({ type: 'livro' as const, id: b.id, title: b.title, sub: ['Livro', b.author].filter(Boolean).join(' · '), color: '#4e8a6a', image: b.cover })),
      ...tracks.map((t) => ({ type: 'musica' as const, id: t.id, title: t.title, sub: ['Música', t.artist].filter(Boolean).join(' · '), color: '#c2577f' })),
      ...albums.map((a) => ({ type: 'album' as const, id: a.id, title: a.title, sub: ['Álbum', a.artist].filter(Boolean).join(' · '), color: '#b0703a', image: a.cover })),
      ...playlists.map((p) => ({ type: 'playlist' as const, id: p.id, title: p.name, sub: 'Playlist', color: '#8b6bb8', image: p.cover })),
      ...places.map((p) => ({ type: 'lugar' as const, id: p.id, title: p.name, sub: ['Lugar', p.kind, p.city].filter(Boolean).join(' · '), color: '#4f6fb0', image: p.photo })),
      ...hobbies.map((h) => ({ type: 'hobby' as const, id: h.id, title: h.name, sub: 'Hobby', color: h.pillar ? pillarVar(h.pillar) : '#3f8f8f', image: h.cover })),
      ...wishes.map((w) => ({ type: 'desejo' as const, id: w.id, title: w.title, sub: 'Wishlist', color: '#8a6248', image: w.image })),
      ...inspirations.map((i) => ({ type: 'inspiracao' as const, id: i.id, title: i.name, sub: 'Inspiração', color: i.pillar ? pillarVar(i.pillar) : '#8b6bb8' })),
      ...genres.map((g) => ({ type: 'genero' as const, id: g.id, title: g.name, sub: 'Gênero', color: g.color ?? '#6b3f7a' })),
      ...goals.map((g) => ({ type: 'meta' as const, id: g.id, title: g.title, sub: 'Meta', color: g.pillar ? pillarVar(g.pillar) : '#6b3f7a' })),
      ...projects.map((p) => ({ type: 'projeto' as const, id: p.id, title: p.title, sub: 'Projeto', color: '#6b3f7a' })),
    ]
    const byKey = new Map(all.map((x) => [`${x.type}:${x.id}`, x]))
    return { all, find: (r: Ref) => byKey.get(`${r.type}:${r.id}`) ?? null }
  }, [titles, books, tracks, albums, playlists, places, hobbies, wishes, inspirations, genres, goals, projects])
}

export const typeLabel = (t: string) => LINK_TYPE_LABELS[t as LinkType] ?? 'Coisa'

/** Abrir o outro lado de uma ligação: a paginazinha dele (gênero abre a página do gênero). */
export function useOpenRef() {
  const open = usePeek((s) => s.open)
  const navigate = useNavigate()
  return (r: Ref) => {
    if (r.type === 'genero') void navigate({ to: '/generos', search: { g: r.id } } as never)
    else open({ tipo: r.type as PeekKind, id: r.id })
  }
}
