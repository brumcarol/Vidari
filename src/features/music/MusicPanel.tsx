import { useState } from 'react'
import { ExternalLink, Music, Pause, Play, Plus, Trash2, X } from 'lucide-react'
import { useCollection, useInsert, useRemove } from '@/data/hooks'
import { Button, Segmented, TextField } from '@/design-system/components'
import type { MusicLink } from '@/domain/entities'
import { cn } from '@/lib/cn'
import { AMBIENT_SOUNDS, type Level } from './ambient'
import { embedUrl, sourceOf } from './embed'
import { levelOf, useMusic } from './store'

const EMPTY: never[] = []
const SOURCE_LABEL = { spotify: 'Spotify', youtube: 'YouTube', outro: 'Link' } as const

export function useMusicLinks() {
  const q = useCollection('music_links')
  return [...(q.data ?? EMPTY)].filter((l) => !l.deletedAt).sort((a, b) => a.position - b.position)
}

/** Os sons de ambiente (jeito B): os botões ligam e desligam; "Tocando agora" mostra cada som ligado com a intensidade e o X. */
export function AmbientGrid({ compact }: { compact?: boolean }) {
  const { sounds, levels, loading, failed, toggleSound, setLevel, stopSounds, volume, setVolume } = useMusic()
  const on = sounds.map((id) => AMBIENT_SOUNDS.find((s) => s.id === id)!).filter(Boolean)
  return (
    <div className="flex flex-col gap-2.5">
      <div className={cn('amb-grid', compact && 'is-compact')} role="group" aria-label="Sons de ambiente">
        {AMBIENT_SOUNDS.map((s) => (
          <button key={s.id} type="button" className="amb-btn" aria-pressed={sounds.includes(s.id)} aria-busy={loading.includes(s.id)} onClick={() => toggleSound(s.id)}>
            <span className="amb-glyph" aria-hidden>
              {s.glyph}
            </span>
            {s.label}
          </button>
        ))}
      </div>
      {failed && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          Não consegui carregar {AMBIENT_SOUNDS.find((s) => s.id === failed)?.label.toLowerCase()}. Confira a internet e toque de novo.
        </p>
      )}
      <div className="amb-now">
        <h3 className="amb-now-title">Tocando agora</h3>
        {on.length === 0 ? (
          <p className="m-0 text-xs text-muted">Nada tocando. Toque num som acima; dá para misturar vários.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="Tocando agora">
            {on.map((s) => (
              <li key={s.id} className="amb-row">
                <span className="amb-row-name">
                  <span aria-hidden>{s.glyph}</span> {s.label}
                  {loading.includes(s.id) && <span className="text-xs font-normal text-muted"> carregando…</span>}
                </span>
                <span className="amb-seg" role="group" aria-label={`Intensidade de ${s.label}`}>
                  {s.levels.map((n, i) => (
                    <button key={n} type="button" aria-pressed={levelOf(levels, s.id) === i} onClick={() => setLevel(s.id, i as Level)}>
                      {n}
                    </button>
                  ))}
                </span>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Desligar ${s.label}`} onClick={() => toggleSound(s.id)}>
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex items-center gap-2">
        <label className="flex flex-1 items-center gap-2 text-xs text-muted">
          Volume
          <input type="range" className="amb-volume" min={0} max={1} step={0.05} value={volume} onChange={(e) => setVolume(Number(e.target.value))} aria-label="Volume dos sons de ambiente" />
        </label>
        {sounds.length > 0 && (
          <Button size="sm" variant="secondary" onClick={stopSounds}>
            <Pause /> Parar tudo
          </Button>
        )}
      </div>
    </div>
  )
}

/** As playlists dela: tocar, pôr uma nova e tirar. */
export function PlaylistList() {
  const links = useMusicLinks()
  const insert = useInsert('music_links')
  const remove = useRemove('music_links')
  const { playlistId, play } = useMusic()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)

  const add = (e: React.FormEvent) => {
    e.preventDefault()
    const u = url.trim()
    try {
      if (!/^https?:$/.test(new URL(u).protocol)) throw new Error()
    } catch {
      return setError('Cole o link inteiro, começando com https://')
    }
    const id = insert.mutate({ name: name.trim() || SOURCE_LABEL[sourceOf(u)], url: u, position: Date.now() })
    setName('')
    setUrl('')
    setError(null)
    setAdding(false)
    if (embedUrl(u)) play(id)
  }

  return (
    <div className="flex flex-col gap-2">
      {links.length === 0 && !adding && <p className="m-0 text-sm text-muted">Cole o link de uma playlist, álbum ou vídeo do Spotify ou do YouTube para tocar aqui.</p>}
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="Minhas músicas">
        {links.map((l) => (
          <PlaylistRow key={l.id} link={l} active={playlistId === l.id} onPlay={() => play(playlistId === l.id ? null : l.id)} onRemove={() => (playlistId === l.id && play(null), remove.mutate(l, 'Link tirado'))} />
        ))}
      </ul>
      {adding ? (
        <form onSubmit={add} className="flex flex-col gap-2">
          <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="ex.: Foco tranquilo" />
          <TextField label="Link da playlist" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={2000} placeholder="https://open.spotify.com/playlist/…" required />
          {error && (
            <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="secondary" onClick={() => (setAdding(false), setError(null))}>
              Cancelar
            </Button>
            <Button size="sm" type="submit">
              Pôr
            </Button>
          </div>
        </form>
      ) : (
        <button type="button" className="music-add" onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" /> Colar link de playlist
        </button>
      )}
    </div>
  )
}

function PlaylistRow({ link, active, onPlay, onRemove }: { link: MusicLink; active: boolean; onPlay: () => void; onRemove: () => void }) {
  const src = sourceOf(link.url)
  const canEmbed = !!embedUrl(link.url)
  return (
    <li className={cn('music-row', active && 'is-on')}>
      <span className={`music-src is-${src}`} aria-hidden>
        {src === 'spotify' ? 'S' : src === 'youtube' ? '▶' : <Music className="h-3 w-3" />}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm">{link.name}</span>
      <span className="text-xs text-muted">{SOURCE_LABEL[src]}</span>
      {canEmbed ? (
        <button type="button" className="icon-btn icon-btn-sm" aria-pressed={active} aria-label={active ? `Fechar ${link.name}` : `Tocar ${link.name}`} onClick={onPlay}>
          {active ? <X className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
      ) : (
        <a className="icon-btn icon-btn-sm" href={link.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${link.name} no site`}>
          <ExternalLink className="h-4 w-4" />
        </a>
      )}
      <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${link.name}`} onClick={onRemove}>
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  )
}

/** O player da playlist escolhida (Spotify ou YouTube), dentro do app. */
export function MusicPlayer() {
  const links = useMusicLinks()
  const { playlistId } = useMusic()
  const link = links.find((l) => l.id === playlistId)
  const src = link ? embedUrl(link.url) : null
  if (!link || !src) return null
  const isSpotify = sourceOf(link.url) === 'spotify'
  return (
    <div className="music-player">
      <iframe
        key={src}
        title={`Tocando: ${link.name}`}
        src={src}
        className={isSpotify ? 'is-spotify' : 'is-video'}
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
      />
      {isSpotify && <p className="m-0 mt-1 text-[0.6875rem] text-muted">No Spotify, a música inteira toca se você estiver logada nele neste navegador; sem login, toca 30 segundos de cada.</p>}
    </div>
  )
}

/** Abas Ambiente / Minhas músicas. O player fica fora daqui (no botão), para não parar quando fecha. */
export function MusicTabs({ compact }: { compact?: boolean }) {
  const { tab, setTab } = useMusic()
  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label="Tipo de som"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'ambiente', label: 'Ambiente' },
          { value: 'musicas', label: 'Minhas músicas' },
        ]}
      />
      {tab === 'ambiente' ? <AmbientGrid compact={compact} /> : <PlaylistList />}
    </div>
  )
}
