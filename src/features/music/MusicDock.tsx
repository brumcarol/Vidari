import { useEffect, useState } from 'react'
import { AudioWaveform, Square, Timer, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { MusicPlayer, SoundTabs, useSoundInfos } from './MusicPanel'
import { useMusic } from './store'
import { MusicBridge, useFrequencies, useMixes, usePlaying } from './useMusicData'
import { FloatingCandle } from '../spirituality/FloatingCandle'

const KIND = { track: 'música', album: 'álbum', link: 'playlist' } as const

/**
 * A pílula de música no canto de baixo (em todas as páginas) e o painel dela.
 * Parada mostra “Ouvir”; tocando, a capa girando (ou o símbolo do ambiente), o nome e as barrinhas.
 * O painel fecha só visualmente: o player continua montado e a música não para ao trocar de página.
 */
export function MusicDock() {
  const { open, setOpen, sounds, tones, playing: ref, mixId, stopAll } = useMusic()
  const current = usePlaying(ref)
  const mixes = useMixes()
  const infos = useSoundInfos()
  const freqs = useFrequencies()
  const playing = sounds.length > 0 || tones.length > 0 || !!current
  const mix = mixId ? [...mixes.ready, ...mixes.own].find((m) => m.id === mixId) : undefined
  const first = infos.find((s) => s.key === sounds[0])
  const tone = freqs.find((f) => f.id === tones[0])
  const n = sounds.length + tones.length
  const title = current ? current.name.split(' · ')[0]! : mix ? mix.name : first ? first.label : (tone?.name ?? '')
  const sub = current ? (current.name.split(' · ')[1] ?? KIND[current.kind]) : mix ? `ambiente · ${n} ${n === 1 ? 'som' : 'sons'}` : n > 1 ? `e mais ${n - 1}` : first ? 'som de ambiente' : 'frequência'
  const glyph = mix?.glyph ?? first?.glyph ?? (tone ? '∿' : '♪')
  return (
    <div className="music-dock">
      <MusicBridge />
      <FloatingCandle />
      <section className={cn('music-panel card', !open && 'is-closed')} aria-label="Música e sons de ambiente" aria-hidden={!open} inert={!open}>
        <header className="flex items-center gap-2">
          <h2 className="m-0 flex-1 text-lg font-semibold">Sons</h2>
          <TimerBadge />
          <button type="button" className="icon-btn icon-btn-sm" aria-label="Fechar música" onClick={() => setOpen(false)}>
            <X className="h-4 w-4" />
          </button>
        </header>
        <SoundTabs />
        <MusicPlayer />
      </section>
      <div className={cn('music-pill', playing && 'is-playing')}>
        <button type="button" className="music-pill-main" aria-label={playing ? `Música e sons de ambiente (tocando: ${title})` : 'Música e sons de ambiente'} aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className={cn('music-disc', current?.cover && 'has-cover')} aria-hidden>
            {current?.cover ? <Photo src={current.cover} alt="" /> : playing ? <span className="music-disc-glyph">{glyph}</span> : <AudioWaveform className="h-5 w-5" />}
          </span>
          {playing && (
            <>
              <span className="music-pill-text">
                <b>{title}</b>
                <small>{sub}</small>
              </span>
              <span className="music-eq" aria-hidden>
                <i />
                <i />
                <i />
                <i />
              </span>
            </>
          )}
        </button>
        {playing && (
          <button type="button" className="music-pill-stop" aria-label="Parar tudo" onClick={stopAll}>
            <Square className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  )
}

/** "⏱ desliga em 30 min" no topo do painel, quando o timer está ligado. */
function TimerBadge() {
  const timerEnd = useMusic((s) => s.timerEnd)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!timerEnd) return
    const t = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(t)
  }, [timerEnd])
  if (!timerEnd) return null
  return (
    <span className="music-timer-badge">
      <Timer className="h-3.5 w-3.5" aria-hidden /> desliga em {Math.max(1, Math.round((timerEnd - now) / 60_000))} min
    </span>
  )
}
