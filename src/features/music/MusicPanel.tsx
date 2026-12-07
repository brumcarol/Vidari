import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ExternalLink, Headphones, Music, Pause, Play, Plus, Star, Timer, Trash2, X } from 'lucide-react'
import { useInsert, useRemove } from '@/data/hooks'
import { Button, Segmented, TextField, PillGroup } from '@/design-system/components'
import type { MusicLink } from '@/domain/entities'
import { cn } from '@/lib/cn'
import { newId } from '@/lib/id'
import { AMBIENT_SOUNDS, colorOfName, CUSTOM_LEVELS, SOUND_GROUP_COLORS, SOUND_GROUPS, type Level, type SoundGroup, type SoundKey } from './ambient'
import { embedUrl, sourceOf } from './embed'
import { FREQ_CATEGORIES, FREQ_COLORS, needsHeadphones, type FreqCategory, type Frequency } from './frequencies'
import type { Mix } from './mixes'
import { levelOf, useMusic, volOf, type PanelTab, type SoundTab } from './store'
import { customKey, useCustomSounds, useFrequencies, useMixes, useMixPrefs, useMusicLinks, usePlaying } from './useMusicData'

const SOURCE_LABEL = { spotify: 'Spotify', youtube: 'YouTube', outro: 'Link' } as const

/** Nome, símbolo e intensidades de qualquer som (os prontos e os dela). */
export interface SoundInfo {
  key: SoundKey
  label: string
  glyph: string
  levels: readonly string[]
  group: SoundGroup | 'meus'
}
export function useSoundInfos(): SoundInfo[] {
  const own = useCustomSounds().value.sounds
  return [
    ...AMBIENT_SOUNDS.map((s) => ({ key: s.id, label: s.label, glyph: s.glyph, levels: s.levels, group: s.group })),
    ...own.map((s) => ({ key: customKey(s), label: s.name, glyph: s.glyph || '♪', levels: CUSTOM_LEVELS, group: 'meus' as const })),
  ]
}

function SoundButton({ s }: { s: SoundInfo }) {
  const { sounds, loading, toggleSound } = useMusic()
  return (
    <button type="button" className="amb-btn" style={{ '--sc': SOUND_GROUP_COLORS[s.group] } as React.CSSProperties} aria-pressed={sounds.includes(s.key)} aria-busy={loading.includes(s.key)} onClick={() => toggleSound(s.key)}>
      <span className="amb-glyph" aria-hidden>
        {s.glyph}
      </span>
      {s.label}
    </button>
  )
}

/** O som em cartão (página Sons): o símbolo grande; tocando, ganha borda e o volume dele. */
function SoundCard({ s }: { s: SoundInfo }) {
  const { sounds, loading, vols, toggleSound, setVol } = useMusic()
  const on = sounds.includes(s.key)
  return (
    <li className={cn('sound-card', on && 'is-on')} style={{ '--sc': SOUND_GROUP_COLORS[s.group] } as React.CSSProperties}>
      <button type="button" className="sound-card-main" aria-pressed={on} aria-busy={loading.includes(s.key)} onClick={() => toggleSound(s.key)}>
        <span className="sound-card-glyph" aria-hidden>
          {s.glyph}
        </span>
        <span className="sound-card-name">{s.label}</span>
        <span className="sound-card-state">{loading.includes(s.key) ? 'carregando…' : on ? 'tocando' : 'tocar'}</span>
      </button>
      {on && <input type="range" className="amb-volume" min={0} max={1} step={0.05} value={volOf(vols, s.key)} onChange={(e) => setVol(s.key, Number(e.target.value))} aria-label={`Volume de ${s.label}`} />}
    </li>
  )
}

/**
 * Os sons de ambiente: tocar liga e desliga; dá para misturar vários.
 * `grouped` (página Sons) mostra por grupo, com chips para ver um grupo só; no painel, chips filtram a grade.
 */
