import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react'
import * as RD from '@radix-ui/react-dialog'
import type { FitExercise } from '@/domain/entities'
import { animate, DEFS, draw, mix, type MoveClock, type Pose } from '@/domain/movement/figure'
import { flowSteps, heldPose, type FlowStep } from '@/domain/movement/flow-steps'
import type { Movement } from '@/domain/movement/library'
import { nowISO } from '@/lib/id'
import { usePreference } from '../prefs/usePreference'
import { MediaGallery } from './parts'
import type { RunState } from './runStore'

const VIEW = '18 -22 264 234'
/** quanto dura a passagem de uma postura para a outra */
const MOVE = 2600
const PACES = [[6, 'Leve'], [8, 'Calma'], [11, 'Bem lenta']] as const
/** posturas que já são um vai e vem: seguem o movimento delas em vez de ficar paradas */
const RHYTHM = ['gato', 'perdigueiro']
const ease = (k: number) => k * k * (3 - 2 * k)
const sameLook = (a: Movement, b: Movement) => JSON.stringify(a.look ?? {}) === JSON.stringify(b.look ?? {})
const art = (m: Movement, p: Pose) => (m.eq ?? '') + draw(p, m.muscles, m.prop, { bare: true, ...m.look })
/** segurando a postura o corpo respira: um balanço bem pequeno em volta dela */
const alive = (m: Movement, ph: number) => mix(heldPose(m), m.frames[0]![0], 0.018 + 0.018 * Math.sin(ph * Math.PI * 2), m.look)
const flipped = (s: FlowStep) => s.flip !== !!s.m?.flip
const MIRROR = 'translate(300 0) scale(-1 1)'
const place = (g: SVGGElement, flip: boolean, k = 1, up = 0) => {
  g.setAttribute('transform', `${flip ? MIRROR : ''}${up ? ` translate(0 ${-up})` : ''}`)
  g.setAttribute('opacity', String(k))
}
const clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** O sininho da troca de postura, feito na hora (sem arquivo de som). */
function useBell() {
  const ctx = useRef<AudioContext | null>(null)
  useEffect(() => () => void ctx.current?.close().catch(() => undefined), [])
  return () => {
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctx) return
      const c = (ctx.current ??= new Ctx())
      void c.resume()
      for (const [f, v] of [[396, 0.09], [792, 0.035], [1188, 0.014]] as const) {
        const o = c.createOscillator()
        const g = c.createGain()
        o.frequency.value = f
        g.gain.setValueAtTime(v, c.currentTime)
        g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 2.6)
        o.connect(g).connect(c.destination)
        o.start()
        o.stop(c.currentTime + 2.7)
      }
    } catch {
      /* sem som: o fluxo continua */
    }
  }
}

/** A tela não apaga no meio da postura. */
function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return
    let lock: WakeLockSentinel | null = null
    let off = false
    const ask = () => {
      if (document.visibilityState === 'visible') navigator.wakeLock.request('screen').then((l) => (off ? void l.release() : void (lock = l)), () => undefined)
    }
    ask()
    document.addEventListener('visibilitychange', ask)
    return () => {
      off = true
      document.removeEventListener('visibilitychange', ask)
      void lock?.release().catch(() => undefined)
    }
  }, [on])
}

/**
 * Yoga em fluxo (01/01, igual à prévia): a boneca passa de uma postura para a outra sem parar, com a respiração guiada.
 * Sem séries nem carga: a postura em que ela ficou conta como feita, e o resto do treino (resumo, histórico, hábito) é o mesmo.
 */
