import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Pause, Play, Plus, Search, Star } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import { Button, EmptyState } from '@/design-system/components'
import type { MusicAlbum, MusicLink, MusicTrack } from '@/domain/entities'
import { cn } from '@/lib/cn'
import { familyIds } from '@/domain/genres'
import { PageHeader } from '../common/PageHeader'
import { FilterSelect, genreFilterId, GenreFilter, NO_GENRE, Poster, type GenreFilterValue } from '../watch/parts'
import { AMBIENT_SOUNDS } from './ambient'
import { embedUrl } from './embed'
import type { Frequency } from './frequencies'
import { AlbumDialog, CustomSoundDialog, FrequencyDialog, PlaylistDialog, TrackDialog, useGenreNames } from './MusicDialogs'
import { FrequencyGrid, MixList, NowPlaying, SoundGrid } from './MusicPanel'
import { useMusic, type PlayRef } from './store'
import { useAlbums, useCustomSounds, useFrequencies, useMixes, useMusicLinks, useTracks, type CustomSound } from './useMusicData'

export const MUSIC_TABS = [
  { key: 'resumo', label: 'Resumo' },
  { key: 'musicas', label: 'Músicas' },
  { key: 'albuns', label: 'Álbuns' },
  { key: 'playlists', label: 'Playlists' },
  { key: 'sons', label: 'Sons' },
  { key: 'frequencias', label: 'Frequências' },
] as const
export type MusicTab = (typeof MUSIC_TABS)[number]['key']
export type MusicSearch = { aba?: MusicTab; item?: string }
export const validateMusicSearch = (s: Record<string, unknown>): MusicSearch => ({
  aba: MUSIC_TABS.some((t) => t.key === s.aba) ? (s.aba as MusicTab) : undefined,
  item: typeof s.item === 'string' ? s.item : undefined,
})

const EMPTY: never[] = []

/** Música: Resumo, Músicas, Álbuns, Playlists, Sons e Frequências, em abas dentro da página (só "Música" no menu). */
export function MusicPage() {
  const page = pageByKey('musica')!
  const search = useSearch({ strict: false }) as MusicSearch
  const navigate = useNavigate()
  const tab = search.aba ?? 'resumo'
  const go = (s: MusicSearch) => void navigate({ to: page.path, search: s })
  const counts = useCounts()
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="view-tabs music-tabs self-start" role="tablist" aria-label="Partes da Música">
          {MUSIC_TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className="view-tab" onClick={() => go(t.key === 'resumo' ? {} : { aba: t.key })}>
              {t.label}
              {t.key !== 'resumo' && <span className="text-muted"> · {counts[t.key]}</span>}
            </button>
          ))}
        </div>
        {tab === 'resumo' && <Summary counts={counts} onTab={(aba) => go({ aba })} />}
        {tab === 'musicas' && <TracksTab openId={search.item} onClear={() => go({ aba: 'musicas' })} />}
        {tab === 'albuns' && <AlbumsTab openId={search.item} onClear={() => go({ aba: 'albuns' })} />}
        {tab === 'playlists' && <PlaylistsTab openId={search.item} onClear={() => go({ aba: 'playlists' })} />}
        {tab === 'sons' && <SoundsTab />}
        {tab === 'frequencias' && <FrequenciesTab />}
      </div>
    </>
  )
}

function useCounts(): Record<Exclude<MusicTab, 'resumo'>, number> {
  const own = useCustomSounds().value.sounds
  return {
    musicas: useTracks().length,
    albuns: useAlbums().length,
    playlists: useMusicLinks().length,
    sons: AMBIENT_SOUNDS.length + own.length,
    frequencias: useFrequencies().length,
  }
}

/** Coluna "Tocando agora" que acompanha as abas de tocar. */
function PlayingAside() {
  return (
    <aside className="card music-aside flex flex-col gap-3 self-start desktop:sticky desktop:top-4" aria-label="Tocando agora (página)">
      <NowPlaying />
    </aside>
  )
}

/* ---------- Resumo ---------- */

