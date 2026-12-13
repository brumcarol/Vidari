import { useState } from 'react'
import { ColorList, ColorRow } from '../common/ColorRow'
import { usePeek } from '../item/peek'
import { Navigate, useNavigate, useSearch } from '@tanstack/react-router'
import { Heart, Pause, Play, Plus, Star } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { useItemViews } from '../catalog/useItemViews'
import { MyOrderScope, OwnGrid } from '../common/MyOrder'
import type { GItem } from '../catalog/ItemViews'
import { DrawButton } from '../draw/DrawDialog'
import { Button, EmptyState, PillGroup } from '@/design-system/components'
import type { MusicAlbum, MusicLink, MusicTrack } from '@/domain/entities'
import { fmtDuration, fmtTotal } from '@/domain/tracklist'
import { albumTracks, DiscArt, Mosaic, playlistTracks } from './Tracks'
import { cn } from '@/lib/cn'
import { familyIds } from '@/domain/genres'
import { PageHeader } from '../common/PageHeader'
import { FilterSelect, genreFilterId, GenreFilter, NO_GENRE, Stars, type GenreFilterValue } from '../watch/parts'
import { embedUrl } from './embed'
import { AlbumDialog, PlaylistDialog, TrackDialog, useGenreNames } from './MusicDialogs'
import { useMusic, type PlayRef } from './store'
import { useAlbums, useMusicLinks, useTracks } from './useMusicData'
import { useOpenItem } from '../item/useOpenItem'
import { matchesItem } from '@/lib/search'
import { FavFilter } from '../common/FavFilter'
import { SearchBox } from '../common/SearchBox'
import { PeekPencil } from '../calendar/ItemPencil'
import { FavStar } from '../common/FavStar'
import { AlbumsByYear, PlaylistPanel, TrackLibrary } from './LibraryViews'

export const MUSIC_TABS = [
  { key: 'musicas', label: 'Músicas' },
  { key: 'albuns', label: 'Álbuns' },
  { key: 'playlists', label: 'Playlists' },
] as const
export type MusicTab = (typeof MUSIC_TABS)[number]['key']
/** `avaliacoes` era a 4ª aba; o endereço antigo leva para Ouvir › Avaliações. */
export type MusicSearch = { aba?: MusicTab | 'avaliacoes'; item?: string }
export const validateMusicSearch = (s: Record<string, unknown>): MusicSearch => ({
  aba: s.aba === 'avaliacoes' || MUSIC_TABS.some((t) => t.key === s.aba) ? (s.aba as MusicTab) : undefined,
  item: typeof s.item === 'string' ? s.item : undefined,
})

const EMPTY: never[] = []

/** Ouvir › Música: igual a Sons, com as partes em abas no topo (Músicas, Álbuns e Playlists). As avaliações dos álbuns ficam em Ouvir › Avaliações (09/12). */
export function MusicPage() {
  const page = pageByKey('musica')!
  const search = useSearch({ strict: false }) as MusicSearch
  const navigate = useNavigate()
  const tab = search.aba ?? 'musicas'
  const go = (s: MusicSearch) => void navigate({ to: page.path, search: s })
  const counts = useCounts()
  if (tab === 'avaliacoes') return <Navigate to="/ouvir/avaliacoes" replace />
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <PillGroup active={tab} className="view-tabs music-tabs self-start" role="tablist" aria-label="Partes da Música">
          {MUSIC_TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className="view-tab" onClick={() => go(t.key === 'musicas' ? {} : { aba: t.key })}>
              {t.label}
              <span className="text-muted"> · {counts[t.key]}</span>
            </button>
          ))}
        </PillGroup>
        {tab === 'musicas' && <TracksTab openId={search.item} onClear={() => go({})} />}
        {tab === 'albuns' && <AlbumsTab openId={search.item} onClear={() => go({ aba: 'albuns' })} />}
        {tab === 'playlists' && <PlaylistsTab openId={search.item} onClear={() => go({ aba: 'playlists' })} />}
      </div>
    </>
  )
}

function useCounts(): Record<MusicTab, number> {
  return {
    musicas: useTracks().length,
    albuns: useAlbums().length,
    playlists: useMusicLinks().length,
  }
}

/* ---------- Músicas ---------- */

