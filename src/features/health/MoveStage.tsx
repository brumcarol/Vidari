import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Pause, Play } from 'lucide-react'
import { animate, DEFS, draw, shoulder, trail, type MoveClock, type Pose } from '@/domain/movement/figure'
import type { Movement } from '@/domain/movement/library'
import { modalityColor } from '@/domain/health'
import { groupModality } from '@/domain/modalities'
import { cn } from '@/lib/cn'

/** O fundo do desenho é da cor da modalidade (31/12). */
export const moveColor = (m: Movement) => modalityColor(groupModality(m))
const VIEW = '18 -22 264 234'
const bare = (m: Movement) => m.group !== 'Academia'
/** Lado esquerdo e direito são o mesmo desenho, espelhado. */
const side = (m: Movement) => (m.flip ? 'translate(300 0) scale(-1 1)' : undefined)
const Defs = () => <defs dangerouslySetInnerHTML={{ __html: `${DEFS}<radialGradient id="bnF"><stop offset="0" stop-color="#231a30" stop-opacity=".26"/><stop offset=".6" stop-color="#231a30" stop-opacity=".12"/><stop offset="1" stop-color="#231a30" stop-opacity="0"/></radialGradient>` }} />
const Mat = ({ c }: { c: string }) => <path d="M34 201H266L276 208H24Z" fill={c} opacity=".45" />

/** A sombra no chão acompanha onde o corpo está. */
function shadowOf(p: Pose) {
  const lying = Math.abs(p.t) > 50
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
      <svg viewBox={VIEW} className="mv-fig">
        <Defs />
        {m.mat && <Mat c={c} />}
        {/* desenho feito aqui, só com números da biblioteca de movimentos */}
        <g transform={side(m)} dangerouslySetInnerHTML={{ __html: (m.eq ?? '') + draw((m.frames[1] ?? m.frames[0]!)[0], m.muscles, m.prop, { cable: m.cable, bare: bare(m), ...m.look }) }} />
      </svg>
    </span>
  )
}

/**
 * O exercício em movimento (igual à prévia de 27/12): músculo em rosa, setinha do caminho, um risquinho por etapa, Devagar e pausa.
 * Só anima enquanto está na tela, quem prefere menos movimento vê parado, com o botão de tocar.
 */
export function MoveStage({ m, className, caption = true, bare }: { m: Movement; className?: string; caption?: boolean; /** só o desenho mexendo, sem botões (miniaturas) */ bare?: boolean }) {
  const c = moveColor(m)
  const root = useRef<HTMLDivElement>(null)
  const body = useRef<SVGGElement>(null)
  const shadow = useRef<SVGEllipseElement>(null)
  const bars = useRef<(HTMLElement | null)[]>([])
  const clock = useRef<MoveClock>({ t: 0 })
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
    const paint = (dt: number) => {
      const { pose: p, i, k, svg } = animate(m, clock.current, dt, !on)
      if (body.current) body.current.innerHTML = svg
      const sh = shadowOf(p)
      shadow.current?.setAttribute('cx', String(sh.cx))
      shadow.current?.setAttribute('rx', String(sh.rx))
      bars.current.forEach((b, j) => b && (b.style.width = `${j < i ? 100 : j > i ? 0 : k * 100}%`))
      setStep(i)
    }
    paint(0)
    if (!on || !seen) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      if (now - last >= 15) {
        const dt = Math.min(60, now - last) * (slow ? 0.45 : 1)
        last = now
        paint(dt)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [m, on, seen, slow])

  return (
    <div ref={root} className={cn('mv', className)} style={{ '--c': c } as CSSProperties}>
      <div className="mv-stage">
        <svg viewBox={VIEW} className="mv-fig" role="img" aria-label={`Animação: ${m.name}`}>
          <Defs />
          {m.mat && <Mat c={c} />}
          <g transform={side(m)}>
          {m.eq && <g dangerouslySetInnerHTML={{ __html: m.eq }} />}
          {!m.look?.top && <ellipse ref={shadow} cy="203" ry="5.5" fill="url(#bnF)" />}
          {arrow && (
            <g className="tr" fill="none">
              <path d={arrow.path} strokeDasharray="2 6" />
              <path d={arrow.head} />
            </g>
          )}
          <g ref={body} />
          </g>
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
