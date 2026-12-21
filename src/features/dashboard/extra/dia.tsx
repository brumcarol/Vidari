import { useState, type CSSProperties } from 'react'
import { Check } from 'lucide-react'
import { Checkbox, StatusBadge } from '@/design-system/components'
import { calendarItemsOn, type CalendarItem } from '@/domain/calendar'
import { useCalendarData, useToggleCalendarItem } from '@/domain/calendar-hooks'
import { doneDates, habitDueOn, streakOf, weekStartOf } from '@/domain/habits'
import { useToggleHabit, isOpen, sortTasksForDisplay, useTasks, useToggleTask } from '@/domain/hooks'
import { goalPace, goalProgress, isActive } from '@/domain/goals'
import { PILLARS, pillarVar } from '@/domain/pillars'
import { effectiveStatus } from '@/domain/statuses'
import { useCollection } from '@/data/hooks'
import { addDaysISO, todayISO, formatHM } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useGoals } from '@/features/goals/useGoals'
import { DayDialog } from '@/features/day/DayDialog'
import { useOpenItem } from '@/features/item/useOpenItem'
import { openWardrobeDay, useDayLooks, useLooksInCalendar } from '@/features/wardrobe/DayLook'
import { useNavigate } from '@tanstack/react-router'
import { dayLabel, useExtraPrefs, WD_LETTER, XBar, XCard, XEmpty } from './shared'

const colorOf = (it: Pick<CalendarItem, 'color' | 'pillar'>) => it.color ?? (it.pillar ? pillarVar(it.pillar) : 'var(--v-no-pillar)')
/** Compromissos e pendências de um dia (a rotina e os hábitos têm os blocos deles). */
const agendaOf = (items: CalendarItem[]) => items.filter((i) => i.kind === 'event' || i.kind === 'task').sort((a, b) => (a.start ?? '99').localeCompare(b.start ?? '99'))

/* ---------------- Calendário ---------------- */