function TrackList({ tracks, onOpen }: { tracks: MusicTrack[]; onOpen: (t: MusicTrack) => void }) {
  const albums = useAlbums()
  const genreNames = useGenreNames()
  const update = useUpdate('music_tracks')
  const { playing, play } = useMusic()
  const peek = usePeek((x) => x.open)
  return (
    <ColorList label="Músicas">
      {tracks.map((t) => {
        const ref: PlayRef = `track:${t.id}`
        const on = playing === ref
        const album = albums.find((a) => a.id === t.albumId)
        const canPlay = !!t.url && !!embedUrl(t.url)
        return (
          <ColorRow
            key={t.id}
            color="var(--v-brand)"
            className={cn('track-c-row', on && 'is-on')}
            title={t.title}
            cover={album?.cover ?? null}
            square
            onOpen={() => onOpen(t)}
            chips={[t.artist || 'sem artista', album?.title, ...genreNames(t.genreIds).slice(0, 2).map((g) => g.name), ...t.moods.slice(0, 2)]}
            extra={
              <>
                {canPlay && (
                  <button type="button" className="icon-btn icon-btn-sm" aria-pressed={on} aria-label={on ? `Fechar ${t.title}` : `Tocar ${t.title}`} onClick={() => play(on ? null : ref)}>
                    {on ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  </button>
                )}
                <button type="button" className="icon-btn icon-btn-sm" aria-pressed={t.favorite} aria-label={t.favorite ? `Tirar ${t.title} das favoritas` : `Favoritar ${t.title}`} onClick={() => update.mutate({ id: t.id, patch: { favorite: !t.favorite } })}>
                  <Star className={cn('h-4 w-4', t.favorite && 'fill-current')} />
                </button>
              </>
            }
            onEdit={() => peek({ tipo: 'musica', id: t.id, edit: true })}
          />
        )
      })}
    </ColorList>
  )
}

/** Filtros comuns: favoritas, gênero › subgênero, artista, clima e busca. */
function useFilters<T extends MusicTrack | MusicAlbum>(xs: T[]) {
  const genres = useCollection('genres').data ?? EMPTY
  const [fav, setFav] = useState(false)
  const [genre, setGenre] = useState<GenreFilterValue>(NO_GENRE)
  const [artist, setArtist] = useState('')
  const [mood, setMood] = useState('')
  const [q, setQ] = useState('')
  const gid = genreFilterId(genre)
  const fam = gid ? familyIds(genres, gid) : null
  const shown = xs.filter(
    (x) =>
      (!fav || x.favorite) &&
      (!fam || x.genreIds.some((id) => fam.has(id))) &&
      (!artist || x.artist?.trim() === artist) &&
      (!mood || x.moods.includes(mood)) &&
      matchesItem(x, q),
  )
  const artists = [...new Set(xs.map((x) => x.artist?.trim()).filter((a): a is string => !!a))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const moods = [...new Set(xs.flatMap((x) => x.moods))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const bar = () => (
    <div className="filter-bar">
      <GenreFilter genres={genres} kind="musica" value={genre} onChange={setGenre} />
      {artists.length > 0 && <FilterSelect label="Artista/banda" value={artist} onChange={setArtist} options={artists.map((a) => ({ value: a, label: a }))} />}
      {moods.length > 0 && <FilterSelect label="Clima" value={mood} onChange={setMood} options={moods.map((m) => ({ value: m, label: m }))} />}
      <FavFilter on={fav} onChange={setFav} label="Só as favoritas" />
    </div>
  )
  const search = (what: string) => <SearchBox label={`Buscar ${what}`} value={q} onChange={setQ} />
  return { shown, bar, search }
}

function TracksTab({ openId, onClear }: { openId?: string; onClear: () => void }) {
  const q = useCollection('music_tracks')
  const tracks = useTracks()
  const { shown, bar, search } = useFilters(tracks)
  const open = useOpenItem()
  const [creating, setCreating] = useState(false)
  const linked = openId ? (tracks.find((t) => t.id === openId) ?? null) : null
  const current = linked
  const iv = useItemViews('musica-musicas', 'Lista', 'as músicas com capa e botão de tocar', ['library', 'board', 'sheet', 'covercards'], [{ id: 'library' }], true)
  const albumsAll = useAlbums()
  const insertTrack = useInsert('music_tracks')
  const trackItem = (t: MusicTrack): GItem => {
    const al = albumsAll.find((a) => a.id === t.albumId)
    return { key: t.id, props: { scope: 'musica', id: t.id }, favorite: !!t.favorite, title: t.title, color: 'var(--v-brand)', image: al?.cover ?? null, status: t.rating ? { label: '★'.repeat(Math.round(t.rating)) } : null, facts: [...(t.artist ? [{ label: 'Artista', value: t.artist }] : []), ...(al ? [{ label: 'Álbum', value: al.title }] : []), ...(t.moods.length ? [{ label: 'Clima', value: t.moods.join(', ') }] : [])], note: t.notes ?? null, group: t.artist ? { key: t.artist, label: t.artist, color: 'var(--v-brand)' } : null, onOpen: () => open('musica', t.id) }
  }
  return (
    <div className="grid gap-5">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="page-toolbar">
          {iv.tabs}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {search('nas Músicas')}
            {iv.menu}
            <DrawButton kind="musica" />
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus /> Nova música
            </Button>
          </div>
        </div>
        {tracks.length > 0 && bar()}
        {q.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : shown.length === 0 ? (
          <div className="card">
            <EmptyState title={tracks.length ? 'Nada aqui com este filtro' : 'Nenhuma música ainda'}>
              <p className="m-0">Ponha as músicas que você ama, com o link do Spotify ou do YouTube para tocar aqui dentro. Depois dá para montar playlists com elas.</p>
              <Button className="mt-3" onClick={() => setCreating(true)}>
                Pôr música
              </Button>
            </EmptyState>
          </div>
        ) : !iv.own ? (
          iv.foreign(shown.map(trackItem), { title: 'Nova música', create: (v) => insertTrack.mutate({ title: v.title, genreIds: [], moods: [], favorite: false, position: 0 }) })
        ) : (
          <MyOrderScope order={iv.order}>
            {iv.view === 'library' ? <TrackLibrary tracks={iv.order.apply(shown, (t) => t.id)} albums={albumsAll} /> : <TrackList tracks={iv.order.apply(shown, (t) => t.id)} onOpen={(t) => open('musica', t.id)} />}
          </MyOrderScope>
        )}
      </div>
      <TrackDialog track={current} open={!!current} onOpenChange={(o) => !o && openId && onClear()} />
      <TrackDialog track={null} open={creating} onOpenChange={setCreating} />
    </div>
  )
}

/* ---------- Álbuns ---------- */

function AlbumsTab({ openId, onClear }: { openId?: string; onClear: () => void }) {
  const q = useCollection('music_albums')
  const albums = useAlbums()
  const tracks = useTracks()
  const { shown, bar, search } = useFilters(albums)
  const open = useOpenItem()
  const [creating, setCreating] = useState(false)
  const linked = openId ? (albums.find((a) => a.id === openId) ?? null) : null
  const current = linked
  const iv = useItemViews('musica-albuns', 'Discos', 'a capa com o vinil e todas as músicas', ['board', 'byyear', 'sheet', 'covercards'], [{ id: 'byyear', hint: 'os álbuns de cada ano, só as capas', after: true }])
  return (
    <div className="flex flex-col gap-3">
      <div className="page-toolbar">
        {iv.tabs}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {search('nos Álbuns')}
          {iv.menu}
          <DrawButton kind="album" />
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus /> Novo álbum
          </Button>
        </div>
      </div>
      {albums.length > 0 && bar()}
      {q.isLoading ? (
        <p className="m-0 text-sm text-muted">Carregando…</p>
      ) : shown.length === 0 ? (
        <div className="card">
          <EmptyState title={albums.length ? 'Nada aqui com este filtro' : 'Nenhum álbum ainda'}>
            <p className="m-0">Guarde os álbuns com capa, artista, ano e o link para tocar aqui.</p>
            <Button className="mt-3" onClick={() => setCreating(true)}>
              Pôr álbum
            </Button>
          </EmptyState>
        </div>
      ) : !iv.own ? (
        iv.foreign(
          shown.map((a): GItem => ({ key: a.id, props: { scope: 'album', id: a.id }, favorite: !!a.favorite, title: a.title, color: 'var(--v-brand)', image: a.cover ?? null, status: a.rating ? { label: '★'.repeat(Math.round(a.rating)) } : null, facts: [...(a.artist ? [{ label: 'Artista', value: a.artist }] : []), ...(a.year ? [{ label: 'Ano', value: String(a.year) }] : [])], note: a.notes ?? null, group: a.artist ? { key: a.artist, label: a.artist, color: 'var(--v-brand)' } : null, onOpen: () => open('album', a.id) })),
        )
      ) : (
        <MyOrderScope order={iv.order}>
          {iv.view === 'byyear' ? (
            <AlbumsByYear albums={iv.order.apply(shown, (a) => a.id)} tracks={tracks} />
          ) : (
            <OwnGrid className="disc-grid" label="Álbuns" items={iv.order.apply(shown, (a) => a.id)} name={(a) => a.title}>
              {(a) => <DiscCard album={a} tracks={tracks} />}
            </OwnGrid>
          )}
        </MyOrderScope>
      )}
      <AlbumDialog album={current} open={!!current} onOpenChange={(o) => !o && openId && onClear()} />
      <AlbumDialog album={null} open={creating} onOpenChange={setCreating} />
    </div>
  )
}

/* ---------- Playlists ---------- */

function PlaylistsTab({ openId, onClear }: { openId?: string; onClear: () => void }) {
  const q = useCollection('music_links')
  const lists = useMusicLinks()
  const tracks = useTracks()
  const open = useOpenItem()
  const [creating, setCreating] = useState(false)
  const linked = openId ? (lists.find((l) => l.id === openId) ?? null) : null
  const current = linked
  const albums = useAlbums()
  const [find, setFind] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const shown = lists.filter((l) => (!onlyFav || l.favorite) && (matchesItem(l, find) || playlistTracks(tracks, l).some((t) => matchesItem(t, find))))
  const iv = useItemViews('musica-playlists', 'Playlists', 'a capa, todas as músicas e o botão de tocar', ['panel', 'board', 'sheet', 'covercards'], [{ id: 'panel' }])
  return (
    <div className="grid gap-5">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="page-toolbar">
          {iv.tabs}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SearchBox label="Buscar nas Playlists" value={find} onChange={setFind} />
            {iv.menu}
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus /> Nova playlist
            </Button>
          </div>
        </div>
        {lists.length > 0 && (
          <div className="filter-bar">
            <FavFilter on={onlyFav} onChange={setOnlyFav} label="Só as playlists favoritas" />
          </div>
        )}
        {q.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : lists.length === 0 ? (
          <div className="card">
            <EmptyState title="Nenhuma playlist ainda">
              <p className="m-0">Crie uma playlist com o link do Spotify ou do YouTube, ou juntando as suas músicas.</p>
              <Button className="mt-3" onClick={() => setCreating(true)}>
                Criar playlist
              </Button>
            </EmptyState>
          </div>
        ) : shown.length === 0 ? (
          <div className="card">
            <EmptyState title="Nada aqui com este filtro" />
          </div>
        ) : !iv.own ? (
          iv.foreign(shown.map((l): GItem => ({ key: l.id, props: { scope: 'playlist', id: l.id }, favorite: !!l.favorite, title: l.name, color: 'var(--v-brand)', image: l.cover ?? null, facts: [{ label: 'Músicas', value: String(l.trackIds.length) }, ...(l.moods.length ? [{ label: 'Clima', value: l.moods.join(', ') }] : [])], note: l.description ?? null, onOpen: () => open('playlist', l.id) })))
        ) : (
          <MyOrderScope order={iv.order}>
            {iv.view === 'panel' ? (
              <PlaylistPanel lists={iv.order.apply(shown, (l) => l.id)} tracks={tracks} albums={albums} />
            ) : (
              <OwnGrid className="disc-grid is-lists" label="Playlists" items={iv.order.apply(shown, (l) => l.id)} name={(l) => l.name}>
                {(l) => <PlaylistBox list={l} tracks={tracks} albums={albums} />}
              </OwnGrid>
            )}
          </MyOrderScope>
        )}
      </div>
      <PlaylistDialog playlist={current} open={!!current} onOpenChange={(o) => !o && openId && onClear()} />
      <PlaylistDialog playlist={null} open={creating} onOpenChange={setCreating} />
    </div>
  )
}

/** Cartão da visualização Discos (prévia de 09/12): a capa com o vinil, o nome e a lista de músicas com a duração. Com mais de 6, mostra 5 e “+ N músicas”. */
function DiscCard({ album: a, tracks }: { album: MusicAlbum; tracks: MusicTrack[] }) {
  const open = useOpenItem()
  const updateAlbum = useUpdate('music_albums')
  const navigate = useNavigate()
  const mine = albumTracks(tracks, a.id)
  const shown = mine.length <= 6 ? mine : mine.slice(0, 5)
  const total = fmtTotal(mine.map((t) => t.durationSec))
  return (
    <article className="disc-card">
      <div className="disc-card-head">
        <button type="button" className="disc-card-art" tabIndex={-1} aria-label={`Abrir ${a.title}`} onClick={() => open('album', a.id)}>
          <DiscArt src={a.cover} title={a.title} />
        </button>
        <div className="disc-card-text">
          <button type="button" className="disc-card-title" onClick={() => open('album', a.id)}>
            {a.title}
          </button>
          <small>{[a.artist, a.year, mine.length ? `${mine.length} ${mine.length === 1 ? 'música' : 'músicas'}` : null, total].filter(Boolean).join(' · ')}</small>
          <button type="button" className="album-review" onClick={() => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'album', id: a.id }, search: { aba: 'avaliacao' } } as never)} aria-label={`${a.rating ? 'Ver a avaliação' : 'Avaliar'}: ${a.title}`}>
            {a.rating ? <Stars value={a.rating} className="stars-sm" /> : 'Avaliar'}
          </button>
        </div>
      </div>
      {mine.length ? (
        <ol className="disc-trk" aria-label={`Músicas de ${a.title}`}>
          {shown.map((t, i) => (
            <li key={t.id}>
              <span className="n">{i + 1}</span>
              <span className="t">
                {t.title}
                {t.favorite && <Heart className="disc-heart" aria-label="favorita" fill="currentColor" />}
              </span>
              <span className="d">{fmtDuration(t.durationSec)}</span>
            </li>
          ))}
          {mine.length > shown.length && (
            <li className="more">
              <button type="button" onClick={() => open('album', a.id)}>
                + {mine.length - shown.length} músicas · abrir o álbum
              </button>
            </li>
          )}
        </ol>
      ) : (
        <p className="disc-empty">Sem músicas ainda. Abra o álbum e cole a lista.</p>
      )}
      <PeekPencil tipo="album" id={a.id} title={a.title} className="pencil-over" />
      <FavStar className="fav-over" on={a.favorite} label={a.title} onChange={(v) => updateAlbum.mutate({ id: a.id, patch: { favorite: v } })} />
    </article>
  )
}

