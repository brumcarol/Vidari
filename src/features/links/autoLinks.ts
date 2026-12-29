import { useMemo } from 'react'
import { useCollection } from '@/data/hooks'
import { isBy, worksOf } from '@/domain/artists'
import type { Ref } from '@/domain/links'

const EMPTY: never[] = []

/** Uma ligação que vem do próprio cadastro (o álbum da música, a peça do look…): aparece sozinha e só se desfaz no lugar de origem. */
export type AutoLink = { key: string; other: Ref; relation: string }

/**
 * As ligações automáticas de uma coisa, lidas do que já está cadastrado (sem tabela nova, sem copiar nada):
 * música ↔ álbum, playlists e gêneros; filme/livro ↔ gêneros; peça ↔ looks; lugar ↔ gastos das visitas;
 * episódio de saúde ↔ situação, consultas e gastos dos remédios.
 */
export function useAutoLinks(me: Ref): AutoLink[] {
  const tracks = useCollection('music_tracks').data ?? EMPTY
  const albums = useCollection('music_albums').data ?? EMPTY
  const artists = useCollection('music_artists').data ?? EMPTY
  const authors = useCollection('book_authors').data ?? EMPTY
  const playlists = useCollection('music_links').data ?? EMPTY
  const titles = useCollection('titles').data ?? EMPTY
  const books = useCollection('books').data ?? EMPTY
  const looks = useCollection('wardrobe_looks').data ?? EMPTY
  const places = useCollection('places').data ?? EMPTY
  const episodes = useCollection('health_episodes').data ?? EMPTY
  return useMemo(() => {
    const out: AutoLink[] = []
    const add = (type: string, id: string | null | undefined, relation: string) => {
      if (!id || (type === me.type && id === me.id)) return
      out.push({ key: `auto-${type}-${id}-${relation}`, other: { type, id }, relation })
    }
    const alive = <T extends { deletedAt?: string | null }>(xs: T[]) => xs.filter((x) => !x.deletedAt)
    switch (me.type) {
      case 'musica': {
        const t = tracks.find((x) => x.id === me.id)
        if (t) {
          add('album', t.albumId, 'álbum')
          for (const x of alive(artists)) if (isBy(x.name, t.artist)) add('artista', x.id, 'artista')
          for (const g of t.genreIds ?? []) add('genero', g, 'gênero')
        }
        for (const p of alive(playlists)) if (p.trackIds?.includes(me.id)) add('playlist', p.id, 'está na playlist')
        break
      }
      case 'album': {
        const a = albums.find((x) => x.id === me.id)
        for (const x of alive(artists)) if (isBy(x.name, a?.artist)) add('artista', x.id, 'artista')
        for (const g of a?.genreIds ?? []) add('genero', g, 'gênero')
        for (const t of alive(tracks)) if (t.albumId === me.id) add('musica', t.id, 'música do álbum')
        break
      }
      case 'artista': {
        const a = artists.find((x) => x.id === me.id)
        for (const g of a?.genreIds ?? []) add('genero', g, 'gênero')
        const w = a && worksOf(a.name, alive(tracks), alive(albums))
        for (const x of w?.albums ?? []) add('album', x.id, 'álbum')
        for (const x of w?.tracks ?? []) add('musica', x.id, 'música')
        break
      }
      case 'playlist': {
        const p = playlists.find((x) => x.id === me.id)
        for (const id of p?.trackIds ?? []) add('musica', id, 'na playlist')
        break
      }
      case 'titulo':
        for (const g of titles.find((x) => x.id === me.id)?.genreIds ?? []) add('genero', g, 'gênero')
        break
      case 'autor': {
        const a = authors.find((x) => x.id === me.id)
        for (const g of a?.genreIds ?? []) add('genero', g, 'gênero')
        for (const b of a ? alive(books) : []) if (isBy(a!.name, b.author)) add('livro', b.id, 'livro')
        break
      }
      case 'livro':
        for (const x of alive(authors)) if (isBy(x.name, books.find((b) => b.id === me.id)?.author)) add('autor', x.id, 'quem escreveu')
        for (const g of books.find((x) => x.id === me.id)?.genreIds ?? []) add('genero', g, 'gênero')
        break
      case 'peca':
        for (const l of alive(looks)) if (l.itemIds.includes(me.id) || l.elements.some((e) => e.itemId === me.id)) add('look', l.id, 'está no look')
        break
      case 'look': {
        const l = looks.find((x) => x.id === me.id)
        for (const id of new Set([...(l?.itemIds ?? []), ...(l?.elements ?? []).map((e) => e.itemId).filter((x): x is string => !!x)])) add('peca', id, 'peça do look')
        break
      }
      case 'lugar':
        for (const v of places.find((x) => x.id === me.id)?.visits ?? []) add('gasto', v.expenseId, `gasto da visita de ${v.date.split('-').reverse().join('/')}`)
        break
      case 'gasto':
        for (const p of alive(places)) for (const v of p.visits ?? []) if (v.expenseId === me.id) add('lugar', p.id, 'visita')
        for (const e of alive(episodes)) for (const m of e.meds) if (m.expenseId === me.id) add('episodio', e.id, `remédio ${m.name}`)
        break
      case 'episodio': {
        const e = episodes.find((x) => x.id === me.id)
        if (e) {
          add('situacao', e.situationId, 'situação')
          for (const id of e.itemIds) add('consulta', id, 'consulta ou exame do episódio')
          for (const m of e.meds) add('gasto', m.expenseId, `remédio ${m.name}`)
        }
        break
      }
      case 'consulta':
        for (const e of alive(episodes)) if (e.itemIds.includes(me.id)) add('episodio', e.id, 'episódio')
        break
    }
    return out
  }, [me.type, me.id, tracks, albums, artists, authors, playlists, titles, books, looks, places, episodes])
}
