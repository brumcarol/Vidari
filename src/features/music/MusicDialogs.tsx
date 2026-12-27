import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, GripVertical, Play, Plus, Search, X } from 'lucide-react'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto, MediaError, uploadAudio } from '@/data/media'
import { Button, Dialog, SelectField, TagInput, TextArea, TextField, Toggle, PillGroup } from '@/design-system/components'
import type { MusicAlbum, MusicLink, MusicTrack } from '@/domain/entities'
import { cn } from '@/lib/cn'
import { newId } from '@/lib/id'
import { GenrePicker, PosterField, StarInput } from '../watch/parts'
import { embedUrl } from './embed'
import { FREQ_CATEGORIES, FREQUENCIES, validFrequency, type FreqCategory, type Frequency } from './frequencies'
import { useMusic } from './store'
import { useAlbums, useCustomSounds, useFreqPrefs, useTracks, type CustomSound } from './useMusicData'
import { matchesItem } from '@/lib/search'
import { fmtDuration, parseDuration } from '@/domain/tracklist'
import { AndOpenButton, FlowAnother, useCreateFlow } from '../common/createFlow'

export const MOOD_SUGGESTIONS = ['calma', 'estudo', 'foco', 'dormir', 'chuva', 'ritual', 'meditação', 'feliz', 'nostalgia', 'romântica', 'treino', 'limpeza da casa', 'viagem', 'festa', 'triste', 'noite']

/** Link opcional: vazio ou começando com https:// */
function checkUrl(u: string): string | null {
  if (!u) return null
  try {
    if (!/^https?:$/.test(new URL(u).protocol)) throw new Error()
    return null
  } catch {
    return 'Cole o link inteiro, começando com https://'
  }
}

function Err({ msg }: { msg: string | null }) {
  if (!msg) return null
  return (
    <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
      {msg}
    </p>
  )
}

/** Opções do campo "o que você já tem" (artistas, para sugerir). */
const artistsOf = (xs: { artist?: string | null }[]) => [...new Set(xs.map((x) => x.artist?.trim()).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'pt-BR'))

/* ---------- Música ---------- */

