import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Pause, Play, Plus, Search, Star } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { useItemViews } from '../catalog/useItemViews'
import type { GItem } from '../catalog/ItemViews'
import { Button, EmptyState } from '@/design-system/components'
import type { MusicAlbum, MusicTrack } from '@/domain/entities'
import { cn } from '@/lib/cn'
import { familyIds } from '@/domain/genres'
import { PageHeader } from '../common/PageHeader'
import { FilterSelect, genreFilterId, GenreFilter, NO_GENRE, Poster, type GenreFilterValue } from '../watch/parts'
import { embedUrl } from './embed'
import { AlbumDialog, PlaylistDialog, TrackDialog, useGenreNames } from './MusicDialogs'
import { useMusic, type PlayRef } from './store'
import { useAlbums, useMusicLinks, useTracks } from './useMusicData'
import { useOpenItem } from '../item/useOpenItem'
import type { AlbumReview } from '../item/MusicItemPages'
import { matchesItem } from '@/lib/search'
import { PeekPencil } from '../calendar/ItemPencil'

export const MUSIC_TABS = [
  { key: 'musicas', label: 'Músicas' },
  { key: 'albuns', label: 'Álbuns' },
  { key: 'playlists', label: 'Playlists' },
  { key: 'avaliacoes', label: 'Avaliações' },
  { key: 'resumo', label: 'Resumo' },
] as const
export type MusicTab = (typeof MUSIC_TABS)[number]['key']
export type MusicSearch = { aba?: MusicTab; item?: string }
export const validateMusicSearch = (s: Record<string, unknown>): MusicSearch => ({
  aba: MUSIC_TABS.some((t) => t.key === s.aba) ? (s.aba as MusicTab) : undefined,
  item: typeof s.item === 'string' ? s.item : undefined,
})

const EMPTY: never[] = []

/** Ouvir › Música: Músicas (abre aqui), Álbuns, Playlists, Avaliações dos álbuns e Resumo, em abas. */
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
        <div className="view-tabs music-tabs self-start" role="tablist" aria-label="Partes da Música">
          {MUSIC_TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className="view-tab" onClick={() => go(t.key === 'musicas' ? {} : { aba: t.key })}>
              {t.label}
              {t.key !== 'resumo' && <span className="text-muted"> · {counts[t.key]}</span>}
            </button>
          ))}
        </div>
        {tab === 'resumo' && <Summary counts={counts} onTab={(aba) => go({ aba })} />}
        {tab === 'musicas' && <TracksTab openId={search.item} onClear={() => go({ aba: 'musicas' })} />}
        {tab === 'albuns' && <AlbumsTab openId={search.item} onClear={() => go({ aba: 'albuns' })} />}
        {tab === 'playlists' && <PlaylistsTab openId={search.item} onClear={() => go({ aba: 'playlists' })} />}
        {tab === 'avaliacoes' && <AlbumReviewsTab />}
      </div>
    </>
  )
}

