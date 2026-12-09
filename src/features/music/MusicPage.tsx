import { useState } from 'react'
import { ColorList, ColorRow } from '../common/ColorRow'
import { usePeek } from '../item/peek'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Pause, Play, Plus, Star } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { useItemViews } from '../catalog/useItemViews'
import { MyOrderScope, OwnGrid } from '../common/MyOrder'
import type { GItem } from '../catalog/ItemViews'
import { DrawButton } from '../draw/DrawDialog'
import { Button, EmptyState, PillGroup } from '@/design-system/components'
import type { MusicAlbum, MusicTrack } from '@/domain/entities'
import { cn } from '@/lib/cn'
import { familyIds } from '@/domain/genres'
import { PageHeader } from '../common/PageHeader'
import { FilterSelect, genreFilterId, GenreFilter, NO_GENRE, Poster, Stars, type GenreFilterValue } from '../watch/parts'
import { embedUrl } from './embed'
import { AlbumDialog, PlaylistDialog, TrackDialog, useGenreNames } from './MusicDialogs'
import { useMusic, type PlayRef } from './store'
import { useAlbums, useMusicLinks, useTracks } from './useMusicData'
import { useOpenItem } from '../item/useOpenItem'
import type { AlbumReview } from '../item/MusicItemPages'
import { matchesItem } from '@/lib/search'
import { FavFilter } from '../common/FavFilter'
import { SearchBox } from '../common/SearchBox'
import { PeekPencil } from '../calendar/ItemPencil'

export const MUSIC_TABS = [
  { key: 'musicas', label: 'Músicas' },
  { key: 'albuns', label: 'Álbuns' },
  { key: 'playlists', label: 'Playlists' },
  { key: 'avaliacoes', label: 'Avaliações' },
] as const
export type MusicTab = (typeof MUSIC_TABS)[number]['key']
export type MusicSearch = { aba?: MusicTab; item?: string }
export const validateMusicSearch = (s: Record<string, unknown>): MusicSearch => ({
  aba: MUSIC_TABS.some((t) => t.key === s.aba) ? (s.aba as MusicTab) : undefined,
  item: typeof s.item === 'string' ? s.item : undefined,
})

const EMPTY: never[] = []

/** Ouvir › Música: igual a Sons, com as partes em abas no topo (Músicas, Álbuns, Playlists e Avaliações), sem subpáginas no menu (pedido de 07/12). */
export function MusicPage() {
  const page = pageByKey('musica')!
  const search = useSearch({ strict: false }) as MusicSearch
  const navigate = useNavigate()
  const tab = search.aba ?? 'musicas'
  const go = (s: MusicSearch) => void navigate({ to: page.path, search: s })
  const counts = useCounts()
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
        {tab === 'avaliacoes' && <AlbumReviewsTab />}
      </div>
    </>
  )
}

function useCounts(): Record<MusicTab, number> {
  return {
    musicas: useTracks().length,
    albuns: useAlbums().length,
    playlists: useMusicLinks().length,
    avaliacoes: useAlbumReviews().filter((r) => r.written).length,
  }
}

/** As avaliações dos álbuns: a nota fica no álbum e as respostas numa preferência `avaliacao:album:<id>`. */
function useAlbumReviews() {
  const albums = useAlbums()
  const prefs = useCollection('preferences').data ?? EMPTY
  return albums.map((a) => {
    const data = (prefs.find((p) => p.key === `avaliacao:album:${a.id}` && !p.deletedAt)?.data ?? {}) as Partial<AlbumReview>
    const phrase = typeof data.phrase === 'string' ? data.phrase.trim() : ''
    const answered = ['phrase', 'favorite', 'felt', 'moment'].some((k) => typeof data[k as keyof AlbumReview] === 'string' && (data[k as keyof AlbumReview] as string).trim())
    return { album: a, phrase, feelings: Array.isArray(data.feelings) ? data.feelings : [], written: answered || !!a.rating }
  })
}

/* ---------- Avaliações dos álbuns ---------- */