export function AgendaHoje() {
  const today = todayISO()
  const { data } = useCalendarData()
  const toggle = useToggleCalendarItem(data.tasks)
  const list = agendaOf(calendarItemsOn(data, today, null))
  const looksPref = useLooksInCalendar()
  const looks = useDayLooks(today).list
  const navigate = useNavigate()
  const shownLooks = looksPref.show ? looks : []
  return (
    <XCard page="calendario" title="Agenda de hoje" search={{ visao: 'dia' }}>
      {shownLooks.length > 0 && (
        <ul className="xb-list mb-2" aria-label="Look de hoje">
          {shownLooks.map((l) => (
            <li key={l.id} className="xb-agenda" style={{ '--p': l.color } as CSSProperties}>
              <span className="xb-time">look</span>
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => openWardrobeDay(navigate, today)}>
                <b>{l.name}</b>
                <small>Guarda-roupa · {l.stateLabel}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {list.length === 0 ? (
        <XEmpty>Nada marcado para hoje.</XEmpty>
      ) : (
        <ul className="xb-list">
          {list.map((it) => (
            <li key={it.key} className={cn('xb-agenda', it.done && 'is-done')} style={{ '--p': colorOf(it) } as CSSProperties}>
              <span className="xb-time">{it.start ? formatHM(it.start) : 'dia todo'}</span>
              <span className="min-w-0 flex-1">
                <b>{it.title}</b>
                {it.origin && <small>{it.origin}</small>}
              </span>
              {it.checkable && <Checkbox checked={it.done} onChange={(v) => toggle(it, today, v)} label={`Concluir: ${it.title}`} />}
            </li>
          ))}
        </ul>
      )}
    </XCard>
  )
}

export function Proximos7() {
  const today = todayISO()
  const { data } = useCalendarData()
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(today, i + 1)).map((d) => ({ d, items: agendaOf(calendarItemsOn(data, d, null)).filter((i) => !i.done) }))
  const any = days.some((x) => x.items.length)
  return (
    <XCard page="calendario" title="Próximos 7 dias" search={{ visao: 'semana' }}>
      {!any ? (
        <XEmpty>Nada marcado nos próximos 7 dias.</XEmpty>
      ) : (
        <div className="flex flex-col gap-2.5">
          {days
            .filter((x) => x.items.length)
            .map(({ d, items }) => (
              <section key={d} className="xb-day" aria-label={dayLabel(d)}>
                <h3>{dayLabel(d)}</h3>
                <ul className="xb-list">
                  {items.map((it) => (
                    <li key={it.key} className="xb-agenda" style={{ '--p': colorOf(it) } as CSSProperties}>
                      <span className="xb-time">{it.start ? formatHM(it.start) : '—'}</span>
                      <span className="min-w-0 flex-1">
                        <b>{it.title}</b>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
        </div>
      )}
    </XCard>
  )
}

export function SemanaColunas() {
  const today = todayISO()
  const { data } = useCalendarData()
  const [open, setOpen] = useState<string | null>(null)
  const start = weekStartOf(today)
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(start, i))
  return (
    <XCard page="calendario" title="Semana em colunas" search={{ visao: 'semana' }}>
      <div className="xb-cols">
        {days.map((d, i) => {
          const items = agendaOf(calendarItemsOn(data, d, null))
          return (
            <button key={d} type="button" className={cn('xb-col', d === today && 'is-today')} onClick={() => setOpen(d)} aria-label={`${dayLabel(d)}: ${items.length} ${items.length === 1 ? 'coisa' : 'coisas'}. Abrir o dia`}>
              <span className="xb-col-head">
                {WD_LETTER[i]}
                <b>{Number(d.slice(8))}</b>
              </span>
              {items.slice(0, 4).map((it) => (
                <span key={it.key} className={cn('xb-col-item', it.done && 'is-done')} style={{ '--p': colorOf(it) } as CSSProperties}>
                  {it.start && <em>{formatHM(it.start)}</em>}
                  {it.title}
                </span>
              ))}
              {items.length > 4 && <span className="xb-col-more">+{items.length - 4}</span>}
            </button>
          )
        })}
      </div>
      <DayDialog date={open} onOpenChange={(o) => !o && setOpen(null)} />
    </XCard>
  )
}

/* ---------------- Hábitos ---------------- */

export function SemanaHabitos() {
  const today = todayISO()
  const habits = (useCollection('habits').data ?? []).filter((h) => !h.archived).sort((a, b) => a.position - b.position)
  const logs = useCollection('habit_logs').data ?? []
  const toggle = useToggleHabit()
  const start = weekStartOf(today)
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(start, i))
  return (
    <XCard page="habitos" title="Semana dos hábitos">
      {habits.length === 0 ? (
        <XEmpty>Nenhum hábito ainda.</XEmpty>
      ) : (
        <ul className="xb-list">
          {habits.map((h) => {
            const done = doneDates(logs, h.id)
            const streak = streakOf(h, done, today)
            const color = h.pillar ? pillarVar(h.pillar) : 'var(--v-brand)'
            return (
              <li key={h.id} className="xb-hab" style={{ '--p': color } as CSSProperties}>
                <span className="min-w-0 flex-1 truncate font-semibold">{h.name}</span>
                {streak.value > 0 && <span className="xb-streak">🔥 {streak.value}</span>}
                <span className="xb-dots" role="group" aria-label={`${h.name} na semana`}>
                  {days.map((d, i) => {
                    const on = done.has(d)
                    const log = logs.find((l) => l.habitId === h.id && l.date === d)
                    return (
                      <button key={d} type="button" className={cn('xb-dot', on && 'is-on', d === today && 'is-today', !habitDueOn(h, d) && 'is-off')} disabled={d > today} aria-pressed={on} aria-label={`${h.name}, ${dayLabel(d)}: ${on ? 'feito' : 'a fazer'}`} title={WD_LETTER[i]} onClick={() => toggle(h.id, d, log?.id ?? null, !on)}>
                        {on && <Check aria-hidden />}
                      </button>
                    )
                  })}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </XCard>
  )
}

/* ---------------- Metas ---------------- */

function useGoalPick() {
  const { goals, src } = useGoals()
  const prefs = useExtraPrefs()
  const today = todayISO()
  const active = goals.filter(isActive).sort((a, b) => (a.targetDate ?? '9').localeCompare(b.targetDate ?? '9'))
  const goal = active.find((g) => g.id === prefs.value.goalId) ?? active[0] ?? null
  const picker =
    active.length > 1 ? (
      <select className="xb-select" aria-label="Qual meta" value={goal?.id ?? ''} onChange={(e) => prefs.save({ goalId: e.target.value })}>
        {active.map((g) => (
          <option key={g.id} value={g.id}>
            {g.title}
          </option>
        ))}
      </select>
    ) : null
  return { goal, progress: goal ? goalProgress(goal, src, today) : null, picker, today }
}

export function MetaDestaque() {
  const { goal, progress, picker, today } = useGoalPick()
  const openItem = useOpenItem()
  return (
    <XCard page="metas" title="Meta em destaque" tools={picker}>
      {!goal || !progress ? (
        <XEmpty>Nenhuma meta em andamento.</XEmpty>
      ) : (
        <div className="xb-goal" style={{ '--p': goal.pillar ? pillarVar(goal.pillar) : 'var(--v-brand)' } as CSSProperties}>
          <button type="button" className="xb-goal-title" onClick={() => openItem('meta', goal.id)}>
            {goal.title}
          </button>
          <span className="xb-goal-pct">{progress.pct}%</span>
          <XBar pct={progress.pct} color={goal.pillar ? pillarVar(goal.pillar) : null} label={`Progresso de ${goal.title}`} />
          <small className="text-muted">{[progress.label, goalPace(goal, progress, today)].filter(Boolean).join(' · ')}</small>
          {goal.why && <p className="xb-goal-why">“{goal.why}”</p>}
        </div>
      )}
    </XCard>
  )
}

export function MetasPorPilar() {
  const { goals, src } = useGoals()
  const today = todayISO()
  const active = goals.filter(isActive)
  const groups = new Map<string, number[]>()
  for (const g of active) {
    const k = g.pillar ?? ''
    groups.set(k, [...(groups.get(k) ?? []), goalProgress(g, src, today).pct])
  }
  const rows = [...groups.entries()].map(([k, pcts]) => ({ k, pct: pcts.reduce((a, b) => a + b, 0) / pcts.length, n: pcts.length }))
  return (
    <XCard page="metas" title="Metas por pilar">
      {rows.length === 0 ? (
        <XEmpty>Nenhuma meta em andamento.</XEmpty>
      ) : (
        <ul className="xb-list">
          {rows.map((r) => {
            const name = r.k ? PILLARS[r.k as keyof typeof PILLARS].name : 'Sem pilar'
            return (
              <li key={r.k || 'sem'} className="xb-barrow">
                <span className="flex justify-between gap-2">
                  <b>{name}</b>
                  <small>
                    {Math.round(r.pct)}% · {r.n} {r.n === 1 ? 'meta' : 'metas'}
                  </small>
                </span>
                <XBar pct={r.pct} color={r.k ? pillarVar(r.k as keyof typeof PILLARS) : null} label={`${name}: ${Math.round(r.pct)}%`} />
              </li>
            )
          })}
        </ul>
      )}
    </XCard>
  )
}

export function MarcosMeta() {
  const { goal, progress, picker } = useGoalPick()
  const marks = [...(goal?.milestones ?? [])].sort((a, b) => a.value - b.value)
  return (
    <XCard page="metas" title="Marcos da meta" tools={picker}>
      {!goal || !progress ? (
        <XEmpty>Nenhuma meta em andamento.</XEmpty>
      ) : (
        <div className="flex flex-col gap-2">
          <b className="text-sm">{goal.title}</b>
          {marks.length === 0 ? (
            <XEmpty>Esta meta ainda não tem marcos. Ponha os marcos em Editar a meta.</XEmpty>
          ) : (
            <ul className="xb-list">
              {marks.map((m) => {
                const reached = progress.current != null && progress.current >= m.value
                return (
                  <li key={m.id} className={cn('xb-mark', reached && 'is-on')}>
                    <span className="xb-mark-dot" aria-hidden>
                      {reached && <Check />}
                    </span>
                    <span className="flex-1">{m.label || String(m.value)}</span>
                    <small>{reached ? 'chegou' : `em ${m.value.toLocaleString('pt-BR')}`}</small>
                  </li>
                )
              })}
            </ul>
          )}
          <small className="text-muted">Agora: {progress.label}</small>
        </div>
      )}
    </XCard>
  )
}

/* ---------------- Pendências ---------------- */

export function AtrasadasHoje() {
  const today = todayISO()
  const { tasks } = useTasks()
  const toggle = useToggleTask()
  const list = sortTasksForDisplay(
    tasks.filter((t) => t.area === 'pendencias' && isOpen(t) && t.dueDate && t.dueDate <= today),
    today,
  )
  const late = list.filter((t) => t.dueDate! < today).length
  return (
    <XCard page="pendencias" title={late ? `Atrasadas e hoje · ${late} atrasada${late === 1 ? '' : 's'}` : 'Atrasadas e hoje'}>
      {list.length === 0 ? (
        <XEmpty>Nada atrasado nem para hoje. 🌿</XEmpty>
      ) : (
        <ul className="xb-list">
          {list.map((t) => (
            <li key={t.id} className="xb-task" style={{ '--p': t.pillar ? pillarVar(t.pillar) : 'var(--v-no-pillar)' } as CSSProperties}>
              <Checkbox checked={false} onChange={(v) => toggle(t, v)} label={`Concluir: ${t.title}`} />
              <span className="min-w-0 flex-1 truncate font-semibold">{t.title}</span>
              <StatusBadge status={effectiveStatus(t, today)} />
            </li>
          ))}
        </ul>
      )}
    </XCard>
  )
}