export function TrackDialog({ track, open, onOpenChange, albumId }: { track: MusicTrack | null; open: boolean; onOpenChange: (o: boolean) => void; albumId?: string }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={track ? track.title : 'Nova música'} eyebrow="Música">
      {open && <TrackForm key={track?.id ?? 'nova'} track={track} albumId={albumId} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function TrackForm({ track, albumId, onDone }: { track: MusicTrack | null; albumId?: string; onDone: () => void }) {
  const flow = useCreateFlow('musica')
  const tracks = useTracks()
  const albums = useAlbums()
  const insert = useInsert('music_tracks')
  const update = useUpdate('music_tracks')
  const remove = useRemove('music_tracks')
  const { playing, play } = useMusic()
  const [title, setTitle] = useState(track?.title ?? '')
  const [artist, setArtist] = useState(track?.artist ?? '')
  const [album, setAlbum] = useState(track?.albumId ?? albumId ?? '')
  const [url, setUrl] = useState(track?.url ?? '')
  const [genreIds, setGenreIds] = useState<string[]>(track?.genreIds ?? [])
  const [moods, setMoods] = useState<string[]>(track?.moods ?? [])
  const [notes, setNotes] = useState(track?.notes ?? '')
  const [duration, setDuration] = useState(fmtDuration(track?.durationSec))
  const [lyrics, setLyrics] = useState(track?.lyrics ?? '')
  const [rating, setRating] = useState<number | null>(track?.rating ?? null)
  const [favorite, setFavorite] = useState(track?.favorite ?? false)
  const [error, setError] = useState<string | null>(null)
  const ref = track ? (`track:${track.id}` as const) : null
  const canPlay = !!track?.url && !!embedUrl(track.url)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Dê o nome da música.')
    const u = url.trim()
    const bad = checkUrl(u)
    if (bad) return setError(bad)
    const durationSec = duration.trim() ? parseDuration(duration) : null
    if (duration.trim() && !durationSec) return setError('Escreva a duração assim: 3:58 (minutos:segundos).')
    const data = { title: t, artist: artist.trim() || null, albumId: album || null, url: u || null, durationSec, lyrics: lyrics.trim() || null, genreIds, moods, notes: notes.trim() || null, rating, favorite }
    if (track) update.mutate({ id: track.id, patch: data })
    else return flow.after(insert.mutate({ ...data, position: Date.now() }), onDone, 'Música criada')
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {canPlay && ref && (
        <Button variant="secondary" className="self-start" onClick={() => play(playing === ref ? null : ref)}>
          <Play /> {playing === ref ? 'Fechar o player' : 'Tocar'}
        </Button>
      )}
      <TextField label="Nome da música" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required autoFocus={!track} />
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <TextField label="Artista ou banda" value={artist} onChange={(e) => setArtist(e.target.value)} maxLength={200} list="music-artists" />
        <SelectField label="Álbum" value={album} onChange={(e) => setAlbum(e.target.value)} options={[{ value: '', label: 'Sem álbum' }, ...albums.map((a) => ({ value: a.id, label: [a.title, a.artist].filter(Boolean).join(' · ') }))]} />
      </div>
      <TextField label="Duração" className="max-w-[10rem]" value={duration} onChange={(e) => setDuration(e.target.value.replace(/[^\d:]/g, '').slice(0, 8))} placeholder="3:58" hint="Opcional." />
      <datalist id="music-artists">
        {artistsOf([...tracks, ...albums]).map((a) => (
          <option key={a} value={a} />
        ))}
      </datalist>
      <TextField label="Link do Spotify ou YouTube" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={2000} placeholder="https://open.spotify.com/track/…" hint="Toca aqui dentro, no player oficial." />
      <GenrePicker kind="musica" value={genreIds} onChange={setGenreIds} />
      <TagInput label="Clima" values={moods} onChange={setMoods} suggestions={MOOD_SUGGESTIONS} max={30} maxLength={60} placeholder="ex.: calma e Enter" />
      <StarInput value={rating} onChange={setRating} />
      <Toggle checked={favorite} onChange={setFavorite} label="Favorita" />
      <TextArea label="Letra" value={lyrics} onChange={(e) => setLyrics(e.target.value)} maxLength={20000} rows={4} placeholder="Opcional. Cole a letra aqui." />
      <TextArea label="Notinha" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} placeholder="O que ela lembra, quando ouvir…" />
      <Err msg={error} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {track && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              if (playing === ref) play(null)
              remove.mutate(track, 'Música excluída')
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        {!track && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        {!track && <AndOpenButton flow={flow} />}
        <Button type="submit">{track ? 'Salvar' : 'Pôr música'}</Button>
      </div>
    </form>
  )
}

/* ---------- Álbum ---------- */

export function AlbumDialog({ album, open, onOpenChange }: { album: MusicAlbum | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={album ? album.title : 'Novo álbum'} eyebrow="Álbum">
      {open && <AlbumForm key={album?.id ?? 'novo'} album={album} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function AlbumForm({ album, onDone }: { album: MusicAlbum | null; onDone: () => void }) {
  const flow = useCreateFlow('album')
  const tracks = useTracks()
  const albums = useAlbums()
  const insert = useInsert('music_albums')
  const update = useUpdate('music_albums')
  const remove = useRemove('music_albums')
  const { playing, play } = useMusic()
  const uploaded = useRef<string[]>([])
  const [title, setTitle] = useState(album?.title ?? '')
  const [artist, setArtist] = useState(album?.artist ?? '')
  const [year, setYear] = useState(album?.year ? String(album.year) : '')
  const [cover, setCover] = useState<string | null>(album?.cover ?? null)
  const [url, setUrl] = useState(album?.url ?? '')
  const [genreIds, setGenreIds] = useState<string[]>(album?.genreIds ?? [])
  const [moods, setMoods] = useState<string[]>(album?.moods ?? [])
  const [notes, setNotes] = useState(album?.notes ?? '')
  const [rating, setRating] = useState<number | null>(album?.rating ?? null)
  const [favorite, setFavorite] = useState(album?.favorite ?? false)
  const [error, setError] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const updateTrack = useUpdate('music_tracks')
  const [ids, setIds] = useState<string[]>(() => (album ? tracks.filter((t) => t.albumId === album.id).map((t) => t.id) : []))
  const ref = album ? (`album:${album.id}` as const) : null
  const canPlay = !!album?.url && !!embedUrl(album.url)
  const own = ids.map((id) => tracks.find((t) => t.id === id)).filter((t): t is MusicTrack => !!t)
  const linkTracks = (albumId: string) => {
    for (const t of tracks) if (ids.includes(t.id) ? t.albumId !== albumId : t.albumId === albumId) updateTrack.mutate({ id: t.id, patch: { albumId: ids.includes(t.id) ? albumId : null } })
  }

  const cancel = () => {
    for (const r of uploaded.current) void deletePhoto(r)
    onDone()
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Dê o nome do álbum.')
    const y = year.trim() ? Number(year) : null
    if (y != null && (!Number.isInteger(y) || y < 1000 || y > 2200)) return setError('O ano precisa ter 4 números.')
    const u = url.trim()
    const bad = checkUrl(u)
    if (bad) return setError(bad)
    if (album?.cover && album.cover !== cover) void deletePhoto(album.cover)
    const data = { title: t, artist: artist.trim() || null, year: y, cover, url: u || null, genreIds, moods, notes: notes.trim() || null, rating, favorite }
    if (album) {
      update.mutate({ id: album.id, patch: data })
      linkTracks(album.id)
    } else {
      const id = insert.mutate({ ...data, position: Date.now() })
      linkTracks(id)
      return flow.after(id, onDone, 'Álbum criado')
    }
    onDone()
  }
  return (
    <>
      <form onSubmit={submit} className="flex flex-col gap-3">
        {canPlay && ref && (
          <Button variant="secondary" className="self-start" onClick={() => play(playing === ref ? null : ref)}>
            <Play /> {playing === ref ? 'Fechar o player' : 'Tocar o álbum'}
          </Button>
        )}
        <TextField label="Nome do álbum" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required autoFocus={!album} />
        <div className="grid grid-cols-[1fr_6rem] gap-3">
          <TextField label="Artista ou banda" value={artist} onChange={(e) => setArtist(e.target.value)} maxLength={200} list="album-artists" />
          <TextField label="Ano" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" />
        </div>
        <datalist id="album-artists">
          {artistsOf([...tracks, ...albums]).map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
        <PosterField label="Capa" value={cover} onChange={setCover} folder="musica" onUploaded={(r) => uploaded.current.push(r)} />
        <TextField label="Link do Spotify ou YouTube" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={2000} placeholder="https://open.spotify.com/album/…" />
        <GenrePicker kind="musica" value={genreIds} onChange={setGenreIds} />
        <TagInput label="Clima" values={moods} onChange={setMoods} suggestions={MOOD_SUGGESTIONS} max={30} maxLength={60} placeholder="ex.: nostalgia e Enter" />
        <StarInput value={rating} onChange={setRating} />
        <Toggle checked={favorite} onChange={setFavorite} label="Favorito" />
        <TextArea label="Notinha" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} />
        <section className="flex flex-col gap-1.5" aria-label="Músicas do álbum">
          <span className="field-label">Músicas do álbum · {own.length}</span>
          {own.length > 0 && (
            <ol className="m-0 flex flex-col gap-1 pl-5 text-sm">
              {own.map((t) => (
                <li key={t.id}>{t.title}</li>
              ))}
            </ol>
          )}
          {picking ? (
            <TrackPicker chosen={ids} artist={artist.trim()} onToggle={(id) => setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))} onClose={() => setPicking(false)} />
          ) : (
            <button type="button" className="music-add" onClick={() => setPicking(true)}>
              <Plus className="h-4 w-4" aria-hidden /> Escolher ou adicionar músicas
            </button>
          )}
        </section>
        <Err msg={error} />
        <div className="flex flex-wrap items-center justify-end gap-2">
          {album && (
            <Button
              variant="ghost"
              className="mr-auto"
              onClick={() => {
                if (playing === ref) play(null)
                remove.mutate(album, 'Álbum excluído')
                onDone()
              }}
            >
              Excluir
            </Button>
          )}
          {!album && <FlowAnother flow={flow} />}
          <Button variant="secondary" onClick={cancel}>
            Cancelar
          </Button>
          {!album && <AndOpenButton flow={flow} />}
          <Button type="submit">{album ? 'Salvar' : 'Pôr álbum'}</Button>
        </div>
      </form>
    </>
  )
}

/* ---------- Playlist ---------- */

export function PlaylistDialog({ playlist, open, onOpenChange }: { playlist: MusicLink | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={playlist ? playlist.name : 'Nova playlist'} eyebrow="Playlist">
      {open && <PlaylistForm key={playlist?.id ?? 'nova'} playlist={playlist} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

/** Muda a posição de um item da lista (arrastar ou ↑ ↓). */
export function moveItem<T>(xs: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= xs.length || to >= xs.length) return xs
  const out = [...xs]
  const [x] = out.splice(from, 1)
  out.splice(to, 0, x!)
  return out
}

function PlaylistForm({ playlist, onDone }: { playlist: MusicLink | null; onDone: () => void }) {
  const flow = useCreateFlow('playlist')
  const tracks = useTracks()
  const insert = useInsert('music_links')
  const update = useUpdate('music_links')
  const remove = useRemove('music_links')
  const { playing, play } = useMusic()
  const uploaded = useRef<string[]>([])
  const [name, setName] = useState(playlist?.name ?? '')
  const [description, setDescription] = useState(playlist?.description ?? '')
  const [cover, setCover] = useState<string | null>(playlist?.cover ?? null)
  const [url, setUrl] = useState(playlist?.url ?? '')
  const [moods, setMoods] = useState<string[]>(playlist?.moods ?? [])
  const [favorite, setFavorite] = useState(playlist?.favorite ?? false)
  const [ids, setIds] = useState<string[]>(playlist?.trackIds ?? [])
  const [picking, setPicking] = useState(false)
  const [drag, setDrag] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const ref = playlist ? (`link:${playlist.id}` as const) : null
  const canPlay = !!playlist?.url && !!embedUrl(playlist.url)
  const items = ids.map((id) => tracks.find((t) => t.id === id)).filter((t): t is MusicTrack => !!t)

  const cancel = () => {
    for (const r of uploaded.current) void deletePhoto(r)
    onDone()
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Dê um nome à playlist.')
    const u = url.trim()
    const bad = checkUrl(u)
    if (bad) return setError(bad)
    if (playlist?.cover && playlist.cover !== cover) void deletePhoto(playlist.cover)
    const data = { name: n, description: description.trim() || null, cover, url: u || null, moods, favorite, trackIds: items.map((t) => t.id) }
    if (playlist) update.mutate({ id: playlist.id, patch: data })
    else return flow.after(insert.mutate({ ...data, position: Date.now() }), onDone, 'Playlist criada')
    onDone()
  }
  const move = (from: number, to: number) => setIds(moveItem(items.map((t) => t.id), from, to))

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {canPlay && ref && (
        <Button variant="secondary" className="self-start" onClick={() => play(playing === ref ? null : ref)}>
          <Play /> {playing === ref ? 'Fechar o player' : 'Tocar a playlist'}
        </Button>
      )}
      <TextField label="Nome da playlist" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required autoFocus={!playlist} />
      <TextArea label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} placeholder="Para quando…" />
      <TextField label="Link da playlist" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={2000} placeholder="https://open.spotify.com/playlist/…" hint="Opcional. Com o link, a playlist toca aqui dentro." />
      <PosterField label="Capa" value={cover} onChange={setCover} folder="musica" onUploaded={(r) => uploaded.current.push(r)} />
      <TagInput label="Clima" values={moods} onChange={setMoods} suggestions={MOOD_SUGGESTIONS} max={30} maxLength={60} placeholder="ex.: estudo e Enter" />
      <Toggle checked={favorite} onChange={setFavorite} label="Favorita" />

      <section className="flex flex-col gap-1.5" aria-label="Músicas da playlist">
        <span className="field-label">Músicas · {items.length}</span>
        {items.length > 0 && (
          <ol className="pl-order" aria-label="Ordem das músicas">
            {items.map((t, i) => {
              const tref = `track:${t.id}` as const
              return (
                <li
                  key={t.id}
                  className={cn('pl-item', drag === i && 'is-drag', over === i && drag !== i && 'is-over')}
                  draggable
                  onDragStart={(e) => (setDrag(i), e.dataTransfer.setData('text/plain', String(i)))}
                  onDragOver={(e) => (e.preventDefault(), setOver(i))}
                  onDragLeave={() => setOver((o) => (o === i ? null : o))}
                  onDrop={(e) => {
                    e.preventDefault()
                    if (drag != null) move(drag, i)
                    setDrag(null)
                    setOver(null)
                  }}
                  onDragEnd={() => (setDrag(null), setOver(null))}
                >
                  <GripVertical className="pl-grip h-4 w-4" aria-hidden />
                  <span className="pl-num">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {t.title}
                    {t.artist && <span className="text-muted"> · {t.artist}</span>}
                  </span>
                  {t.url && embedUrl(t.url) && (
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tocar ${t.title}`} onClick={() => play(playing === tref ? null : tref)}>
                      <Play className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button type="button" className="icon-btn icon-btn-sm" aria-label={`Subir ${t.title}`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" className="icon-btn icon-btn-sm" aria-label={`Descer ${t.title}`} disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${t.title} da playlist`} onClick={() => setIds(items.filter((x) => x.id !== t.id).map((x) => x.id))}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              )
            })}
          </ol>
        )}
        {picking ? (
          <TrackPicker
            chosen={items.map((t) => t.id)}
            onToggle={(id) => setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))}
            onClose={() => setPicking(false)}
          />
        ) : (
          <button type="button" className="music-add" onClick={() => setPicking(true)}>
            <Plus className="h-4 w-4" /> Escolher ou adicionar músicas
          </button>
        )}
        {items.length > 1 && <p className="m-0 text-xs text-muted">Arraste pelo ⋮⋮ (ou use ↑ ↓) para mudar a ordem.</p>}
      </section>

      <Err msg={error} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {playlist && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              if (playing === ref) play(null)
              remove.mutate(playlist, 'Playlist excluída')
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        {!playlist && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={cancel}>
          Cancelar
        </Button>
        {!playlist && <AndOpenButton flow={flow} />}
        <Button type="submit">{playlist ? 'Salvar' : 'Criar playlist'}</Button>
      </div>
    </form>
  )
}

/** Escolher entre as músicas que ela tem ou escrever uma nova (28/12): a nova entra também em Músicas. */
export function TrackPicker({ chosen, onToggle, onClose, albumId, artist }: { chosen: string[]; onToggle: (id: string) => void; onClose: () => void; /** a nova já nasce neste álbum */ albumId?: string; artist?: string | null }) {
  const tracks = useTracks()
  const insert = useInsert('music_tracks')
  const [q, setQ] = useState('')
  const shown = tracks.filter((t) => matchesItem(t, q))
  const name = q.trim()
  const exists = tracks.some((t) => t.title.trim().toLowerCase() === name.toLowerCase())
  const create = () => {
    if (!name) return
    const id = insert.mutate({ title: name.slice(0, 200), artist: artist || null, albumId: albumId ?? null, url: null, durationSec: null, lyrics: null, genreIds: [], moods: [], notes: null, rating: null, favorite: false, position: Date.now() })
    if (!albumId) onToggle(id)
    setQ('')
  }
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-[color:var(--v-line)] p-2">
      <label className="inspo-search">
        <Search className="h-4 w-4 text-muted" aria-hidden />
        <input
          type="search"
          aria-label="Buscar música"
          placeholder="Buscar nas suas ou escrever uma nova"
          value={q}
          maxLength={200}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            if (!shown.length && !exists) create()
          }}
        />
      </label>
      {name && !exists && (
        <button type="button" className="music-add" onClick={create}>
          <Plus className="h-4 w-4" aria-hidden /> Adicionar “{name}” <small className="text-muted">entra em Músicas também</small>
        </button>
      )}
      {tracks.length === 0 ? (
        !name && <p className="m-0 text-sm text-muted">Você ainda não pôs músicas. Escreva o nome de uma para adicionar.</p>
      ) : (
        <ul className="pick-list" aria-label="Suas músicas">
          {shown.map((t) => (
            <li key={t.id}>
              <label>
                <input type="checkbox" checked={chosen.includes(t.id)} onChange={() => onToggle(t.id)} />
                <span className="min-w-0 flex-1 truncate">
                  {t.title}
                  {t.artist && <span className="text-muted"> · {t.artist}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <Button size="sm" variant="secondary" className="self-end" onClick={onClose}>
        Pronto
      </Button>
    </div>
  )
}

/* ---------- Frequência ---------- */

export function FrequencyDialog({ freq, group, open, onOpenChange }: { freq: Frequency | null; /** o grupo já escolhido ao criar */ group?: FreqCategory; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={freq ? freq.name : 'Nova frequência'} eyebrow="Frequências">
      {open && <FrequencyForm key={freq?.id ?? 'nova'} freq={freq} group={group} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function FrequencyForm({ freq, group, onDone }: { freq: Frequency | null; group?: FreqCategory; onDone: () => void }) {
  const flow = useCreateFlow()
  const { value, save } = useFreqPrefs()
  const { tones, toggleTone } = useMusic()
  const builtIn = !!freq && !freq.own
  const original = builtIn ? FREQUENCIES.find((f) => f.id === freq.id) : null
  const [name, setName] = useState(freq?.name ?? '')
  const [hz, setHz] = useState(freq ? String(freq.hz).replace('.', ',') : '')
  const [binaural, setBinaural] = useState(!!freq?.beat)
  const [beat, setBeat] = useState(freq?.beat ? String(freq.beat).replace('.', ',') : '')
  const [category, setCategory] = useState<FreqCategory>(freq?.category ?? group ?? 'calma')
  const [purpose, setPurpose] = useState(freq?.purpose ?? '')
  const [error, setError] = useState<string | null>(null)
  const num = (s: string) => Number(s.replace(',', '.'))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const p = purpose.trim().slice(0, 400)
    if (builtIn) {
      const purposes = { ...value.purposes }
      if (!p || p === original?.purpose) delete purposes[freq.id]
      else purposes[freq.id] = p
      save({ purposes })
      return onDone()
    }
    const n = name.trim()
    if (!n) return setError('Dê um nome (ex.: Para a cólica).')
    const h = num(hz)
    const b = binaural ? num(beat) : null
    const bad = validFrequency(h, b)
    if (bad) return setError(bad)
    const f: Frequency = { id: freq?.id ?? `minha-${newId()}`, name: n.slice(0, 60), hz: h, beat: b, category, purpose: p }
    save({ own: freq ? value.own.map((x) => (x.id === freq.id ? f : x)) : [...value.own, f] })
    if (!freq) return flow.after(f.id, onDone, 'Frequência criada')
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {builtIn ? (
        <p className="m-0 text-sm text-muted">
          {freq.name}
          {freq.beat ? ` · binaural (${String(freq.hz).replace('.', ',')} Hz + ${String(freq.beat).replace('.', ',')} Hz, use fone)` : ''}. Você pode trocar o texto do “para quê”.
        </p>
      ) : (
        <>
          <p className="m-0 text-sm text-muted">Não precisa de arquivo nem de link: escreva o número em Hz e o próprio app cria o som. Para usar um áudio seu, vá em Sons › + Meu som.</p>
          <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoFocus={!freq} placeholder="ex.: Para a cólica" />
          <TextField label="Frequência (Hz)" value={hz} onChange={(e) => setHz(e.target.value.replace(/[^\d,.]/g, '').slice(0, 7))} inputMode="decimal" required placeholder="ex.: 174" hint="De 20 a 2000 Hz." />
          <Toggle checked={binaural} onChange={setBinaural} label="Onda binaural (precisa de fone)" />
          {binaural && <TextField label="Diferença entre os ouvidos (Hz)" value={beat} onChange={(e) => setBeat(e.target.value.replace(/[^\d,.]/g, '').slice(0, 5))} inputMode="decimal" placeholder="ex.: 6" hint="Delta 1–4 · Theta 4–8 · Alfa 8–13 · Beta 13–30 · Gama 30–40." />}
          <SelectField label="Para quê (grupo)" value={category} onChange={(e) => setCategory(e.target.value as FreqCategory)} options={FREQ_CATEGORIES.map((c) => ({ value: c.key, label: c.label }))} />
        </>
      )}
      <TextArea label="Para quê" value={purpose} onChange={(e) => setPurpose(e.target.value)} maxLength={400} placeholder="Quando você usa, o que sente…" />
      <Err msg={error} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {freq?.own && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              if (tones.includes(freq.id)) toggleTone(freq.id)
              save({ own: value.own.filter((x) => x.id !== freq.id) })
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        {builtIn && value.purposes[freq.id] && (
          <Button variant="ghost" className="mr-auto" onClick={() => setPurpose(original?.purpose ?? '')}>
            Voltar ao texto original
          </Button>
        )}
        {!freq && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        {!freq && <AndOpenButton flow={flow} />}
        <Button type="submit">{freq ? 'Salvar' : 'Criar frequência'}</Button>
      </div>
    </form>
  )
}

/* ---------- Som seu ---------- */

const GLYPHS = ['♪', '☾', '✿', '✧', '❦', '☂', '♨', '✶', '◎', '⛤', '♡', '∿']

export function CustomSoundDialog({ sound, open, onOpenChange }: { sound: CustomSound | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={sound ? sound.name : 'Som seu'} eyebrow="Sons">
      {open && <CustomSoundForm key={sound?.id ?? 'novo'} sound={sound} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function CustomSoundForm({ sound, onDone }: { sound: CustomSound | null; onDone: () => void }) {
  const flow = useCreateFlow()
  const { value, save } = useCustomSounds()
  const { sounds, toggleSound } = useMusic()
  const [name, setName] = useState(sound?.name ?? '')
  const [glyph, setGlyph] = useState(sound?.glyph ?? '♪')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const key = sound ? `u:${sound.id}` : null

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Dê um nome ao som.')
    if (!sound && !file) return setError('Escolha o arquivo de áudio.')
    setBusy(true)
    try {
      if (sound) save({ sounds: value.sounds.map((s) => (s.id === sound.id ? { ...s, name: n.slice(0, 40), glyph } : s)) })
      else {
        const ref = await uploadAudio(file!, 'sons')
        save({ sounds: [...value.sounds, { id: newId(), name: n.slice(0, 40), glyph, ref }] })
        return flow.after(ref, onDone, 'Som guardado')
      }
      onDone()
    } catch (err) {
      setError(err instanceof MediaError ? err.message : 'Não deu para guardar o som. Tente de novo.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
      <TextField label="Nome do som" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required autoFocus={!sound} placeholder="ex.: Chuva da minha janela" />
      <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
        <legend className="field-label mb-1">Símbolo</legend>
        <PillGroup active={glyph} className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Símbolo">
          {GLYPHS.map((g) => (
            <button key={g} type="button" role="radio" aria-checked={glyph === g} className="chip" onClick={() => setGlyph(g)}>
              {g}
            </button>
          ))}
        </PillGroup>
      </fieldset>
      {!sound && (
        <label className="flex flex-col gap-1 text-sm">
          <span className="field-label">Arquivo de áudio (MP3, M4A, OGG ou WAV, até 5 MB)</span>
          <input type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <span className="text-xs text-muted">1 a 2 minutos bastam: ele toca em repetição. Fica guardado na sua pasta privada.</span>
        </label>
      )}
      <Err msg={error} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {sound && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              if (key && sounds.includes(key)) toggleSound(key)
              save({ sounds: value.sounds.filter((s) => s.id !== sound.id) })
              void deletePhoto(sound.ref)
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        {!sound && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? 'Enviando…' : sound ? 'Salvar' : 'Guardar som'}
        </Button>
      </div>
    </form>
  )
}

/** Gêneros para mostrar (nomes) de uma música ou álbum. */
export function useGenreNames() {
  const genres = useCollection('genres').data ?? []
  return (ids: string[]) => ids.map((id) => genres.find((g) => g.id === id)).filter((g): g is NonNullable<typeof g> => !!g)
}
