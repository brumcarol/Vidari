import { useState, type CSSProperties, type DragEvent, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { toast } from '@/design-system/components/Toaster'
import { roomLabel } from '@/domain/house'
import { currentDraft, draftDays, missing, moveDay, placeIn, planChanges, takeFrom, type PlanDraft, type PlanTask } from '@/domain/plan'
import { cn } from '@/lib/cn'
import { todayISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import { useMiniBox } from '../routine/miniBox'
import { WeekPlanner } from '../routine/WeekPlanner'
import { useSpaceWeek } from '../routine/weekSources'
import { roomColor } from './HouseItem'
import type { Space, SpaceTask } from './space'

const MONTH = Array.from({ length: 31 }, (_, i) => i + 1)
/** quantas aparecem antes do “Mostrar mais” */
const POOL_MAX = 4
const EMPTY: PlanDraft = { week: {}, month: {}, daily: {} }
type Mode = 'semana' | 'mes'
const TITLE = <h2 className="rw-title">Montar a rotina</h2>
type Pick = { taskId: string; from: number | null }

/**
 * Montar a rotina (Casa e Beleza): o mesmo desenho do Montar a rotina geral (22/12): o que falta encaixar,
 * as de todo dia e a semana (ou o mês) num cartão só. Arrastar (computador) ou tocar na atividade e depois no dia (celular).
 * Tudo é rascunho, guardado na preferência `montar-<espaço>`, até "Confirmar rotina".
 */
export function RoutinePlanner({ space, head = TITLE }: { space: Space; head?: ReactNode }) {
  const [mode, setMode] = useState<Mode>('semana')
  const own = useSpaceWeek(space, space.key === 'casa' ? 'Casa' : 'Beleza', 'var(--v-brand)')
  const minis = useMiniBox(space.key === 'casa' ? undefined : 'beleza')
  const filter = (
    <div className="rw-filter" role="radiogroup" aria-label="Montar">
      {(['semana', 'mes'] as const).map((m) => (
        <button key={m} type="button" role="radio" aria-checked={mode === m} className="rw-pill" onClick={() => setMode(m)}>
          {m === 'semana' ? 'Semana' : 'Mês'}
        </button>
      ))}
    </div>
  )
  return mode === 'semana' ? <WeekPlanner sources={[own, minis]} byItem head={head} filter={filter} /> : <MonthPlanner space={space} head={head} filter={filter} />
}

/** O mês: as de todo mês nos dias 1 a 31. */
function MonthPlanner({ space, head, filter }: { space: Space; head: ReactNode; filter: ReactNode }) {
  const W = space.w
  const pref = usePreference<{ draft: PlanDraft | null }>(`montar-${space.key}`, { draft: null })
  const [more, setMore] = useState(false)
  const today = todayISO()
  const [picked, setPicked] = useState<Pick | null>(null)
  const tasks = space.tasks as (SpaceTask & PlanTask)[]
  const isIn = (t: PlanTask) => space.inRoutine(t as SpaceTask)
  const base = currentDraft(tasks, isIn)
  const draft = pref.value.draft ?? EMPTY
  const changes = planChanges(tasks, isIn, draft)
  const save = (d: PlanDraft) => pref.save({ draft: d })
  const byId = (id: string) => tasks.find((t) => t.id === id)

  const monthly = tasks.filter((t) => t.frequency === 'mensal')
  const left = monthly.reduce((n, t) => n + missing(t, draftDays(draft, base, t)), 0)

  const drop = (day: number, p: Pick | null) => {
    const t = p && byId(p.taskId)
    if (!t || !p) return
    save(p.from === null ? placeIn(draft, base, t, day) : moveDay(draft, base, t, p.from, day))
    setPicked(null)
  }
  const onDrop = (day: number) => (e: DragEvent) => {
    e.preventDefault()
    try {
      drop(day, JSON.parse(e.dataTransfer.getData('text/plain')) as Pick)
    } catch {
      /* algo que não é daqui */
    }
  }
  const dragProps = (p: Pick) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData('text/plain', JSON.stringify(p))
      e.dataTransfer.effectAllowed = 'move'
    },
  })
  const confirm = () => {
    space.applyPlan(changes)
    pref.save({ draft: null })
    setPicked(null)
    toast({ message: `Rotina confirmada. Já está na ${W.routine} e no Calendário.` })
  }
  const color = (t: SpaceTask) => roomColor(space.rooms, t) ?? 'var(--v-no-pillar, var(--v-brand))'
  const room = (t: SpaceTask) => roomLabel(space.rooms.find((r) => r.id === t.roomId), W.noRoom)

  const needed = monthly.filter((t) => missing(t, draftDays(draft, base, t)) > 0)
  const listed = more ? needed : needed.slice(0, POOL_MAX)

  const chip = (t: SpaceTask & PlanTask, day: number) => {
    const on = picked?.taskId === t.id && picked.from === day
    return (
      <span key={t.id} className={cn('rw-chip', on && 'is-picked')} style={{ '--p': color(t) } as CSSProperties} {...dragProps({ taskId: t.id, from: day })}>
        <button type="button" className="rw-chip-name" onClick={() => setPicked(on ? null : { taskId: t.id, from: day })} aria-pressed={on} aria-label={`Mudar de dia: ${t.title}`}>
          {t.title}
        </button>
        <button type="button" className="rw-chip-x" onClick={() => save(takeFrom(draft, base, t, day))} aria-label={`Tirar ${t.title} de dia ${day}`}>
          <X aria-hidden />
        </button>
      </span>
    )
  }

  return (
    <section className="rw" aria-label="Montar a rotina">
      <div className="rw-top">
        {head}
        <div className="rw-actions">
          <small role="status">{changes.length ? `${changes.length} ${changes.length === 1 ? 'mudança' : 'mudanças'}` : 'Tudo confirmado'}</small>
          <button type="button" className="rw-pill" disabled={!pref.value.draft} onClick={() => (pref.save({ draft: null }), setPicked(null))}>
            Desfazer
          </button>
          <button type="button" className="rw-pill is-main" disabled={!changes.length} onClick={confirm}>
            Confirmar rotina
          </button>
        </div>
      </div>
      {filter}
      <div className="rw-pools is-one">
        <section className="card rw-pool" aria-label="Para encaixar">
          <header>
            <h2>Para encaixar</h2>
            <small>{left ? `${left} faltando` : 'nada faltando'}</small>
          </header>
          {listed.length > 0 ? (
            <ul>
              {listed.map((t) => {
                const need = missing(t, draftDays(draft, base, t))
                const sel = picked?.taskId === t.id && picked.from === null
                return (
                  <li key={t.id} className={cn('rw-item', sel && 'is-picked')} style={{ '--p': color(t) } as CSSProperties} {...dragProps({ taskId: t.id, from: null })}>
                    <button type="button" className="rw-item-name" aria-pressed={sel} onClick={() => setPicked(sel ? null : { taskId: t.id, from: null })} aria-label={`Escolher ${t.title} para pôr num dia`}>
                      <b>{t.title}</b>
                      <small>
                        {room(t)} · {need === 1 ? 'falta 1' : `faltam ${need}`}
                      </small>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="m-0 text-sm text-muted">{monthly.length ? 'Tudo já está num dia do mês.' : `${space.g('Nenhuma', 'Nenhum')} ${W.task} de todo mês no Catálogo.`}</p>
          )}
          {needed.length > POOL_MAX && (
            <button type="button" className="rw-more" aria-expanded={more} onClick={() => setMore((v) => !v)}>
              {more ? 'Mostrar menos' : `Mostrar mais ${needed.length - POOL_MAX}`}
            </button>
          )}
        </section>
      </div>
      <section className="card rw-week" aria-label="O mês">
        <div className="rw-days is-month" role="group" aria-label="Dias do mês">
          {MONTH.map((d) => (
            <section key={d} className={cn('rw-day', picked && 'is-target', d === Number(today.slice(8)) && 'is-today')} aria-label={`Dia ${d}`} onDragOver={(e) => e.preventDefault()} onDrop={onDrop(d)}>
              <b>{d}</b>
              {monthly.filter((t) => draftDays(draft, base, t).includes(d)).map((t) => chip(t, d))}
              {picked && (
                <button type="button" className="rw-here" aria-label={`Pôr no dia ${d}`} onClick={() => drop(d, picked)}>
                  + pôr
                </button>
              )}
            </section>
          ))}
        </div>
        <p className="m-0 mt-3 text-xs text-muted">Nos meses mais curtos, o dia 29, 30 ou 31 vale no último dia do mês.</p>
      </section>
    </section>
  )
}