function useCounts(): Record<Exclude<MusicTab, 'resumo'>, number> {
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

/* ---------- Resumo ---------- */

function Summary({ counts, onTab }: { counts: Record<Exclude<MusicTab, 'resumo'>, number>; onTab: (t: MusicTab) => void }) {
  const tracks = useTracks()
  const albums = useAlbums()
  const genreNames = useGenreNames()
  const open = useOpenItem()
  const items = [...tracks, ...albums]
  const genreCount = new Map<string, { name: string; n: number }>()
  for (const x of items) for (const g of genreNames(x.genreIds)) genreCount.set(g.id, { name: g.name, n: (genreCount.get(g.id)?.n ?? 0) + 1 })
  const artistCount = new Map<string, number>()
  for (const x of items) if (x.artist?.trim()) artistCount.set(x.artist.trim(), (artistCount.get(x.artist.trim()) ?? 0) + 1)
  const topGenres = [...genreCount.values()].sort((a, b) => b.n - a.n).slice(0, 8)
  const topArtists = [...artistCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)
  const favs = tracks.filter((t) => t.favorite).slice(0, 8)
  return (
    <div className="grid gap-5">
      <div className="flex min-w-0 flex-col gap-5">
        <section className="card flex flex-col gap-3" aria-label="Atalhos">
          <span className="lab">Atalhos</span>
          <div className="music-shortcuts">
            {MUSIC_TABS.filter((t) => t.key !== 'resumo').map((t) => (
              <button key={t.key} type="button" className="music-shortcut" onClick={() => onTab(t.key)}>
                <b>{counts[t.key as Exclude<MusicTab, 'resumo'>]}</b>
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </section>
        <section className="card flex flex-col gap-2" aria-label="Seus gêneros e artistas">
          <span className="lab">Seus gêneros e artistas</span>
          {topGenres.length === 0 && topArtists.length === 0 ? (
            <p className="m-0 text-sm text-muted">Quando você puser músicas e álbuns com gênero e artista, os que mais aparecem ficam aqui.</p>
          ) : (
            <ul className="tag-list" aria-label="Mais ouvidos">
              {topGenres.map((g) => (
                <li key={g.name} className="tag-chip">
                  {g.name} · {g.n}
                </li>
              ))}
              {topArtists.map(([a, n]) => (
                <li key={a} className="tag-chip">
                  {a} · {n}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card flex flex-col gap-2" aria-label="Favoritas">
          <span className="lab">Favoritas</span>
          {favs.length === 0 ? <p className="m-0 text-sm text-muted">Marque ★ nas músicas que você mais ama.</p> : <TrackList tracks={favs} onOpen={(t) => open('musica', t.id)} />}
        </section>
        <p className="m-0 text-xs text-muted">A música que lembra um gênero, a playlist de um livro e o “me lembra” das avaliações apontam para cá.</p>
      </div>
    </div>
  )
}

/* ---------- Músicas ---------- */

function TrackList({ tracks, onOpen }: { tracks: MusicTrack[]; onOpen: (t: MusicTrack) => void }) {
  const albums = useAlbums()
  const genreNames = useGenreNames()
  const update = useUpdate('music_tracks')
  const { playing, play } = useMusic()
  return (
    <ul className="track-list" aria-label="Músicas">
      {tracks.map((t) => {
        const ref: PlayRef = `track:${t.id}`
        const on = playing === ref
        const album = albums.find((a) => a.id === t.albumId)
        const canPlay = !!t.url && !!embedUrl(t.url)
        return (
          <li key={t.id} className={cn('track-row', on && 'is-on')}>
            <span className={cn('track-cover', on && 'is-on')}>
              {album?.cover ? <Poster src={album.cover} title={album.title} className="poster-xs" /> : <span className="track-cover-glyph" aria-hidden>♪</span>}
              {canPlay && (
                <button type="button" className="track-play" aria-pressed={on} aria-label={on ? `Fechar ${t.title}` : `Tocar ${t.title}`} onClick={() => play(on ? null : ref)}>
                  {on ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </button>
              )}
            </span>
            <button type="button" className="track-main" onClick={() => onOpen(t)}>
              <span className="track-title">{t.title}</span>
              <span className="track-sub">{[t.artist, album?.title].filter(Boolean).join(' · ') || 'sem artista'}</span>
            </button>
            <span className="track-tags">
              {genreNames(t.genreIds)
                .slice(0, 2)
                .map((g) => (
                  <span key={g.id} className="tag">
                    {g.name}
                  </span>
                ))}
              {t.moods.slice(0, 2).map((m) => (
                <span key={m} className="tag">
                  {m}
                </span>
              ))}
            </span>
            <button type="button" className="icon-btn icon-btn-sm" aria-pressed={t.favorite} aria-label={t.favorite ? `Tirar ${t.title} das favoritas` : `Favoritar ${t.title}`} onClick={() => update.mutate({ id: t.id, patch: { favorite: !t.favorite } })}>
              <Star className={cn('h-4 w-4', t.favorite && 'fill-current text-brand')} />
            </button>
            <PeekPencil tipo="musica" id={t.id} title={t.title} />
          </li>
        )
      })}
    </ul>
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
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex gap-1.5" role="group" aria-label="Mostrar">
        <button type="button" className="chip" aria-pressed={!fav} onClick={() => setFav(false)}>
          Todas
        </button>
        <button type="button" className="chip" aria-pressed={fav} onClick={() => setFav(true)}>
          Favoritas ★
        </button>
      </div>
      <GenreFilter genres={genres} kind="musica" value={genre} onChange={setGenre} />
      {artists.length > 0 && <FilterSelect label="Artista/banda" value={artist} onChange={setArtist} options={artists.map((a) => ({ value: a, label: a }))} />}
      {moods.length > 0 && <FilterSelect label="Clima" value={mood} onChange={setMood} options={moods.map((m) => ({ value: m, label: m }))} />}
      <label className="inspo-search ml-auto">
        <Search className="h-4 w-4 text-muted" aria-hidden />
        <input type="search" aria-label={`Buscar ${what}`} placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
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
  const iv = useItemViews('musica-musicas', 'Lista', 'as músicas com capa e botão de tocar')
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
          <TrackList tracks={shown} onOpen={(t) => open('musica', t.id)} />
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
  const [creating, setCreating] = useState(false)
  const linked = openId ? (albums.find((a) => a.id === openId) ?? null) : null
  const current = linked
  const iv = useItemViews('musica-albuns', 'Capas de disco', 'os álbuns como uma estante de discos')
  return (
    <div className="flex flex-col gap-3">
      <div className="page-toolbar">
        {iv.tabs}
        <div className="ml-auto">{iv.menu}</div>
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
        <ul className="album-grid" aria-label="Álbuns">
          {shown.map((a) => {
            const n = tracks.filter((t) => t.albumId === a.id).length
            return (
              <li key={a.id}>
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
              </li>
            )
          })}
        </ul>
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
          <ul className="playlist-grid" aria-label="Playlists">
            {lists.map((l) => {
              const ref: PlayRef = `link:${l.id}`
              const canPlay = !!l.url && !!embedUrl(l.url)
              const n = l.trackIds.filter((id) => tracks.some((t) => t.id === id)).length
              return (
                <li key={l.id} className="flex items-center gap-1.5">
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
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <PlaylistDialog playlist={current} open={!!current} onOpenChange={(o) => !o && openId && onClear()} />
      <PlaylistDialog playlist={null} open={creating} onOpenChange={setCreating} />
    </div>
  )
}