export function FlowRunner({ title, run, setRun, exercises, onEnd, onClose }: { title: string; run: RunState; setRun: (f: (r: RunState | null) => RunState | null) => void; exercises: Map<string, FitExercise>; onEnd: () => void; onClose: () => void }) {
  const [steps] = useState(() => flowSteps(run.entries, exercises))
  const [at, setAt] = useState(() => Math.max(0, steps.findIndex((s) => s.entry === run.index)))
  const [started, setStarted] = useState(false)
  const pref = usePreference<{ respiro: number; sino: boolean; euPasso: boolean }>('yoga-fluxo', { respiro: 8, sino: true, euPasso: false })
  const { respiro: breath, sino, euPasso } = pref.value
  const bell = useBell()
  const playing = started && !run.pausedAt
  const s = steps[at]!
  const nx = steps[at + 1]
  const still = useMemo(() => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, [])

  const g1 = useRef<SVGGElement>(null), g2 = useRef<SVGGElement>(null), halo = useRef<HTMLDivElement>(null), air = useRef<HTMLSpanElement>(null), left = useRef<HTMLSpanElement>(null)
  const bars = useRef<(HTMLElement | null)[]>([])
  const sim = useRef({ t: 0, moving: MOVE, from: null as FlowStep | null, clock: { t: 0 } as MoveClock })
  /** posturas em que ela ficou de verdade: passar correndo pelas setas não conta como feita */
  const stayed = useRef(new Set<number>())
  useAwake(playing)

  // o relógio só conta com o fluxo tocando: abrir a tela e fechar no X deixam parado
  useEffect(() => {
    setRun((r) => (r && !r.pausedAt ? { ...r, pausedAt: nowISO() } : r))
  }, [setRun])
  const close = () => {
    setRun((r) => (r && !r.pausedAt ? { ...r, pausedAt: nowISO() } : r))
    onClose()
  }
  const toggle = () => {
    if (!started && sino) bell()
    setStarted(true)
    setRun((r) => (!r ? r : playing ? { ...r, pausedAt: nowISO() } : { ...r, pausedMs: r.pausedMs + (r.pausedAt ? Date.now() - Date.parse(r.pausedAt) : 0), pausedAt: null }))
  }
  const go = (j: number) => {
    if (j < 0) return
    const held = sim.current.t >= 3000 || (started && euPasso)
    if (held) stayed.current.add(s.entry)
    const end = j >= steps.length
    if (j > at && (end || steps[j]!.entry !== s.entry)) {
      const ok = stayed.current.has(s.entry)
      setRun((r) => r && { ...r, index: end ? r.index : steps[j]!.entry, pausedAt: end ? (r.pausedAt ?? nowISO()) : r.pausedAt, entries: r.entries.map((e, i) => (i !== s.entry || (e.done && !ok) ? e : { ...e, done: ok, skipped: !ok, sets: e.sets.map((x) => ({ ...x, done: ok })) })) })
    } else if (!end) setRun((r) => r && { ...r, index: steps[j]!.entry })
    if (end) return onEnd()
    sim.current = { t: 0, moving: still ? MOVE : 0, from: s, clock: { t: 0 } }
    setAt(j)
    if (sino && started) bell()
  }
  const live = useRef({ go, playing, breath, euPasso, started })
  useEffect(() => void (live.current = { go, playing, breath, euPasso, started }))

  useEffect(() => {
    const len = (x: FlowStep, b: number) => (x.secs ? x.secs : x.breaths * b) * 1000
    const paint = (dt: number) => {
      const o = sim.current, { breath: b, started: on, playing: play, euPasso: own } = live.current
      const ph = ((o.t / 1000) % b) / b
      const A = g1.current, B = g2.current
      if (A && B) {
        const from = o.from
        if (!s.m) A.innerHTML = B.innerHTML = ''
        else if (o.moving < MOVE && from?.m) {
          const k = ease(o.moving / MOVE)
          if (sameLook(from.m, s.m) && flipped(from) === flipped(s)) {
            A.innerHTML = art(k < 0.5 ? from.m : s.m, mix(alive(from.m, 0), alive(s.m, 0), k, s.m.look))
            B.innerHTML = ''
            place(A, flipped(s))
            // no meio do caminho o joelho pode passar do chão: o corpo inteiro sobe o que faltar
            const box = A.getBBox()
            const low = box.y + box.height - 206
            if (low > 0 && k > 0 && k < 1) place(A, flipped(s), 1, low * Math.min(1, 4 * k, 4 * (1 - k)))
          } else {
            // muda o lado de quem olha: uma some enquanto a outra aparece
            A.innerHTML = art(from.m, mix(heldPose(from.m), from.m.frames[0]![0], Math.min(1, k * 1.3) * 0.55, from.m.look))
            B.innerHTML = art(s.m, mix(s.m.frames[0]![0], alive(s.m, 0), k, s.m.look))
            place(A, flipped(from), Math.min(1, Math.max(0, 1 - (k - 0.3) / 0.45)))
            place(B, flipped(s), Math.min(1, Math.max(0, (k - 0.25) / 0.45)))
          }
        } else {
          B.innerHTML = ''
          A.innerHTML = RHYTHM.includes(s.m.id) && !still ? animate(s.m, o.clock, play ? dt : 0).svg : art(s.m, still ? heldPose(s.m) : alive(s.m, ph))
          place(A, flipped(s))
        }
      }
      const inhale = ph < 0.5
      if (halo.current) halo.current.style.transform = `scale(${still ? 1 : 0.82 + 0.18 * ease(inhale ? ph * 2 : 2 - ph * 2)})`
      if (air.current) air.current.textContent = !on ? 'quando quiser' : !play ? 'pausado' : o.moving < MOVE ? 'passe devagar' : inhale ? 'inspire' : 'solte o ar'
      const rest = Math.max(0, len(s, b) - o.t)
      const n = Math.max(1, Math.ceil(rest / (b * 1000)))
      if (left.current) left.current.textContent = own ? 'no seu tempo' : s.secs ? clockText(Math.ceil(rest / 1000)) : `${n} ${n === 1 ? 'respiração' : 'respirações'}`
      bars.current.forEach((e, j) => e && (e.style.width = `${j < at ? 100 : j > at ? 0 : Math.min(100, (o.t / len(s, b)) * 100)}%`))
    }
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      if (now - last < 15) return
      const dt = Math.min(60, now - last)
      last = now
      const o = sim.current, v = live.current
      if (o.moving < MOVE) o.moving = Math.min(MOVE, o.moving + dt)
      else if (v.playing) {
        o.t += dt
        if (!v.euPasso && o.t >= len(s, v.breath)) return v.go(at + 1)
      }
      paint(dt)
    }
    paint(0)
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [s, at, still])

  const media = exercises.get(s.exerciseId)?.media ?? []
  return (
    <RD.Root open onOpenChange={(o) => !o && close()}>
      <RD.Portal>
        <RD.Overlay className="dialog-overlay" />
        <RD.Content className="run-sheet yf" aria-describedby={undefined}>
          <header className="yf-top">
            <div className="yf-bar">
              <RD.Title>{title}</RD.Title>
              <span>
                {at + 1} de {steps.length}
              </span>
              <RD.Close asChild>
                <button type="button" className="yf-x" aria-label="Fechar (o treino fica guardado para continuar)" title="Fechar (o treino fica guardado)">
                  <X aria-hidden />
                </button>
              </RD.Close>
            </div>
            <div className="yf-line" aria-hidden>
              {steps.map((_, i) => (
                <span key={i}>
                  <i ref={(el) => void (bars.current[i] = el)} />
                </span>
              ))}
            </div>
          </header>
          <div className="yf-mid">
            <div className="yf-pic">
              <div className="yf-halo" ref={halo} aria-hidden />
              {!s.m && media.length > 0 && <MediaGallery media={media} className="yf-media" />}
              <svg viewBox={VIEW} className="mv-fig" role="img" aria-label={`A postura de agora: ${s.name}`} style={s.m ? undefined : { display: 'none' }}>
                <defs dangerouslySetInnerHTML={{ __html: DEFS }} />
                <path d="M34 201H266L276 208H24Z" fill="#8a5fb0" opacity=".4" />
                <g ref={g1} />
                <g ref={g2} />
              </svg>
            </div>
            <div className="yf-words">
              <div key={at} className="yf-in" aria-live="polite">
                <span className="yf-side">{s.side && `lado ${s.side}`}</span>
                <h3>{s.name}</h3>
                <p>{s.tip}</p>
              </div>
              <div className="yf-breath" aria-hidden>
                <span ref={air} />
                <small ref={left} />
              </div>
              {nx && (
                <div className="yf-next">
                  {nx.m && (
                    <svg viewBox={VIEW} className="mv-fig" aria-hidden>
                      {/* desenho feito aqui, só com números da biblioteca de movimentos */}
                      <g transform={flipped(nx) ? MIRROR : undefined} dangerouslySetInnerHTML={{ __html: art(nx.m, heldPose(nx.m)) }} />
                    </svg>
                  )}
                  <span>
                    <small>Depois</small>
                    <b>{nx.entry === s.entry && nx.side !== s.side ? 'Troque de lado' : nx.name}</b>
                  </span>
                </div>
              )}
            </div>
          </div>
          <footer className="yf-foot">
            <div className="yf-set is-left">
              <div className="yf-pace" role="group" aria-label="Ritmo da respiração">
                {PACES.map(([v, label]) => (
                  <button key={v} type="button" aria-pressed={breath === v} onClick={() => pref.save({ respiro: v })}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="yf-go">
              <button type="button" aria-label="Postura anterior" disabled={!at} onClick={() => go(at - 1)}>
                <ChevronLeft aria-hidden />
              </button>
              <button type="button" className="is-main" aria-label={playing ? 'Pausar' : started ? 'Continuar' : 'Começar'} onClick={toggle}>
                {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
              </button>
              <button type="button" aria-label={nx ? 'Próxima postura' : 'Terminar'} onClick={() => go(at + 1)}>
                <ChevronRight aria-hidden />
              </button>
            </div>
            <div className="yf-set is-right">
              <button type="button" aria-pressed={sino} onClick={() => pref.save({ sino: !sino })}>
                Sino
              </button>
              <button type="button" aria-pressed={euPasso} onClick={() => pref.save({ euPasso: !euPasso })}>
                Eu passo
              </button>
            </div>
          </footer>
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  )
}
