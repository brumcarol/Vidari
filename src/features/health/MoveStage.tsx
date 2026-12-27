import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Pause, Play } from 'lucide-react'
import { draw, headAt, mix, shoulder, trail, type Pose } from '@/domain/movement/figure'
import { MOVEMENTS, type Movement } from '@/domain/movement/library'
import { cn } from '@/lib/cn'

const TONES = ['#c99316', '#3f6799', '#2f7a55', '#6b4c9a', '#1f6d73', '#a8335f']
export const moveColor = (m: Movement) => TONES[MOVEMENTS.indexOf(m) % TONES.length]!
const VIEW = '20 -16 260 226'
const Mat = ({ c }: { c: string }) => <path d="M34 201H266L276 208H24Z" fill={c} opacity=".45" />

/** A sombra no chão acompanha onde o corpo está. */
function shadowOf(p: Pose) {
  const lying = Math.abs(p.t) > 60
  const xs = [p.h[0], p.R.p[0], (p.L ?? p.R).p[0], ...(lying ? [shoulder(p)[0]] : [])]
  const lo = Math.min(...xs) - 14
  const hi = Math.max(...xs) + 20
  return { cx: (lo + hi) / 2, rx: (hi - lo) / 2 }
}

/** O desenho parado (miniaturas): a pose principal do movimento. */
export function MoveStill({ m, className }: { m: Movement; className?: string }) {
  const c = moveColor(m)
  return (
    <span className={cn('mv-still', className)} style={{ '--c': c } as CSSProperties} aria-hidden>
      <svg viewBox={VIEW}>
        {m.mat && <Mat c={c} />}
        {/* desenho feito aqui, só com números da biblioteca de movimentos */}
        <g dangerouslySetInnerHTML={{ __html: (m.eq ?? '') + draw((m.frames[1] ?? m.frames[0]!)[0], m.muscles, m.prop, { cable: m.cable }) }} />
      </svg>
    </span>
  )
}

/**
 * O exercício em movimento (igual à prévia de 27/12): músculo em rosa, setinha do caminho, um risquinho por etapa, Devagar e pausa.
 * Só anima enquanto está na tela, a uns 30 quadros por segundo; quem prefere menos movimento vê parado, com o botão de tocar.
 */
export function MoveStage({ m, className, caption = true, bare }: { m: Movement; className?: string; caption?: boolean; /** só o desenho mexendo, sem botões (miniaturas) */ bare?: boolean }) {
  const c = moveColor(m)
  const root = useRef<HTMLDivElement>(null)
  const body = useRef<SVGGElement>(null)
  const shadow = useRef<SVGEllipseElement>(null)
  const bars = useRef<(HTMLElement | null)[]>([])
  const clock = useRef(0)
  const [on, setOn] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const [slow, setSlow] = useState(false)
  const [seen, setSeen] = useState(false)
  const [step, setStep] = useState(0)
  const arrow = m.arrow && m.frames[1] ? trail(m.frames[0]![0], m.frames[1][0], m.arrow[0], [m.arrow[1], m.arrow[2]]) : null

  useEffect(() => {
    const el = root.current
    if (!el || typeof IntersectionObserver === 'undefined') return setSeen(true)
    const io = new IntersectionObserver(([e]) => setSeen(!!e?.isIntersecting), { rootMargin: '60px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const f = m.frames
    const hold = m.seq ? 700 : 260
    const parts = f.map((x) => x[1] + hold)
    const total = parts.reduce((a, b) => a + b, 0)
    const lag = { x: 0, y: 0, vx: 0, vy: 0, head: null as [number, number] | null }
    const paint = () => {
      let t = clock.current % total
      let i = 0
      while (t > parts[i]!) t -= parts[i++]!
      const from = f[i ? i - 1 : f.length - 1]![0]
      const p = mix(from, f[i]![0], Math.min(1, t / f[i]![1]))
      const breath = Math.sin(clock.current / 620)
      p.c += breath * 0.7
      p.n += breath * 1.1
      // o rabo de cavalo chega um pouco depois da cabeça
      const h = headAt(p)
      const v = lag.head ? [h[0] - lag.head[0], h[1] - lag.head[1]] : [0, 0]
      lag.head = h
      lag.vx = (lag.vx + (v[0]! * 5 - lag.x) * 0.12) * 0.86
      lag.vy = (lag.vy + (v[1]! * 5 - lag.y) * 0.12) * 0.86
      lag.x = Math.max(-9, Math.min(9, lag.x + lag.vx))
      lag.y = Math.max(-9, Math.min(9, lag.y + lag.vy))
      if (body.current) body.current.innerHTML = draw(p, m.muscles, m.prop, { lag: [lag.x, lag.y], g: 0.62 + 0.38 * Math.abs(Math.sin((clock.current / total) * Math.PI * 2)), cable: m.cable })
      const sh = shadowOf(p)
      shadow.current?.setAttribute('cx', String(sh.cx))
      shadow.current?.setAttribute('rx', String(sh.rx))
      bars.current.forEach((b, j) => b && (b.style.width = `${j < i ? 100 : j > i ? 0 : Math.min(100, (t / parts[i]!) * 100)}%`))
      setStep(i)
    }
    paint()
    if (!on || !seen) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      if (now - last >= 31) {
        clock.current += Math.min(60, now - last) * (slow ? 0.45 : 1)
        last = now
        paint()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [m, on, seen, slow])

  return (
    <div ref={root} className={cn('mv', className)} style={{ '--c': c } as CSSProperties}>
      <div className="mv-stage">
        <svg viewBox={VIEW} role="img" aria-label={`Animação: ${m.name}`}>
          {m.mat && <Mat c={c} />}
          {m.eq && <g dangerouslySetInnerHTML={{ __html: m.eq }} />}
          <ellipse ref={shadow} cy="203" ry="4.5" fill="#231a30" opacity=".17" />
          {arrow && (
            <g className="tr" fill="none">
              <path d={arrow.path} strokeDasharray="2 6" />
              <path d={arrow.head} />
            </g>
          )}
          <g ref={body} />
        </svg>
        {!bare && <><span className="mv-bars" aria-hidden>
          {m.frames.map((_, i) => (
            <i key={i}>
              <u ref={(el) => void (bars.current[i] = el)} />
            </i>
          ))}
        </span>
        <span className="mv-ctl">
          <button type="button" aria-pressed={slow} onClick={() => setSlow((x) => !x)}>
            Devagar
          </button>
          <button type="button" className="is-round" aria-label={on ? `Pausar ${m.name}` : `Tocar ${m.name}`} onClick={() => setOn((x) => !x)}>
            {on ? <Pause aria-hidden /> : <Play aria-hidden />}
          </button>
        </span></>}
      </div>
      {caption && (
        <p className="mv-cap" aria-hidden>
          {m.frames[step]?.[2]}
        </p>
      )}
    </div>
  )
}

export const MuscleLine = ({ m }: { m: Movement }) => (
  <span className="mv-works">
    <i aria-hidden /> {m.works}
  </span>
)