function Summary({ counts, onTab }: { counts: Record<Exclude<MusicTab, 'resumo'>, number>; onTab: (t: MusicTab) => void }) {
  const tracks = useTracks()
  const albums = useAlbums()
  const genreNames = useGenreNames()
  const { ready, own } = useMixes()
  const [openTrack, setOpenTrack] = useState<MusicTrack | null>(null)
  const items = [...tracks, ...albums]
  const genreCount = new Map<string, { name: string; n: number }>()
  for (const x of items) for (const g of genreNames(x.genreIds)) genreCount.set(g.id, { name: g.name, n: (genreCount.get(g.id)?.n ?? 0) + 1 })
  const artistCount = new Map<string, number>()
  for (const x of items) if (x.artist?.trim()) artistCount.set(x.artist.trim(), (artistCount.get(x.artist.trim()) ?? 0) + 1)
  const topGenres = [...genreCount.values()].sort((a, b) => b.n - a.n).slice(0, 8)
  const topArtists = [...artistCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)
  const favs = tracks.filter((t) => t.favorite).slice(0, 8)
  return (
    <div className="grid gap-5 desktop:grid-cols-[1fr_22rem]">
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
        <section className="card flex flex-col gap-2" aria-label="Ambientes">
          <span className="lab">Ambientes</span>
          <p className="m-0 text-xs text-muted">Misturas de gravações reais (não são gravações daquele lugar) que tocam juntas com um toque. {own.length === 0 && 'Salve as suas no “Tocando agora”.'}</p>
          <MixList />
          <span className="sr-only">{ready.length} ambientes prontos</span>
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
          {favs.length === 0 ? <p className="m-0 text-sm text-muted">Marque ★ nas músicas que você mais ama.</p> : <TrackList tracks={favs} onOpen={setOpenTrack} />}
        </section>
        <p className="m-0 text-xs text-muted">A música que lembra um gênero, a playlist de um livro e o “me lembra” das avaliações apontam para cá.</p>
      </div>
      <PlayingAside />
      <TrackDialog track={openTrack} open={!!openTrack} onOpenChange={(o) => !o && setOpenTrack(null)} />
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
            {canPlay ? (
              <button type="button" className="icon-btn icon-btn-sm track-play" aria-pressed={on} aria-label={on ? `Fechar ${t.title}` : `Tocar ${t.title}`} onClick={() => play(on ? null : ref)}>
                {on ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
            ) : (
              <span className="icon-btn icon-btn-sm track-play opacity-40" aria-hidden>
                ♪
              </span>
            )}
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
  const words = q.trim().toLowerCase()
  const shown = xs.filter(
    (x) =>
      (!fav || x.favorite) &&
      (!fam || x.genreIds.some((id) => fam.has(id))) &&
      (!artist || x.artist?.trim() === artist) &&
      (!mood || x.moods.includes(mood)) &&
      (!words || [x.title, x.artist ?? '', x.notes ?? '', ...x.moods].join(' ').toLowerCase().includes(words)),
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
  const [editing, setEditing] = useState<MusicTrack | null>(null)
  const [creating, setCreating] = useState(false)
  const linked = openId ? (tracks.find((t) => t.id === openId) ?? null) : null
  const current = editing ?? linked
  return (
    <div className="grid gap-5 desktop:grid-cols-[1fr_22rem]">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="page-toolbar">
          <p className="m-0 text-sm text-muted">Nome, artista ou banda, álbum, gênero, clima e o link do Spotify ou YouTube.</p>
          <Button size="sm" className="ml-auto" onClick={() => setCreating(true)}>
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
        ) : (
          <TrackList tracks={shown} onOpen={setEditing} />
        )}
      </div>
      <PlayingAside />
      <TrackDialog track={current} open={!!current} onOpenChange={(o) => !o && (setEditing(null), openId && onClear())} />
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
  const [editing, setEditing] = useState<MusicAlbum | null>(null)
  const [creating, setCreating] = useState(false)
  const linked = openId ? (albums.find((a) => a.id === openId) ?? null) : null
  const current = editing ?? linked
  return (
    <div className="flex flex-col gap-3">
      <div className="page-toolbar">
        <p className="m-0 text-sm text-muted">Capas, como uma estante de discos.</p>
        <Button size="sm" className="ml-auto" onClick={() => setCreating(true)}>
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
      ) : (
        <ul className="album-grid" aria-label="Álbuns">
          {shown.map((a) => {
            const n = tracks.filter((t) => t.albumId === a.id).length
            return (
              <li key={a.id}>
                <button type="button" className="album-card" onClick={() => setEditing(a)}>
                  <span className="album-cover">
                    <Poster src={a.cover} title={a.title} />
                  </span>
                  <span className="album-title">
                    {a.favorite && <span aria-label="favorito">★ </span>}
                    {a.title}
                  </span>
                  <span className="album-sub">{[a.artist, a.year, n ? `${n} ${n === 1 ? 'música' : 'músicas'}` : null].filter(Boolean).join(' · ')}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <AlbumDialog album={current} open={!!current} onOpenChange={(o) => !o && (setEditing(null), openId && onClear())} />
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
  const [editing, setEditing] = useState<MusicLink | null>(null)
  const [creating, setCreating] = useState(false)
  const linked = openId ? (lists.find((l) => l.id === openId) ?? null) : null
  const current = editing ?? linked
  return (
    <div className="grid gap-5 desktop:grid-cols-[1fr_22rem]">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="page-toolbar">
          <p className="m-0 text-sm text-muted">Capa, descrição, o link da playlist no Spotify ou YouTube e as suas músicas, na ordem que você quiser.</p>
          <Button size="sm" className="ml-auto" onClick={() => setCreating(true)}>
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
        ) : (
          <ul className="playlist-grid" aria-label="Playlists">
            {lists.map((l) => {
              const ref: PlayRef = `link:${l.id}`
              const canPlay = !!l.url && !!embedUrl(l.url)
              const n = l.trackIds.filter((id) => tracks.some((t) => t.id === id)).length
              return (
                <li key={l.id} className="flex items-center gap-1.5">
                  <button type="button" className="playlist-card" onClick={() => setEditing(l)}>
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
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <PlayingAside />
      <PlaylistDialog playlist={current} open={!!current} onOpenChange={(o) => !o && (setEditing(null), openId && onClear())} />
      <PlaylistDialog playlist={null} open={creating} onOpenChange={setCreating} />
    </div>
  )
}

/* ---------- Sons ---------- */

function SoundsTab() {
  const own = useCustomSounds().value.sounds
  const [editing, setEditing] = useState<CustomSound | null>(null)
  const [creating, setCreating] = useState(false)
  return (
    <div className="grid gap-5 desktop:grid-cols-[1fr_22rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <section className="card flex flex-col gap-2" aria-label="Ambientes prontos">
          <span className="lab">Ambientes</span>
          <p className="m-0 text-xs text-muted">Cada ambiente é uma mistura de gravações reais (floresta, fogo, tambores, coruja…) e às vezes uma frequência. Depois de tocar, dá para mexer no volume de cada som e salvar do seu jeito.</p>
          <MixList removable />
        </section>
        <section className="card flex flex-col gap-3" aria-label="Sons">
          <div className="flex flex-wrap items-center gap-2">
            <span className="lab">Sons</span>
            <span className="text-xs text-muted">Toque para ligar; dá para misturar vários. Cada um tem 3 intensidades.</span>
            <Button size="sm" variant="secondary" className="ml-auto" onClick={() => setCreating(true)}>
              <Plus /> Som seu
            </Button>
          </div>
          <SoundGrid grouped />
          {own.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-muted">Editar os seus:</span>
              {own.map((s) => (
                <button key={s.id} type="button" className="chip chip-sm" onClick={() => setEditing(s)}>
                  {s.glyph} {s.name}
                </button>
              ))}
            </div>
          )}
          <p className="m-0 text-xs text-muted">Gravações reais do Freesound, livres para uso (créditos em /sons/CREDITOS.txt). Os ruídos são gerados pelo app.</p>
        </section>
      </div>
      <PlayingAside />
      <CustomSoundDialog sound={editing} open={!!editing} onOpenChange={(o) => !o && setEditing(null)} />
      <CustomSoundDialog sound={null} open={creating} onOpenChange={setCreating} />
    </div>
  )
}

/* ---------- Frequências ---------- */

function FrequenciesTab() {
  const [editing, setEditing] = useState<Frequency | null>(null)
  const [creating, setCreating] = useState(false)
  return (
    <div className="grid gap-5 desktop:grid-cols-[1fr_22rem]">
      <section className="card flex min-w-0 flex-col gap-3" aria-label="Frequências (página)">
        <div className="flex flex-wrap items-center gap-2">
          <span className="lab">Frequências</span>
          <Button size="sm" variant="secondary" className="ml-auto" onClick={() => setCreating(true)}>
            <Plus /> Frequência sua
          </Button>
        </div>
        <p className="m-0 text-xs text-muted">
          Os tons são gerados pelo próprio app (não precisa de internet). As ondas binaurais (marcadas “fone”) só funcionam com fone. O “para quê” de cada uma vem da tradição de uso, não é comprovado: você pode trocar o texto e criar as suas. Comece com o volume baixo.
        </p>
        <FrequencyGrid onEdit={setEditing} />
      </section>
      <PlayingAside />
      <FrequencyDialog freq={editing} open={!!editing} onOpenChange={(o) => !o && setEditing(null)} />
      <FrequencyDialog freq={null} open={creating} onOpenChange={setCreating} />
    </div>
  )
}
