import { GroupList } from '../catalog/GroupList'
import { useState, type CSSProperties } from 'react'
import { ColorList, ColorRow } from '../common/ColorRow'
import { usePeek } from '../item/peek'
import { Navigate, useNavigate, useSearch } from '@tanstack/react-router'
import { Heart, Music, Pause, Play, Plus, Shuffle } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { useItemViews } from '../catalog/useItemViews'
import { MyOrderScope, OwnGrid } from '../common/MyOrder'
import type { GItem } from '../catalog/ItemViews'
import { DrawButton } from '../draw/DrawDialog'
import { Button, EmptyState, PillGroup } from '@/design-system/components'
import type { MusicAlbum, MusicTrack } from '@/domain/entities'
import { playlistTracks } from './Tracks'
import { cn } from '@/lib/cn'
import { familyIds } from '@/domain/genres'
import { PageHeader } from '../common/PageHeader'
import { FilterSelect, Poster, genreFilterId, GenreFilter, NO_GENRE, type GenreFilterValue } from '../watch/parts'
import { colorOfName } from './ambient'
import { embedUrl } from './embed'
import { AlbumDialog, PlaylistDialog, TrackDialog, useGenreNames } from './MusicDialogs'
import { useMusic, type PlayRef } from './store'
import { useAlbums, useMusicLinks, useTracks } from './useMusicData'
import { useOpenItem } from '../item/useOpenItem'
import { matchesItem } from '@/lib/search'
import { FavFilter } from '../common/FavFilter'
import { SearchBox } from '../common/SearchBox'
import { AlbumCard, PlaylistCovers } from './DiscViews'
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
        {tab === 'musicas' && <TracksTab openId={search.item} onClear={() => go({})} onAlbums={() => go({ aba: 'albuns' })} />}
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

const Songs = ({ n }: { n: number }) => <small>{n} {n === 1 ? 'música' : 'músicas'}</small>

