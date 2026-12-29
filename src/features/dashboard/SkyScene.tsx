import { memo, useEffect, useRef, useState } from 'react'
import { useMediaQuery } from '@/lib/useMediaQuery'
import type { SkyKind } from '@/domain/weather'
import { nightness, type Season } from './sky-colors'
import { createSky } from './sky-paint'

/**
 * A paisagem viva da página principal (28/12): o céu, o sol, a Lua e a floresta com o altar e o caldeirão (29/12) mudam sozinhos
 * com a hora, com o tempo lá fora, com a fase da Lua e com a estação do ano. Tudo se mexe devagar; com “reduzir movimento”
 * ligado no aparelho fica parado, e fora da tela descansa para não gastar bateria.
 */
export const SkyScene = memo(function SkyScene({ hour, kind, phase, season, practices = 0, close = false, onAltar }: { /** hora com os minutos (14,5 = 14h30) */ hour: number; kind: SkyKind | null; phase: number; season: Season; /** práticas espirituais de hoje: cada uma acende uma vela do altar */ practices?: number; /** de perto: o alto da página do Altar */ close?: boolean; onAltar?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const sky = useRef<ReturnType<typeof createSky> | null>(null)
  const narrow = useMediaQuery('(max-width: 40rem)')
  const still = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [spot, setSpot] = useState<{ left: number; width: number; top: number; height: number } | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el?.getContext('2d')) return
    const s = (sky.current = createSky(el))
    let raf = 0, last = 0, seen = true
    const size = new ResizeObserver(() => { s.resize(el.clientWidth, el.clientHeight, window.devicePixelRatio || 1); s.frame(performance.now()); setSpot(s.altar()) })
    const loop = (t: number) => {
      raf = 0
      if (t - last > 31) { last = t; s.frame(t) }
      if (seen && !still) raf = requestAnimationFrame(loop)
    }
    const view = new IntersectionObserver(([e]) => { seen = !!e?.isIntersecting; if (seen && !raf) raf = requestAnimationFrame(loop) })
    size.observe(el); view.observe(el)
    return () => { cancelAnimationFrame(raf); size.disconnect(); view.disconnect(); sky.current = null }
  }, [still])
  useEffect(() => {
    sky.current?.set({ hour, kind, phase, season, narrow, practices, close })
    sky.current?.frame(performance.now())
    setSpot(sky.current?.altar() ?? null)
  }, [hour, kind, phase, season, narrow, practices, close, still])
  return (
    <>
      <canvas ref={ref} className={close ? 'altar-sky' : 'sky-paint'} aria-hidden="true" data-night={nightness(hour) > 0.5 ? '' : undefined} data-sky={kind ?? 'sol'} data-season={season} data-moon={phase.toFixed(2)} data-candles={Math.min(5, 2 + practices)} />
      {spot && onAltar && <button type="button" className="sky-altar" aria-label="Abrir o Altar de hoje" title="Altar de hoje" style={{ left: `${spot.left}%`, width: `${spot.width}%`, top: `${spot.top}%`, height: `${spot.height}%` }} onClick={onAltar} />}
    </>
  )
})