/** Cartão da playlist: o mosaico das capas, o total, Tocar e todas as músicas, com o artista e a duração. */
function PlaylistBox({ list: l, tracks, albums }: { list: MusicLink; tracks: MusicTrack[]; albums: MusicAlbum[] }) {
  const open = useOpenItem()
  const updateList = useUpdate('music_links')
  const { playing, play } = useMusic()
  const mine = playlistTracks(tracks, l)
  const ref: PlayRef = `link:${l.id}`
  const on = playing === ref
  const canPlay = !!l.url && !!embedUrl(l.url)
  return (
    <article className="disc-card is-list">
      <div className="disc-card-head">
        <button type="button" className="disc-card-art" tabIndex={-1} aria-label={`Abrir ${l.name}`} onClick={() => open('playlist', l.id)}>
          <Mosaic list={l} tracks={mine} albums={albums} />
        </button>
        <div className="disc-card-text">
          <button type="button" className="disc-card-title" onClick={() => open('playlist', l.id)}>
            {l.name}
          </button>
          <small>{[mine.length ? `${mine.length} ${mine.length === 1 ? 'música' : 'músicas'}` : 'vazia', fmtTotal(mine.map((t) => t.durationSec)), ...l.moods.slice(0, 2)].filter(Boolean).join(' · ')}</small>
          {canPlay && (
            <Button size="sm" className="self-start" aria-pressed={on} aria-label={on ? `Fechar ${l.name}` : `Tocar ${l.name}`} onClick={() => play(on ? null : ref)}>
              {on ? <Pause /> : <Play />} {on ? 'Fechar' : 'Tocar'}
            </Button>
          )}
        </div>
      </div>
      {mine.length > 0 && (
        <ol className="disc-trk is-wide" aria-label={`Músicas de ${l.name}`}>
          {mine.map((t, i) => (
            <li key={t.id}>
              <span className="n">{i + 1}</span>
              <span className="t">
                {t.title}
                {t.favorite && <Heart className="disc-heart" aria-label="favorita" fill="currentColor" />}
              </span>
              <span className="a">{t.artist}</span>
              <span className="d">{fmtDuration(t.durationSec)}</span>
            </li>
          ))}
        </ol>
      )}
      <PeekPencil tipo="playlist" id={l.id} title={l.name} className="pencil-over" />
      <FavStar className="fav-over" on={l.favorite} label={l.name} onChange={(v) => updateList.mutate({ id: l.id, patch: { favorite: v } })} />
    </article>
  )
}
