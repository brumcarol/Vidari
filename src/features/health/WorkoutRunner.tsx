import { howToDo, movementOf } from '@/domain/movement/library'
import { modalityOf } from '@/domain/modalities'
import { FlowRunner } from './FlowRunner'
import { MoveStage } from './MoveStage'
import { useModalities } from './useModalities'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as RD from '@radix-ui/react-dialog'
import { Check, ChevronLeft, ChevronRight, Minus, Pause, Play, Plus, SkipForward, Timer, X } from 'lucide-react'
import { Button, TextArea } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useInsert } from '@/data/hooks'
import { buildRun, num, prescriptionLabel, restLabel, runStatus, runSummary, runToEntries, type RunEntry } from '@/domain/health'
import { todayISO } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { cn } from '@/lib/cn'
import { MediaGallery, useHabitFromWorkout, useHealthData } from './parts'
import { loadRun, saveRun, SOLO, useWorkoutRun, type RunState } from './runStore'
import type { FitSession } from '@/domain/entities'

const FEELINGS = ['Leve', 'Bom', 'Puxado', 'Muito difícil']

/** O host do “Iniciar treino”: montado no AppShell, aparece quando há um treino aberto. */
export default function WorkoutRunnerHost() {
  const { sessionId, date, close } = useWorkoutRun()
  if (!sessionId) return null
  return <WorkoutRunner key={sessionId} sessionId={sessionId} date={date} onClose={close} />
}