/** Música (28/12, prévia aprovada): a última que ela ouviu em destaque, as mais amadas, os álbuns com o disco e por clima. */
function MusicHome({ tracks, onMood, onAlbums }: { tracks: MusicTrack[]; onMood: (m: string) => void; onAlbums: () => void }) {
  const albums = useAlbums()
  const open = useOpenItem()
  const { playing, recent, play } = useMusic()
  const canPlay = (t: MusicTrack) => !!t.url && !!embedUrl(t.url)
  const cover = (t: MusicTrack) => albums.find((a) => a.id === t.albumId)?.cover
  const heard = [playing, ...recent].map((r) => (r?.startsWith('track:') ? tracks.find((t) => t.id === r.slice(6)) : undefined)).find(Boolean)
  const now = heard ?? tracks.find((t) => t.favorite && canPlay(t)) ?? tracks.find(canPlay)
  const loved = [...tracks].filter((t) => t.favorite || (t.rating ?? 0) >= 4).sort((a, b) => Number(b.favorite) - Number(a.favorite) || (b.rating ?? 0) - (a.rating ?? 0)).slice(0, 5)
  const moods = [...new Set(tracks.flatMap((t) => t.moods))].map((m) => ({ m, list: tracks.filter((t) => t.moods.includes(m)) })).sort((a, b) => b.list.length - a.list.length).slice(0, 8)
  const toggle = (t: MusicTrack) => play(playing === `track:${t.id}` ? null : `track:${t.id}`)
  const album = now && albums.find((a) => a.id === now.albumId)
  const draw = () => {
    const l = tracks.filter((t) => canPlay(t) && t.id !== now?.id)
    if (l.length) play(`track:${l[Math.floor(Math.random() * l.length)]!.id}`)
  }
  return (
    <>
      {now && (
        <section className="now" aria-label={heard ? 'Última que você ouviu' : 'Para ouvir'}>
          <button type="button" className="now-cv" tabIndex={-1} aria-label={`Ver ${now.title}`} onClick={() => open('musica', now.id)}>
            <Poster src={cover(now)} title={album?.title ?? now.title} />
          </button>
          <div>
            <small>{heard ? 'Última que você ouviu' : 'Para ouvir agora'}</small>
            <h2>{now.title}</h2>
            <small>{[now.artist, album ? `no álbum ${album.title}` : null].filter(Boolean).join(', ')}</small>
            <div className="now-acts">
              {canPlay(now) && (
                <button type="button" onClick={() => toggle(now)} aria-label={playing === `track:${now.id}` ? 'Parar a música em destaque' : 'Tocar a música em destaque'}>
                  {playing === `track:${now.id}` ? <Pause aria-hidden /> : <Play aria-hidden />} {playing === `track:${now.id}` ? 'Parar' : 'Tocar'}
                </button>
              )}
              {tracks.filter(canPlay).length > 1 && (
                <button type="button" onClick={draw}>
                  <Shuffle aria-hidden /> Sortear uma
                </button>
              )}
            </div>
          </div>
        </section>
      )}
      {(loved.length > 0 || albums.length > 0) && (
        <div className="mus-two">
          {loved.length > 0 && (
            <section className="mus-box" aria-label="As mais amadas">
              <h2>As mais amadas</h2>
              <ol>
                {loved.map((t, i) => (
                  <li key={t.id} className="tk">
                    <small>{i + 1}</small>
                    <Poster src={cover(t)} title={t.title} />
                    <button type="button" className="tk-tx" onClick={() => open('musica', t.id)}>
                      <b>{t.title}</b>
                      <small>{t.artist || 'sem artista'}</small>
                    </button>
                    {t.moods[0] ? <span className="tk-mood">{t.moods[0]}</span> : <span />}
                    {canPlay(t) ? (
                      <button type="button" className="tk-play" aria-label={playing === `track:${t.id}` ? `Parar ${t.title}, das mais amadas` : `Ouvir ${t.title}, das mais amadas`} onClick={() => toggle(t)}>
                        {playing === `track:${t.id}` ? <Pause aria-hidden /> : <Play aria-hidden />}
                      </button>
                    ) : (
                      <span />
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}
          {albums.length > 0 && (
            <section className="mus-box" aria-label="Álbuns em destaque">
              <h2>
                Álbuns
                <button type="button" onClick={onAlbums}>
                  ver todos
                </button>
              </h2>
              <div className="mus-al">
                {[...albums].sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.createdAt.localeCompare(a.createdAt)).slice(0, 4).map((a) => (
                  <button key={a.id} type="button" className="al" onClick={() => open('album', a.id)} style={{ '--c': colorOfName(a.title) } as CSSProperties}>
                    <span className="al-vn" aria-hidden />
                    <span className="al-cv">
                      <Poster src={a.cover} title={a.title} />
                    </span>
                    <b>{a.title}</b>
                    <Songs n={tracks.filter((t) => t.albumId === a.id).length} />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
      {moods.length > 0 && (
        <section className="mus-moods" aria-label="Por clima">
          <h2>Por clima</h2>
          <div>
            {moods.map(({ m, list }) => (
              <button key={m} type="button" onClick={() => onMood(m)} style={{ '--c': colorOfName(m) } as CSSProperties}>
                <span className="mood-im" aria-hidden>
                  {[...new Set(list.map(cover).filter((x): x is string => !!x))].slice(0, 1).map((src) => <Poster key={src} src={src} title={m} />)}
                  {!list.some(cover) && <Music aria-hidden />}
                </span>
                <b>{m}</b>
                <Songs n={list.length} />
              </button>
            ))}
          </div>
        </section>
      )}
      {(now || loved.length > 0) && <h2 className="mus-all">Todas as músicas</h2>}
    </>
  )
}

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
                  <Heart className={cn('h-4 w-4', t.favorite && 'fill-current')} />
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
  return { shown, bar, search, pickMood: setMood, filtering: !!(fav || gid || artist || mood || q.trim()) }
}

function TracksTab({ openId, onClear, onAlbums }: { openId?: string; onClear: () => void; onAlbums: () => void }) {
  const q = useCollection('music_tracks')
  const tracks = useTracks()
  const { shown, bar, search, pickMood, filtering } = useFilters(tracks)
  const open = useOpenItem()
  const [creating, setCreating] = useState(false)
  const linked = openId ? (tracks.find((t) => t.id === openId) ?? null) : null
  const current = linked
  const iv = useItemViews('musica-musicas', 'Lista', 'as músicas com capa e botão de tocar', ['library', 'board', 'sheet', 'covercards'], [{ id: 'library' }], true)
  const albumsAll = useAlbums()
  const insertTrack = useInsert('music_tracks')
  const genreNames = useGenreNames()
  const trackItem = (t: MusicTrack): GItem => {
    const al = albumsAll.find((a) => a.id === t.albumId)
    return { key: t.id, props: { scope: 'musica', id: t.id }, favorite: !!t.favorite, title: t.title, color: 'var(--v-brand)', image: al?.cover ?? null, status: t.rating ? { label: '★'.repeat(Math.round(t.rating)) } : null, facts: [...(t.artist ? [{ label: 'Artista', value: t.artist }] : []), ...(al ? [{ label: 'Álbum', value: al.title }] : []), ...(t.moods.length ? [{ label: 'Clima', value: t.moods.join(', ') }] : [])], note: t.notes ?? null, group: t.artist ? { key: t.artist, label: t.artist, color: 'var(--v-brand)' } : null, onOpen: () => open('musica', t.id) }
  }
  return (
    <div className="grid gap-5">
      {!filtering && <MusicHome tracks={tracks} onMood={pickMood} onAlbums={onAlbums} />}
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
            {iv.view === 'library' ? (
              <GroupList id="musicas" items={iv.order.apply(shown, (t) => t.id)} name={(t) => t.title} rowKey={(t) => t.id} count={['música', 'músicas']} facts={[{ label: 'Artista', of: (t) => t.artist }, { label: 'Álbum', of: (t) => albumsAll.find((a) => a.id === t.albumId)?.title }, { label: 'Gênero', of: (t) => genreNames(t.genreIds)[0]?.name }, { label: 'Nota', of: (t) => t.rating }]}>
                {(list) => <TrackLibrary tracks={list} albums={albumsAll} />}
              </GroupList>
            ) : <TrackList tracks={iv.order.apply(shown, (t) => t.id)} onOpen={(t) => open('musica', t.id)} />}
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
  const iv = useItemViews('musica-albuns', 'Discos', 'o disco saindo da capa, a nota e as músicas', ['board', 'byyear', 'sheet', 'covercards'], [{ id: 'byyear', hint: 'os álbuns de cada ano, só as capas', after: true }])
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
            <GroupList id="albuns" items={iv.order.apply(shown, (a) => a.id)} name={(a) => a.title} rowKey={(a) => a.id} count={['álbum', 'álbuns']} facts={[{ label: 'Artista', of: (a) => a.artist }, { label: 'Ano', of: (a) => a.year }, { label: 'Nota', of: (a) => a.rating }]}>
              {(list) => (
                <OwnGrid className="alb-grid" label="Álbuns" items={list} name={(a) => a.title}>
                  {(a) => <AlbumCard album={a} tracks={tracks} />}
                </OwnGrid>
              )}
            </GroupList>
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
  const iv = useItemViews('musica-playlists', 'Playlists', 'a última que tocou e todas em capas', ['board', 'panel', 'sheet', 'covercards'], [{ id: 'panel', after: true }], false, 'musica-playlists-v2')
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
              <PlaylistCovers lists={iv.order.apply(shown, (l) => l.id)} tracks={tracks} albums={albums} />
            )}
          </MyOrderScope>
        )}
      </div>
      <PlaylistDialog playlist={current} open={!!current} onOpenChange={(o) => !o && openId && onClear()} />
      <PlaylistDialog playlist={null} open={creating} onOpenChange={setCreating} />
    </div>
  )
}