export function SoundGrid({ compact, grouped }: { compact?: boolean; grouped?: boolean }) {
  const infos = useSoundInfos()
  const [group, setGroup] = useState<SoundGroup | 'meus' | 'todos'>('todos')
  const failed = useMusic((s) => s.failed)
  const groups = [...SOUND_GROUPS, ...(infos.some((s) => s.group === 'meus') ? [{ key: 'meus' as const, label: 'Meus sons' }] : [])]
  const failedLabel = infos.find((s) => s.key === failed)?.label.toLowerCase()
  return (
    <div className="flex flex-col gap-2.5">
      {grouped ? (
        <>
          <PillGroup active={group} className="chip-scroll" role="group" aria-label="Grupo de sons">
            {[{ key: 'todos' as const, label: 'Todos' }, ...groups].map((g) => (
              <button key={g.key} type="button" className="chip chip-sm" aria-pressed={group === g.key} onClick={() => setGroup(g.key)}>
                {g.label}
              </button>
            ))}
          </PillGroup>
          {groups
            .filter((g) => group === 'todos' || g.key === group)
            .map((g) => (
              <section key={g.key} className="flex flex-col gap-1.5" aria-label={g.label}>
                <h3 className="amb-now-title">{g.label}</h3>
                <ul className="sound-cards" aria-label={`Sons: ${g.label}`}>
                  {infos
                    .filter((s) => s.group === g.key)
                    .map((s) => (
                      <SoundCard key={s.key} s={s} />
                    ))}
                </ul>
              </section>
            ))}
        </>
      ) : (
        <>
          <PillGroup active={group} className="chip-scroll" role="group" aria-label="Grupo de sons">
            {[{ key: 'todos' as const, label: 'Todos' }, ...groups].map((g) => (
              <button key={g.key} type="button" className="chip chip-sm" aria-pressed={group === g.key} onClick={() => setGroup(g.key)}>
                {g.label}
              </button>
            ))}
          </PillGroup>
          <div className={cn('amb-grid', compact && 'is-compact')} role="group" aria-label="Sons de ambiente">
            {infos
              .filter((s) => group === 'todos' || s.group === group)
              .map((s) => (
                <SoundButton key={s.key} s={s} />
              ))}
          </div>
        </>
      )}
      {failed && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          Não consegui carregar {failedLabel ?? 'o som'}. Confira a internet e toque de novo.
        </p>
      )}
    </div>
  )
}