function fmtClock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = s % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${m}:${String(ss).padStart(2, '0')}`
}

/** Um bip curto no fim do descanso (sem arquivo de som). */
function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = 880
    g.gain.setValueAtTime(0.18, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.4)
    o.onended = () => void ctx.close()
  } catch {
    /* sem som: tudo bem */
  }
}

function WorkoutRunner({ sessionId, date, onClose }: { sessionId: string; date: string | null; onClose: () => void }) {
  const data = useHealthData()
  const real = data.sessions.find((s) => s.id === sessionId)
  // “Fazer só este agora”, pela página do exercício: um treino de um exercício só (não vira série)
  const soloEx = sessionId.startsWith(SOLO) ? data.exercises.find((e) => e.id === sessionId.slice(SOLO.length)) : undefined
  const solo = useMemo<FitSession | undefined>(
    () => (soloEx ? { id: sessionId, name: soloEx.name, modality: soloEx.modality ?? null, focus: soloEx.region ?? null, weekdays: [], items: [{ id: 'solo', exerciseId: soloEx.id }], planOrder: {}, habitId: null, archived: false, position: 0, createdAt: '', updatedAt: '' } : undefined),
    [soloEx, sessionId],
  )
  const session = real ?? solo
  const insertLog = useInsert('fit_logs')
  const habit = useHabitFromWorkout()
  const [run, setRun] = useState<RunState | null>(() => {
    const saved = loadRun()
    return saved && saved.sessionId === sessionId ? saved : null
  })
  const [now, setNow] = useState(() => Date.now())
  const [finishing, setFinishing] = useState(false)
  const [feeling, setFeeling] = useState('')
  const [difficulties, setDifficulties] = useState('')
  const [notes, setNotes] = useState('')
  const rang = useRef<number | null>(null)

  // começa quando o treino carrega (ou continua o que estava guardado)
  useEffect(() => {
    // espera a biblioteca de exercícios: sem ela, os nomes e as séries saíam errados (aberto pelo Calendário)
    if (run || !session || data.exLoading) return
    const entries = buildRun(session, data.exercises)
    const r: RunState = { sessionId, date: date ?? todayISO(), startedAt: nowISO(), pausedMs: 0, pausedAt: null, index: 0, entries, restUntil: null, restTotal: 0 }
    setRun(r)
  }, [run, session, data.exercises, data.exLoading, sessionId, date])
  useEffect(() => saveRun(run), [run])
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(t)
  }, [])
  // fim do descanso: bip uma vez
  useEffect(() => {
    if (run?.restUntil && now >= run.restUntil && rang.current !== run.restUntil) {
      rang.current = run.restUntil
      beep()
      setRun((r) => (r ? { ...r, restUntil: null } : r))
    }
  }, [now, run?.restUntil])

  const mods = useModalities()
  const exById = useMemo(() => new Map(data.exercises.map((e) => [e.id, e])), [data.exercises])

  if (!session || !run) {
    return (
      <Shell onClose={onClose} title="Iniciar treino">
        <p className="p-6 text-center text-muted">{data.loading ? 'Carregando o treino…' : 'Este treino não foi encontrado (pode ter sido excluído).'}</p>
      </Shell>
    )
  }
  if (!run.entries.length) {
    return (
      <Shell onClose={() => { saveRun(null); onClose() }} title={session.name}>
        <p className="p-6 text-center text-muted">Este treino ainda não tem exercícios. Edite o treino e adicione os exercícios em ordem.</p>
      </Shell>
    )
  }

  // yoga é um fluxo só (01/01): sem séries nem carga, a boneca passa de uma postura para a outra
  const yoga = session.modality?.trim() ? modalityOf(mods.list, session.modality)?.id === 'Yoga' : run.entries.every((e) => { const x = exById.get(e.exerciseId); return !!x && movementOf(x)?.group === 'Yoga' })
  if (yoga && !finishing) {
    if (data.exLoading) return <Shell onClose={onClose} title={session.name}><p className="p-6 text-center text-muted">Carregando o treino…</p></Shell>
    return <FlowRunner title={session.name} run={run} setRun={setRun} exercises={exById} onEnd={() => setFinishing(true)} onClose={onClose} />
  }

  const paused = !!run.pausedAt
  const elapsed = (paused ? Date.parse(run.pausedAt!) : now) - Date.parse(run.startedAt) - run.pausedMs
  const cur = run.entries[run.index]!
  const ex = exById.get(cur.exerciseId)
  const resting = run.restUntil && now < run.restUntil ? run.restUntil - now : 0
  const doneCount = run.entries.filter((e) => e.done || e.sets.some((s) => s.done)).length

  const patchCur = (p: Partial<RunEntry>) => setRun({ ...run, entries: run.entries.map((e, i) => (i === run.index ? { ...e, ...p } : e)) })
  const setSet = (k: number, p: Partial<RunEntry['sets'][number]>) => {
    // ao terminar uma série, a carga e as vezes seguem para a próxima (dá para mudar)
    const sets = cur.sets.map((s, j) => (j === k ? { ...s, ...p } : p.done && j === k + 1 && !s.done ? { ...s, load: s.load || cur.sets[k]!.load, reps: s.reps || cur.sets[k]!.reps } : s))
    const allDone = sets.every((s) => s.done)
    const justDone = p.done === true
    const rest = justDone && cur.rx.restSec ? cur.rx.restSec : 0
    setRun({ ...run, entries: run.entries.map((e, i) => (i === run.index ? { ...e, sets, done: allDone, skipped: false } : e)), restUntil: rest && !allDone ? Date.now() + rest * 1000 : justDone ? null : run.restUntil, restTotal: rest || run.restTotal })
  }
  const go = (i: number) => setRun({ ...run, index: Math.max(0, Math.min(run.entries.length - 1, i)), restUntil: null })
  const next = () => (run.index < run.entries.length - 1 ? go(run.index + 1) : setFinishing(true))
  const skip = () => {
    const entries = run.entries.map((e, i) => (i === run.index ? { ...e, skipped: !e.sets.some((s) => s.done) } : e))
    setRun({ ...run, entries, restUntil: null, index: Math.min(run.entries.length - 1, run.index + 1) })
    if (run.index === run.entries.length - 1) setFinishing(true)
  }
  const togglePause = () => {
    if (paused) setRun({ ...run, pausedMs: run.pausedMs + (Date.now() - Date.parse(run.pausedAt!)), pausedAt: null, restUntil: run.restUntil ? run.restUntil + (Date.now() - Date.parse(run.pausedAt!)) : null })
    else setRun({ ...run, pausedAt: nowISO() })
  }
  const finish = () => {
    const entries = runToEntries(run.entries)
    const id = insertLog.mutate({ sessionId: real ? session.id : null, sessionName: session.name, modality: session.modality ?? null, date: run.date, startedAt: run.startedAt, finishedAt: nowISO(), seconds: Math.round(elapsed / 1000), status: runStatus(entries), feeling: feeling || null, difficulties: difficulties.trim() || null, notes: notes.trim() || null, entries })
    const marked = habit.onFinish(session, id, run.date)
    const h = session.habitId ? data.habits.find((x) => x.id === session.habitId) : null
    toast({ message: `Treino salvo no histórico${marked && h ? ` · hábito “${h.name}” marcado` : ''}.` })
    saveRun(null)
    onClose()
  }
  const discard = () => {
    if (!window.confirm('Descartar este treino? O que você marcou não vai para o histórico.')) return
    saveRun(null)
    onClose()
  }

  const at = cur.sets.findIndex((s) => !s.done)
  const k = at < 0 ? cur.sets.length - 1 : at
  const set = cur.sets[k]!
  const after = run.entries[run.index + 1]
  const move = ex && !ex.media.length ? movementOf(ex) : undefined
  const how = ex ? howToDo(ex) : null
  const sum = finishing ? runSummary(run.entries, data.logs) : null
  return (
    <Shell onClose={onClose} title={session.name} sub={`${fmtClock(elapsed)}${paused && !yoga ? ' · pausado' : ''}`} onPause={yoga ? undefined : togglePause} paused={paused} yoga={yoga}>
      {sum ? (
        <div className="run-body">
          <section className="run-fim" aria-label="Fim do treino">
            <h3>{yoga ? 'Prática feita!' : 'Treino feito!'}</h3>
            <small>
              {session.name} · {doneCount} de {run.entries.length} {yoga ? (run.entries.length === 1 ? 'postura' : 'posturas') : run.entries.length === 1 ? 'exercício' : 'exercícios'}
            </small>
            <div className="run-fim-n">
              <span>
                <b>{elapsed < 60000 ? `${Math.max(0, Math.round(elapsed / 1000))} s` : `${Math.round(elapsed / 60000)} min`}</b>tempo
              </span>
              <span>
                <b>{yoga ? doneCount : sum.sets}</b>
                {yoga ? (doneCount === 1 ? 'postura' : 'posturas') : sum.sets === 1 ? 'série' : 'séries'}
              </span>
              {sum.kg > 0 && (
                <span>
                  <b>{sum.kg.toLocaleString('pt-BR')} kg</b>no total
                </span>
              )}
              {sum.up && (
                <span>
                  <b>+{num(sum.up.kg)} kg</b>
                  {sum.up.name}
                </span>
              )}
            </div>
            <small>Como foi?</small>
            <div className="run-fim-f" role="group" aria-label="Como foi?">
              {FEELINGS.map((f) => (
                <button key={f} type="button" aria-pressed={feeling === f} onClick={() => setFeeling(feeling === f ? '' : f)}>
                  {f}
                </button>
              ))}
            </div>
            <button type="button" className="run-fim-go" onClick={finish}>
              <Check aria-hidden /> Salvar treino
            </button>
          </section>
          <details className="run-more">
            <summary>{yoga ? 'Cada postura' : 'Cada exercício'}</summary>
            <ul className="run-summary">
              {run.entries.map((e, i) => (
                <li key={e.itemId + i} className={cn(e.done ? 'is-done' : e.skipped ? 'is-skipped' : e.sets.some((s) => s.done) ? 'is-part' : '')}>
                  <b>{e.name}</b> <span>{yoga && e.done ? 'feita' : e.sets.filter((s) => s.done).length ? `${e.sets.filter((s) => s.done).length} de ${e.sets.length} séries` : e.skipped ? (yoga ? 'pulada' : 'pulado') : yoga ? 'não feita' : 'não feito'}</span>
                </li>
              ))}
            </ul>
          </details>
          <details className="run-more">
            <summary>Escrever sobre o treino</summary>
            <TextArea label="Dificuldades" value={difficulties} onChange={(e) => setDifficulties(e.target.value)} maxLength={4000} />
            <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} />
          </details>
          <div className="flex flex-wrap justify-between gap-2">
            <Button variant="ghost" onClick={discard}>
              Descartar
            </Button>
            <Button variant="secondary" onClick={() => setFinishing(false)}>
              Voltar ao treino
            </Button>
          </div>
        </div>
      ) : (
        <div className="run-body">
          <ol className="run-dots" aria-label="Exercícios do treino">
            {run.entries.map((e, i) => (
              <li key={e.itemId + i}>
                <button type="button" aria-label={`${i + 1}. ${e.name}`} aria-current={i === run.index ? 'step' : undefined} className={cn('run-dot', e.done && 'is-done', e.skipped && 'is-skipped', i === run.index && 'is-cur')} onClick={() => go(i)} />
              </li>
            ))}
          </ol>
          <section className="run-one">
            <div className="run-pic">{move ? <MoveStage m={move} /> : <MediaGallery media={ex?.media ?? []} className="run-media" />}</div>
            <div className="run-side">
              <small>
                Exercício {run.index + 1} de {run.entries.length}
                {prescriptionLabel(cur.rx) ? ` · ${prescriptionLabel(cur.rx)}` : ''}
              </small>
              <h3>{cur.name}</h3>
              <div className="run-balls" role="group" aria-label="Séries">
                {cur.sets.map((s, i) => (
                  <button key={i} type="button" className={cn(i === at && 'is-now')} aria-pressed={s.done} aria-label={s.done ? `Desmarcar a série ${i + 1}` : `Marcar a série ${i + 1} como feita`} onClick={() => setSet(i, { done: !s.done })}>
                    <span>{i + 1}ª</span>
                    {(s.reps || cur.rx.reps || cur.rx.duration) && <small>{short(s.reps || cur.rx.reps || cur.rx.duration!)}</small>}
                  </button>
                ))}
                <span className="run-balls-n">
                  <button type="button" aria-label="Mais uma série" title="Mais uma série" onClick={() => patchCur({ done: false, sets: [...cur.sets, { reps: '', load: '', done: false }] })}>
                    <Plus aria-hidden />
                  </button>
                  {cur.sets.length > 1 && (
                    <button type="button" aria-label="Tirar a última série" title="Tirar a última série" onClick={() => patchCur({ sets: cur.sets.slice(0, -1), done: cur.sets.slice(0, -1).every((s) => s.done) })}>
                      <Minus aria-hidden />
                    </button>
                  )}
                </span>
              </div>
              <div className="run-qt">
                <label>
                  Carga <input inputMode="decimal" aria-label={`Carga na série ${k + 1}`} placeholder={cur.rx.load ?? 'kg'} value={set.load} maxLength={40} onChange={(e) => setSet(k, { load: e.target.value })} />
                </label>
                <label>
                  Vezes <input inputMode="decimal" aria-label={`Repetições feitas na série ${k + 1}`} placeholder={cur.rx.reps ?? cur.rx.duration ?? '—'} value={set.reps} maxLength={40} onChange={(e) => setSet(k, { reps: e.target.value })} />
                </label>
              </div>
              {resting > 0 && (
                <div className="run-rest" role="timer" aria-live="polite">
                  <Timer aria-hidden />
                  <span>Descanso</span>
                  <b>{fmtClock(resting)}</b>
                  <div className="run-rest-bar" aria-hidden>
                    <i style={{ width: `${(resting / (run.restTotal * 1000 || 1)) * 100}%` }} />
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setRun({ ...run, restUntil: (run.restUntil ?? Date.now()) + 15000, restTotal: run.restTotal + 15 })}>
                      +15 s
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setRun({ ...run, restUntil: null })}>
                      Pular descanso
                    </Button>
                  </div>
                </div>
              )}
              <button type="button" className="run-go" onClick={() => (at < 0 ? next() : setSet(at, { done: true }))}>
                {at >= 0 ? 'Terminei a série' : after ? 'Ir para o próximo exercício' : 'Ver como foi o treino'}
              </button>
              <small>
                {after ? `Depois: ${[after.name, prescriptionLabel({ ...after.rx, restSec: null, load: null })].filter(Boolean).join(', ')}.` : 'É o último exercício.'}
                {cur.rx.restSec ? ` O descanso de ${restLabel(cur.rx.restSec)} começa sozinho.` : ''}
              </small>
            </div>
          </section>
          <details className="run-more">
            <summary>Como fazer</summary>
            {ex?.startPosition && (
              <p className="m-0">
                <b>Posição inicial:</b> {ex.startPosition}
              </p>
            )}
            {how?.steps.length ? (
              <ol className="run-steps">
                {how.steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            ) : null}
            {how?.care && (
              <p className="m-0">
                <b>Cuidados:</b> {how.care}
              </p>
            )}
            {ex?.adaptations && (
              <p className="m-0">
                <b>Minhas adaptações:</b> {ex.adaptations}
              </p>
            )}
            {cur.rx.notes && (
              <p className="m-0">
                <b>Neste treino:</b> {cur.rx.notes}
              </p>
            )}
            {!ex?.startPosition && !how?.steps.length && !how?.care && <p className="m-0 text-muted">Sem explicação ainda. Edite o exercício para escrever a posição inicial e o passo a passo.</p>}
          </details>
          <details className="run-more" open={!!cur.notes || undefined}>
            <summary>Anotar alguma coisa</summary>
            <TextArea label="Anotação deste exercício" value={cur.notes} onChange={(e) => patchCur({ notes: e.target.value })} maxLength={1000} placeholder="ex.: senti o joelho, aumentar a carga na próxima" />
          </details>
          <div className="run-nav">
            <Button variant="secondary" onClick={() => go(run.index - 1)} disabled={run.index === 0}>
              <ChevronLeft /> Voltar
            </Button>
            <Button variant="ghost" onClick={skip}>
              <SkipForward /> Pular
            </Button>
            <Button variant="secondary" onClick={next}>
              {run.index === run.entries.length - 1 ? 'Terminar' : 'Próximo'} <ChevronRight />
            </Button>
          </div>
        </div>
      )}
    </Shell>
  )
}

/** O que cabe na bolinha da série: “12 vezes”, “40 s”. */
const short = (t: string) => (/^[\d-]+$/.test(t.trim()) ? `${t.trim()} vezes` : t.trim().split(' ').slice(0, 2).join(' '))

function Shell({ title, sub, onClose, onPause, paused, yoga, children }: { title: string; sub?: string; onClose: () => void; onPause?: () => void; paused?: boolean; yoga?: boolean; children: React.ReactNode }) {
  return (
    <RD.Root open onOpenChange={(o) => !o && onClose()}>
      <RD.Portal>
        <RD.Overlay className="dialog-overlay" />
        <RD.Content className={cn('run-sheet', yoga && 'is-yoga')} aria-describedby={undefined}>
          <header className="run-head">
            <div className="min-w-0 flex-1">
              <RD.Title className="run-title">{title}</RD.Title>
              {sub && <p className="run-clock">{sub}</p>}
            </div>
            {onPause && (
              <Button size="sm" variant="secondary" onClick={onPause}>
                {paused ? <Play /> : <Pause />} {paused ? 'Retomar' : 'Pausar'}
              </Button>
            )}
            <RD.Close asChild>
              <button type="button" className="icon-btn" aria-label="Fechar (o treino fica guardado para continuar)" title="Fechar (o treino fica guardado)">
                <X />
              </button>
            </RD.Close>
          </header>
          {children}
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  )
}
