import { useEffect, useState } from 'react'
import { Music, Square, Timer, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Scene, sceneOf } from './art'
import { Photo } from '../explore/PhotoField'
import { MusicPlayer, SoundTabs, useSoundInfos } from './MusicPanel'
import { useMusic } from './store'
import { MusicBridge, useFrequencies, useMixes, usePlaying } from './useMusicData'
import { FloatingCandle } from '../spirituality/FloatingCandle'
import { useOneDock } from '@/features/common/useOneDock'

const KIND = { track: 'música', album: 'álbum', link: 'playlist' } as const

/**
 * A pílula de música no canto de baixo (em todas as páginas) e o painel dela.
 * Parada mostra “Ouvir”; tocando, a capa girando (ou o símbolo do ambiente), o nome e as barrinhas.
 * O painel fecha só visualmente: o player continua montado e a música não para ao trocar de página.
 */
export function MusicDock() {
  const { open, setOpen, sounds, tones, playing: ref, mixId, stopAll } = useMusic()
  const current = usePlaying(ref)
  useOneDock('musica', open, () => setOpen(false), () => setOpen(true))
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
  const names = sounds.map((k) => infos.find((s) => s.key === k)?.label).filter(Boolean)
  /** “lareira, chuva e páginas”: o que tem na mistura */
  const mixed = !current && n > 1 ? names.slice(0, 3).join(', ').toLowerCase() + (n > 3 ? ` e mais ${n - 3}` : '') : ''
  const scene = mix ? sceneOf(mix) : sceneOf({ id: '', sounds: Object.fromEntries(sounds.map((k) => [k, [1, 1]])) })
  return (
    <div className="music-dock">
      <MusicBridge />
      <FloatingCandle />
      <section className={cn('music-panel', !open && 'is-closed')} aria-label="Música e sons de ambiente" aria-hidden={!open} inert={!open}>
        <header className="mp-now">
          <span className="mp-now-pic" aria-hidden>
            {current?.cover ? <Photo src={current.cover} alt="" /> : <Scene name={scene} />}
          </span>
          <div className="min-w-0">
            <small>{playing ? 'Tocando agora' : 'Sons'}</small>
            <h2>{playing ? title : 'Nada tocando'}</h2>
            <small>{playing ? mixed || sub : 'escolha um ambiente para começar'}</small>
            <TimerBadge />
          </div>
          <span className="mp-now-acts">
            <button type="button" className="mp-x" aria-label="Fechar música" onClick={() => setOpen(false)}>
              <X aria-hidden />
            </button>
            {playing && (
              <button type="button" className="mp-stop" aria-label="Parar tudo" title="Parar tudo" onClick={stopAll}>
                <Square aria-hidden />
              </button>
            )}
          </span>
        </header>
        <SoundTabs />
        <MusicPlayer />
      </section>
      <div className={cn('music-pill', playing && 'is-playing')}>
        <button type="button" className="music-pill-main" aria-label={playing ? `Música e sons de ambiente (tocando: ${title})` : 'Música e sons de ambiente'} aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className={cn('music-disc', current?.cover && 'has-cover')} aria-hidden>
            {current?.cover ? <Photo src={current.cover} alt="" /> : playing ? <span className="music-disc-glyph">{glyph}</span> : <Music className="h-5 w-5" />}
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