function AlbumReviewsTab() {
  const all = useAlbumReviews()
  const open = useOpenItem()
  const done = all.filter((r) => r.written)
  const todo = all.filter((r) => !r.written)
  const card = (r: (typeof all)[number]) => (
    <li key={r.album.id}>
      <button type="button" className="album-review" onClick={() => open('album', r.album.id)}>
        <span className="album-cover">
          <Poster src={r.album.cover} title={r.album.title} />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <b className="album-title">{r.album.title}</b>
          <span className="album-sub">{[r.album.artist, r.album.rating ? `★ ${r.album.rating.toLocaleString('pt-BR')}` : null].filter(Boolean).join(' · ') || 'sem artista'}</span>
          {r.phrase ? <span className="album-review-phrase">“{r.phrase}”</span> : !r.written && <span className="album-sub">Toque para escrever</span>}
        </span>
      </button>
      <PeekPencil tipo="album" id={r.album.id} title={r.album.title} className="pencil-over" />
    </li>
  )
  if (!all.length)
    return (
      <div className="card">
        <EmptyState title="Nenhum álbum ainda">
          <p className="m-0">Ponha um álbum na aba Álbuns; a avaliação dele aparece aqui.</p>
        </EmptyState>
      </div>
    )
  return (
    <div className="flex flex-col gap-5">
      <section className="card flex flex-col gap-3" aria-label="Avaliações escritas">
        <span className="lab">Escritas · {done.length}</span>
        {done.length ? <ul className="album-review-grid">{done.map(card)}</ul> : <p className="m-0 text-sm text-muted">Abra um álbum e vá em Avaliação: nota, frase, faixa favorita e o que ele lembra.</p>}
      </section>
      {todo.length > 0 && (
        <section className="card flex flex-col gap-3" aria-label="Falta escrever">
          <span className="lab">Falta escrever · {todo.length}</span>
          <ul className="album-review-grid">{todo.map(card)}</ul>
        </section>
      )}
    </div>
  )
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
  const bar = (what: string) => (
    <div className="filter-bar">
      <GenreFilter genres={genres} kind="musica" value={genre} onChange={setGenre} />
      {artists.length > 0 && <FilterSelect label="Artista/banda" value={artist} onChange={setArtist} options={artists.map((a) => ({ value: a, label: a }))} />}
      {moods.length > 0 && <FilterSelect label="Clima" value={mood} onChange={setMood} options={moods.map((m) => ({ value: m, label: m }))} />}
      <FavFilter on={fav} onChange={setFav} label="Só as favoritas" />
      <SearchBox className="ml-auto" label={`Buscar ${what}`} value={q} onChange={setQ} />
    </div>
  )
  return { shown, bar }
}