/** As frequências em cartões; tocar liga e desliga. */
export function FrequencyGrid({ compact, onEdit }: { compact?: boolean; onEdit?: (f: Frequency) => void }) {
  const all = useFrequencies()
  const { tones, toggleTone } = useMusic()
  const [cat, setCat] = useState<FreqCategory | 'todas' | 'minhas'>('todas')
  const shown = all.filter((f) => cat === 'todas' || (cat === 'minhas' ? f.own : f.category === cat))
  return (
    <div className="flex flex-col gap-2.5">
      <PillGroup active={cat} className="chip-scroll" role="group" aria-label="Para quê">
        {[{ key: 'todas' as const, label: 'Todas' }, ...FREQ_CATEGORIES, ...(all.some((f) => f.own) ? [{ key: 'minhas' as const, label: 'Minhas' }] : [])].map((c) => (
          <button key={c.key} type="button" className="chip chip-sm" aria-pressed={cat === c.key} onClick={() => setCat(c.key)}>
            {c.label}
          </button>
        ))}
      </PillGroup>
      <ul className={cn('freq-grid', compact && 'is-compact')} aria-label="Frequências">
        {shown.map((f) => {
          const on = tones.includes(f.id)
          return (
            <li key={f.id} className={cn('freq-card', on && 'is-on')} style={{ '--sc': FREQ_COLORS[f.category] } as React.CSSProperties}>
              <button type="button" className="freq-main" aria-pressed={on} onClick={() => toggleTone(f.id)}>
                <span className="freq-name">
                  {on ? <Pause className="h-3.5 w-3.5" aria-hidden /> : <Play className="h-3.5 w-3.5" aria-hidden />}
                  {f.name}
                  {needsHeadphones(f) && (
                    <span className="freq-fone" title="Precisa de fone">
                      <Headphones className="h-3 w-3" aria-hidden /> fone
                    </span>
                  )}
                </span>
                {!compact && <span className="freq-purpose">{f.purpose}</span>}
              </button>
              {onEdit && (
                <button type="button" className="freq-edit" onClick={() => onEdit(f)} aria-label={`Editar ${f.name}`}>
                  Editar
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

const TIMERS = [15, 30, 60] as const

/** Timer: desliga tudo sozinho depois de um tempo. */
export function TimerControl() {
  const { timerEnd, setTimer } = useMusic()
  const [now, setNow] = useState(() => Date.now())
  const [custom, setCustom] = useState('')
  useEffect(() => {
    if (!timerEnd) return
    const t = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(t)
  }, [timerEnd])
  const left = timerEnd ? Math.max(1, Math.round((timerEnd - now) / 60_000)) : null
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Timer para desligar">
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted">
        <Timer className="h-3.5 w-3.5" aria-hidden /> {left ? `Desliga em ${left} min` : 'Timer'}
      </span>
      {TIMERS.map((m) => (
        <button key={m} type="button" className="chip chip-sm" aria-pressed={false} onClick={() => setTimer(m)}>
          {m} min
        </button>
      ))}
      <input
        className="input input-sm timer-min"
        inputMode="numeric"
        aria-label="Minutos do timer"
        placeholder="min"
        value={custom}
        onChange={(e) => setCustom(e.target.value.replace(/\D/g, '').slice(0, 3))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && Number(custom) > 0) {
            setTimer(Number(custom))
            setCustom('')
          }
        }}
      />
      {Number(custom) > 0 && (
        <button type="button" className="chip chip-sm" onClick={() => (setTimer(Number(custom)), setCustom(''))}>
          Ligar
        </button>
      )}
      {timerEnd && (
        <button type="button" className="chip chip-sm" onClick={() => setTimer(null)}>
          Sem timer
        </button>
      )}
    </div>
  )
}

/** Tudo o que está tocando, com o volume de cada um, o timer, "Salvar ambiente" e "Parar tudo". */
export function NowPlaying() {
  const { sounds, tones, levels, vols, toneVols, loading, toggleSound, setLevel, setVol, toggleTone, setToneVol, volume, setVolume, stopAll, playing, play, open, setOpen } = useMusic()
  const infos = useSoundInfos()
  const freqs = useFrequencies()
  const current = usePlaying(playing)
  const on = sounds.map((k) => infos.find((s) => s.key === k)).filter((s): s is SoundInfo => !!s)
  const onTones = tones.map((id) => freqs.find((f) => f.id === id)).filter((f): f is Frequency => !!f)
  const any = on.length > 0 || onTones.length > 0 || !!current
  return (
    <div className="amb-now">
      <h3 className="amb-now-title">Tocando agora</h3>
      {!any ? (
        <p className="m-0 text-xs text-muted">Nada tocando. Toque num som, numa frequência ou num ambiente; dá para misturar vários.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="Tocando agora">
          {on.map((s) => (
            <li key={s.key} className="amb-row">
              <span className="amb-row-name">
                <span aria-hidden>{s.glyph}</span> {s.label}
                {loading.includes(s.key) && <span className="text-xs font-normal text-muted"> carregando…</span>}
              </span>
              <span className="amb-seg" role="group" aria-label={`Intensidade de ${s.label}`}>
                {s.levels.map((n, i) => (
                  <button key={n} type="button" aria-pressed={levelOf(levels, s.key) === i} onClick={() => setLevel(s.key, i as Level)}>
                    {n}
                  </button>
                ))}
              </span>
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Desligar ${s.label}`} onClick={() => toggleSound(s.key)}>
                <X className="h-4 w-4" />
              </button>
              <input type="range" className="amb-volume amb-row-vol" min={0} max={1} step={0.05} value={volOf(vols, s.key)} onChange={(e) => setVol(s.key, Number(e.target.value))} aria-label={`Volume de ${s.label}`} />
            </li>
          ))}
          {onTones.map((f) => (
            <li key={f.id} className="amb-row">
              <span className="amb-row-name">
                <span aria-hidden>∿</span> {f.name}
                {needsHeadphones(f) && <span className="text-xs font-normal text-muted"> · use fone</span>}
              </span>
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Desligar ${f.name}`} onClick={() => toggleTone(f.id)}>
                <X className="h-4 w-4" />
              </button>
              <input type="range" className="amb-volume amb-row-vol" min={0} max={1} step={0.05} value={volOf(toneVols, f.id, 0.7)} onChange={(e) => setToneVol(f.id, Number(e.target.value))} aria-label={`Volume de ${f.name}`} />
            </li>
          ))}
          {current && (
            <li className="amb-row">
              <span className="amb-row-name">
                <Music className="inline h-3.5 w-3.5" aria-hidden /> {current.name}
                <span className="text-xs font-normal text-muted"> · volume no player</span>
              </span>
              {!open && (
                <button type="button" className="chip chip-sm" onClick={() => setOpen(true)}>
                  Ver o player
                </button>
              )}
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Fechar ${current.name}`} onClick={() => play(null)}>
                <X className="h-4 w-4" />
              </button>
            </li>
          )}
        </ul>
      )}
      <label className="flex items-center gap-2 text-xs text-muted">
        Volume geral
        <input type="range" className="amb-volume" min={0} max={1} step={0.05} value={volume} onChange={(e) => setVolume(Number(e.target.value))} aria-label="Volume dos sons de ambiente" />
      </label>
      <TimerControl />
      {any && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {(on.length > 0 || onTones.length > 0) && <SaveMix />}
          <Button size="sm" variant="secondary" onClick={stopAll}>
            <Pause /> Parar tudo
          </Button>
        </div>
      )}
    </div>
  )
}

/** Coluna "Tocando agora" das páginas Ouvir, Música e Sons. */
export function PlayingAside() {
  return (
    <aside className="card music-aside flex flex-col gap-3 self-start desktop:sticky desktop:top-4" aria-label="Tocando agora (página)">
      <NowPlaying />
    </aside>
  )
}

/** Guarda a mistura que está tocando como um ambiente dela. */
function SaveMix() {
  const { sounds, levels, vols, tones } = useMusic()
  const { value, save } = useMixPrefs()
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return
    const mix: Mix = { id: newId(), name: n.slice(0, 60), sounds: Object.fromEntries(sounds.map((k) => [k, [levelOf(levels, k), volOf(vols, k)]])), tones: [...tones] }
    save({ mixes: [...value.mixes, mix] })
    setNaming(false)
    setName('')
  }
  if (!naming)
    return (
      <Button size="sm" variant="ghost" onClick={() => setNaming(true)}>
        <Star /> Salvar ambiente
      </Button>
    )
  return (
    <form onSubmit={submit} className="flex flex-1 items-center gap-1.5">
      <input className="input input-sm min-w-0 flex-1" aria-label="Nome do ambiente" placeholder="ex.: Ler à noite" value={name} maxLength={60} autoFocus onChange={(e) => setName(e.target.value)} />
      <Button size="sm" type="submit" disabled={!name.trim()}>
        Salvar
      </Button>
    </form>
  )
}

/** Os ambientes (misturas prontas e as dela): um toque toca tudo junto. */
export function MixList({ showReady = true, removable, scroll }: { showReady?: boolean; removable?: boolean; scroll?: boolean }) {
  const { ready, own } = useMixes()
  const { value, save } = useMixPrefs()
  const { mixId, playMix } = useMusic()
  const list = [...own, ...(showReady ? ready : [])]
  return (
    <ul className={cn('mix-list', scroll && 'is-scroll')} aria-label="Ambientes">
      {list.map((m) => (
        <li key={m.id} className="mix-item" style={{ '--sc': colorOfName(m.name) } as React.CSSProperties}>
          <button type="button" className="mix-btn" aria-pressed={mixId === m.id} onClick={() => playMix(m)} title={m.note}>
            <span aria-hidden>{m.glyph ?? '★'}</span> {m.name}
          </button>
          {removable && m.own && (
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Apagar o ambiente ${m.name}`} onClick={() => save({ mixes: value.mixes.filter((x) => x.id !== m.id) })}>
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}

/** As playlists dela no painel: tocar, pôr uma nova (colar o link) e tirar. */
export function PlaylistList() {
  const links = useMusicLinks()
  const insert = useInsert('music_links')
  const remove = useRemove('music_links')
  const { playing, play } = useMusic()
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
    const id = insert.mutate({ name: name.trim() || SOURCE_LABEL[sourceOf(u)], url: u, trackIds: [], moods: [], favorite: false, position: Date.now() })
    setName('')
    setUrl('')
    setError(null)
    setAdding(false)
    if (embedUrl(u)) play(`link:${id}`)
  }

  return (
    <div className="flex flex-col gap-2">
      {links.length === 0 && !adding && <p className="m-0 text-sm text-muted">Cole o link de uma playlist, álbum ou vídeo do Spotify ou do YouTube para tocar aqui.</p>}
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="Minhas playlists">
        {links.map((l) => (
          <PlaylistRow key={l.id} link={l} active={playing === `link:${l.id}`} onPlay={() => play(playing === `link:${l.id}` ? null : `link:${l.id}`)} onRemove={() => (playing === `link:${l.id}` && play(null), remove.mutate(l, 'Playlist tirada'))} />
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
  const src = link.url ? sourceOf(link.url) : 'outro'
  const canEmbed = !!link.url && !!embedUrl(link.url)
  return (
    <li className={cn('music-row', active && 'is-on')}>
      <span className={`music-src is-${src}`} aria-hidden>
        {src === 'spotify' ? 'S' : src === 'youtube' ? '▶' : <Music className="h-3 w-3" />}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm">{link.name}</span>
      <span className="text-xs text-muted">{link.url ? SOURCE_LABEL[src] : `${link.trackIds.length} músicas`}</span>
      {canEmbed ? (
        <button type="button" className="icon-btn icon-btn-sm" aria-pressed={active} aria-label={active ? `Fechar ${link.name}` : `Tocar ${link.name}`} onClick={onPlay}>
          {active ? <X className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
      ) : link.url ? (
        <a className="icon-btn icon-btn-sm" href={link.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${link.name} no site`}>
          <ExternalLink className="h-4 w-4" />
        </a>
      ) : null}
      <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${link.name}`} onClick={onRemove}>
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  )
}

/** O player da música, álbum ou playlist escolhida (Spotify ou YouTube), dentro do app. */
export function MusicPlayer() {
  const playing = useMusic((s) => s.playing)
  const current = usePlaying(playing)
  const src = current?.url ? embedUrl(current.url) : null
  if (!current || !src) return null
  const isSpotify = sourceOf(current.url!) === 'spotify'
  return (
    <div className="music-player">
      <iframe
        key={src}
        title={`Tocando: ${current.name}`}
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

const TABS: { value: PanelTab; label: string }[] = [
  { value: 'tocando', label: 'Tocando' },
  { value: 'ambientes', label: 'Ambientes' },
  { value: 'musicas', label: 'Músicas' },
]

/** Abas Tocando / Ambientes (ambientes, sons e frequências) / Músicas (playlists). O player fica fora daqui (no botão), para não parar quando fecha. */
export function MusicTabs({ compact }: { compact?: boolean }) {
  const { tab, setTab } = useMusic()
  return (
    <div className="flex flex-col gap-3">
      <Segmented label="Tipo de som" value={tab} onChange={setTab} options={TABS} />
      {tab === 'tocando' ? (
        <NowPlaying />
      ) : tab === 'ambientes' ? (
        <>
          <div className="flex flex-col gap-1.5">
            <h3 className="amb-now-title">Ambientes</h3>
            <MixList scroll />
          </div>
          <div className="flex flex-col gap-1.5">
            <h3 className="amb-now-title">Sons</h3>
            <SoundGrid compact={compact} />
          </div>
          <div className="flex flex-col gap-1.5">
            <h3 className="amb-now-title">Frequências</h3>
            <FrequencyGrid compact />
          </div>
        </>
      ) : (
        <PlaylistList />
      )}
      <Link to="/ouvir" className="text-xs font-semibold text-brand">
        Abrir Ouvir (Música e Sons) ›
      </Link>
    </div>
  )
}

const SOUND_TABS: { value: SoundTab; label: string }[] = [
  { value: 'ambientes', label: 'Ambientes' },
  { value: 'sons', label: 'Sons' },
  { value: 'frequencias', label: 'Frequências' },
]

/**
 * O botão flutuante: só sons (Parte 4). Abas Ambientes, Sons e Frequências; embaixo, o que está tocando
 * com o volume de cada um, o timer e "Parar tudo". As músicas ficam na página Música.
 */
export function SoundTabs() {
  const { soundTab, setSoundTab } = useMusic()
  return (
    <div className="flex flex-col gap-3">
      <Segmented label="Tipo de som" value={soundTab} onChange={setSoundTab} options={SOUND_TABS} />
      {soundTab === 'ambientes' && <MixList scroll />}
      {soundTab === 'sons' && <SoundGrid compact />}
      {soundTab === 'frequencias' && <FrequencyGrid compact />}
      <NowPlaying />
      <Link to="/ouvir/sons" className="text-xs font-semibold text-brand">
        Abrir Sons ›
      </Link>
    </div>
  )
}
