import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, EmptyState } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import type { MusicArtist } from '@/domain/entities'
import { ARTIST_KINDS, artistKindLabel, artistsToAdd, isBy, worksOf } from '@/domain/artists'
import { matchesQuery } from '@/lib/search'
import { PeekPencil } from '../calendar/ItemPencil'
import { FavStar } from '../common/FavStar'
import { PageHeader } from '../common/PageHeader'
import { SearchBox } from '../common/SearchBox'
import { CountChips } from '../common/Toolbar'
import { useOpenItem } from '../item/useOpenItem'
import { ShelfHead } from '../watch/TitleShelves'
import { ArtistArt } from './ArtistArt'
import { ArtistDialog } from './ArtistDialog'
import { useGenreNames } from './MusicDialogs'
import { useAlbums, useArtists, useTracks } from './useMusicData'

/** Ouvir › Artistas (28/12, prévia aprovada): os favoritos em cartazes, todos em fotos redondas e os nomes que já estão nas músicas. */
export function ArtistsPage() {
  const q = useCollection('music_artists')
  const artists = useArtists()
  const tracks = useTracks()
  const albums = useAlbums()
  const names = useGenreNames()
  const insert = useInsert('music_artists')
  const [kind, setKind] = useState('todos')
  const [find, setFind] = useState('')
  const [creating, setCreating] = useState(false)
  const [more, setMore] = useState(false)
  const info = (a: MusicArtist) => [artistKindLabel(a.kind), names(a.genreIds)[0]?.name].filter(Boolean).join(' · ')
  const shown = artists
    .filter((a) => (kind === 'todos' || a.kind === kind) && (!find.trim() || matchesQuery([a.name, a.country, a.notes, ...names(a.genreIds).map((g) => g.name), ...a.members.map((m) => m.t)].filter(Boolean).join(' '), find)))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  const favs = shown.filter((a) => a.favorite)
  const toAdd = useMemo(() => artistsToAdd(artists, tracks, albums), [artists, tracks, albums])
  const quick = (name: string) => {
    const from = [...albums, ...tracks].filter((x) => isBy(name, x.artist))
    insert.mutate({ name, kind: null, photo: null, genreIds: [...new Set(from.flatMap((x) => x.genreIds))].slice(0, 20), members: [], shows: [], favorite: false, position: Date.now() })
    toast({ message: `${name} entrou em Artistas.` })
  }
  return (
    <>
      <PageHeader page={pageByKey('artistas')!} />
      <div className="mx-auto grid max-w-[1240px] gap-6 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <CountChips label="Tipo de artista" value={kind} onChange={setKind} options={[{ value: 'todos', label: 'Todos', n: artists.length }, ...ARTIST_KINDS.map((k) => ({ value: k.value as string, label: k.many, n: artists.filter((a) => a.kind === k.value).length }))]} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SearchBox label="Buscar nos Artistas" value={find} onChange={setFind} />
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus /> Artista
            </Button>
          </div>
        </div>
        {q.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : !shown.length ? (
          <div className="card">
            <EmptyState title={artists.length ? 'Ninguém aqui com este filtro' : 'Nenhum artista ainda'}>
              {!artists.length && (
                <>
                  <p className="m-0">Cadastre as bandas, os cantores e as cantoras que você ama. As músicas e os álbuns deles que já estão no app aparecem sozinhos.</p>
                  <Button className="mt-3" onClick={() => setCreating(true)}>
                    Cadastrar artista
                  </Button>
                </>
              )}
            </EmptyState>
          </div>
        ) : (
          <>
            {favs.length > 0 && (
              <section aria-label="Favoritos">
                <ShelfHead title="Favoritos" />
                <div className="at-posters">
                  {favs.map((a) => (
                    <ArtistCard key={a.id} a={a} info={info(a)} poster />
                  ))}
                </div>
              </section>
            )}
            <section aria-label="Todos os artistas">
              <ShelfHead title={kind === 'todos' ? 'Todos' : ARTIST_KINDS.find((k) => k.value === kind)!.many} sub={`${shown.length} ${shown.length === 1 ? 'artista' : 'artistas'}`} />
              <div className="at-grid">
                {shown.map((a) => {
                  const w = worksOf(a.name, tracks, albums)
                  const n = [w.tracks.length && `${w.tracks.length} ${w.tracks.length === 1 ? 'música' : 'músicas'}`, w.albums.length && `${w.albums.length} ${w.albums.length === 1 ? 'álbum' : 'álbuns'}`].filter(Boolean).join(' · ')
                  return <ArtistCard key={a.id} a={a} info={info(a)} count={n} />
                })}
              </div>
            </section>
          </>
        )}
        {toAdd.length > 0 && (
          <section className="card at-add" aria-label="Já estão nas suas músicas">
            <h2>Já estão nas suas músicas</h2>
            <p>Os nomes que você escreveu nas músicas e nos álbuns. Um toque cadastra.</p>
            <div>
              {(more ? toAdd : toAdd.slice(0, 16)).map((x) => (
                <button key={x.name} type="button" onClick={() => quick(x.name)} aria-label={`Cadastrar ${x.name}`}>
                  <Plus aria-hidden /> {x.name}
                </button>
              ))}
              {!more && toAdd.length > 16 && (
                <button type="button" className="is-more" onClick={() => setMore(true)}>
                  mais {toAdd.length - 16}
                </button>
              )}
            </div>
          </section>
        )}
      </div>
      <ArtistDialog artist={null} open={creating} onOpenChange={setCreating} />
    </>
  )
}

function ArtistCard({ a, info, count, poster }: { a: MusicArtist; info: string; count?: string; poster?: boolean }) {
  const open = useOpenItem()
  const update = useUpdate('music_artists')
  return (
    <article className={poster ? 'at-po' : 'at-ar'}>
      <button type="button" className="at-open" onClick={() => open('artista', a.id)} aria-label={`Abrir ${a.name}`}>
        <ArtistArt a={a} className="at-ph" />
        <span className="at-tx">
          <b>{a.name}</b>
          <small>{info}</small>
          {count && <small>{count}</small>}
        </span>
      </button>
      <PeekPencil tipo="artista" id={a.id} title={a.name} className="pencil-over" />
      <FavStar className="fav-over" on={a.favorite} label={a.name} onChange={(favorite) => update.mutate({ id: a.id, patch: { favorite } })} />
    </article>
  )
}