function TracksTab({ openId, onClear }: { openId?: string; onClear: () => void }) {
  const q = useCollection('music_tracks')
  const tracks = useTracks()
  const { shown, bar } = useFilters(tracks)
  const open = useOpenItem()
  const [creating, setCreating] = useState(false)
  const linked = openId ? (tracks.find((t) => t.id === openId) ?? null) : null
  const current = linked
  const iv = useItemViews('musica-musicas', 'Lista', 'as músicas com capa e botão de tocar', undefined, undefined, true)
  const albumsAll = useAlbums()
  const insertTrack = useInsert('music_tracks')
  const trackItem = (t: MusicTrack): GItem => {
    const al = albumsAll.find((a) => a.id === t.albumId)
    return { key: t.id, title: t.title, color: 'var(--v-brand)', image: al?.cover ?? null, status: t.rating ? { label: '★'.repeat(Math.round(t.rating)) } : null, facts: [...(t.artist ? [{ label: 'Artista', value: t.artist }] : []), ...(al ? [{ label: 'Álbum', value: al.title }] : []), ...(t.moods.length ? [{ label: 'Clima', value: t.moods.join(', ') }] : [])], note: t.notes ?? null, group: t.artist ? { key: t.artist, label: t.artist, color: 'var(--v-brand)' } : null, onOpen: () => open('musica', t.id) }
  }
  return (
    <div className="grid gap-5">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="page-toolbar">
          {iv.tabs}
          <div className="ml-auto">{iv.menu}</div>
          <DrawButton kind="musica" />
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus /> Música
          </Button>
        </div>
        {tracks.length > 0 && bar('músicas')}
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
            <TrackList tracks={iv.order.apply(shown, (t) => t.id)} onOpen={(t) => open('musica', t.id)} />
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
  const { shown, bar } = useFilters(albums)
  const open = useOpenItem()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  const linked = openId ? (albums.find((a) => a.id === openId) ?? null) : null
  const current = linked
  const iv = useItemViews('musica-albuns', 'Capas de disco', 'os álbuns como uma estante de discos')
  return (
    <div className="flex flex-col gap-3">
      <div className="page-toolbar">
        {iv.tabs}
        <div className="ml-auto">{iv.menu}</div>
        <DrawButton kind="album" />
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus /> Álbum
        </Button>
      </div>
      {albums.length > 0 && bar('álbuns')}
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
          shown.map((a): GItem => ({ key: a.id, title: a.title, color: 'var(--v-brand)', image: a.cover ?? null, status: a.rating ? { label: '★'.repeat(Math.round(a.rating)) } : null, facts: [...(a.artist ? [{ label: 'Artista', value: a.artist }] : []), ...(a.year ? [{ label: 'Ano', value: String(a.year) }] : [])], note: a.notes ?? null, group: a.artist ? { key: a.artist, label: a.artist, color: 'var(--v-brand)' } : null, onOpen: () => open('album', a.id) })),
        )
      ) : (
        <MyOrderScope order={iv.order}>
          <OwnGrid className="album-grid" label="Álbuns" items={iv.order.apply(shown, (a) => a.id)} name={(a) => a.title}>
            {(a) => {
            const n = tracks.filter((t) => t.albumId === a.id).length
            return (
              <>
                <button type="button" className="album-card" onClick={() => open('album', a.id)}>
                  <span className="album-cover">
                    <Poster src={a.cover} title={a.title} />
                  </span>
                  <span className="album-title">
                    {a.favorite && <span aria-label="favorito">★ </span>}
                    {a.title}
                  </span>
                  <span className="album-sub">{[a.artist, a.year, n ? `${n} ${n === 1 ? 'música' : 'músicas'}` : null].filter(Boolean).join(' · ')}</span>
                </button>
                <PeekPencil tipo="album" id={a.id} title={a.title} className="pencil-over" />
                <button type="button" className="album-review" onClick={() => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'album', id: a.id }, search: { aba: 'avaliacao' } } as never)} aria-label={`${a.rating ? 'Ver a avaliação' : 'Avaliar'}: ${a.title}`}>
                  {a.rating ? <Stars value={a.rating} className="stars-sm" /> : 'Avaliar'}
                </button>
              </>
            )
            }}
          </OwnGrid>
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
  const { playing, play } = useMusic()
  const open = useOpenItem()
  const [creating, setCreating] = useState(false)
  const linked = openId ? (lists.find((l) => l.id === openId) ?? null) : null
  const current = linked
  const iv = useItemViews('musica-playlists', 'Playlists', 'capa, músicas e botão de tocar')
  return (
    <div className="grid gap-5">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="page-toolbar">
          {iv.tabs}
          <div className="ml-auto">{iv.menu}</div>
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus /> Playlist
          </Button>
        </div>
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
        ) : !iv.own ? (
          iv.foreign(lists.map((l): GItem => ({ key: l.id, title: l.name, color: 'var(--v-brand)', image: l.cover ?? null, facts: [{ label: 'Músicas', value: String(l.trackIds.length) }, ...(l.moods.length ? [{ label: 'Clima', value: l.moods.join(', ') }] : [])], note: l.description ?? null, onOpen: () => open('playlist', l.id) })))
        ) : (
          <MyOrderScope order={iv.order}>
          <OwnGrid className="playlist-grid" label="Playlists" items={iv.order.apply(lists, (l) => l.id)} name={(l) => l.name} itemClass="flex items-center gap-1.5" inline>
            {(l) => {
              const ref: PlayRef = `link:${l.id}`
              const canPlay = !!l.url && !!embedUrl(l.url)
              const n = l.trackIds.filter((id) => tracks.some((t) => t.id === id)).length
              return (
                <>
                  <button type="button" className="playlist-card" onClick={() => open('playlist', l.id)}>
                    <Poster src={l.cover} title={l.name} className="poster-sm" />
                    <span className="flex min-w-0 flex-col">
                      <span className="track-title">
                        {l.favorite && '★ '}
                        {l.name}
                      </span>
                      <span className="track-sub">{[n ? `${n} ${n === 1 ? 'música' : 'músicas'}` : null, l.url ? 'com link' : null, ...l.moods.slice(0, 2)].filter(Boolean).join(' · ') || 'vazia'}</span>
                    </span>
                  </button>
                  {canPlay && (
                    <button type="button" className="icon-btn" aria-pressed={playing === ref} aria-label={playing === ref ? `Fechar ${l.name}` : `Tocar ${l.name}`} onClick={() => play(playing === ref ? null : ref)}>
                      {playing === ref ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </button>
                  )}
                  <PeekPencil tipo="playlist" id={l.id} title={l.name} />
                </>
              )
            }}
          </OwnGrid>
          </MyOrderScope>
        )}
      </div>
      <PlaylistDialog playlist={current} open={!!current} onOpenChange={(o) => !o && openId && onClear()} />
      <PlaylistDialog playlist={null} open={creating} onOpenChange={setCreating} />
    </div>
  )
}
