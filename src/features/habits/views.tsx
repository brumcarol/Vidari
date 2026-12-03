import { useMemo } from 'react'
import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import type { Habit, HabitFrequency, HabitLog } from '@/domain/entities'
import { completion, countDone, describeHabit, doneDates, frequencyOf, habitDueOn, isFlexible, monthEndOf, monthStartOf, periodOf, streakLabel, streakOf, targetOf, weekStartOf, daysBetween } from '@/domain/habits'
import { PILLAR_KEYS, PILLARS, pillarVar, type PillarKey } from '@/domain/pillars'
import { addDaysISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { capitalize, longDayFmt, monthFmt, noon, pillarStyle } from '../calendar/shared'

export interface HabitViewProps {
  habits: Habit[]
  logs: HabitLog[]
  today: string
  date: string
  onDate: (iso: string) => void
  onToggle: (habit: Habit, date: string, done: boolean) => void
  onEdit: (habit: Habit) => void
}

const GROUPS: { f: HabitFrequency; label: string }[] = [
  { f: 'diario', label: 'Diários' },
  { f: 'semanal', label: 'Semanais' },
  { f: 'mensal', label: 'Mensais' },
]
const LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const WD = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const shortFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const short = (iso: string) => shortFmt.format(noon(iso)).replace('.', '')

function useDone(logs: HabitLog[], habits: Habit[]) {
  return useMemo(() => new Map(habits.map((h) => [h.id, doneDates(logs, h.id)])), [logs, habits])
}

export function Nav({ label, onPrev, onNext, prevLabel, nextLabel, extra }: { label: string; onPrev: () => void; onNext: () => void; prevLabel: string; nextLabel: string; extra?: React.ReactNode }) {
  return (
    <div className="cal-nav">
      <button type="button" className="icon-btn" onClick={onPrev} aria-label={prevLabel}>
        <ChevronLeft className="h-5 w-5" />
      </button>
      <h2 className="cal-title" aria-live="polite">
        {label}
      </h2>
      <button type="button" className="icon-btn" onClick={onNext} aria-label={nextLabel}>
        <ChevronRight className="h-5 w-5" />
      </button>
      {extra}
    </div>
  )
}

function HabitName({ h, sub, onEdit }: { h: Habit; sub: string; onEdit: (h: Habit) => void }) {
  return (
    <span className="h-name flex min-w-0 flex-col">
      <button type="button" className="pend-title" onClick={() => onEdit(h)}>
        {h.name}
      </button>
      <span className="text-xs text-muted">
        {h.pillar ? `${PILLARS[h.pillar].name} · ` : ''}
        {sub}
      </span>
    </span>
  )
}

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <span className="h-bar" role="img" aria-label={`${value} de ${max}`}>
      <i style={{ width: `${Math.min(100, Math.round((value / Math.max(1, max)) * 100))}%` }} />
    </span>
  )
}

/** Botão grande de check, na cor do pilar. */
function HabitCheck({ done, disabled, label, onChange }: { done: boolean; disabled?: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={done} aria-label={label} disabled={disabled} className={cn('h-check', done && 'is-on')} onClick={() => onChange(!done)}>
      {done && <Check className="h-4 w-4" />}
    </button>
  )
}

/* ---------------- Diária ---------------- */

export function DayHabits({ habits, logs, today, date, onDate, onToggle, onEdit }: HabitViewProps) {
  const done = useDone(logs, habits)
  const future = date > today
  const daily = habits.filter((h) => frequencyOf(h) === 'diario' && habitDueOn(h, date))
  const weekly = habits.filter((h) => frequencyOf(h) === 'semanal' && (isFlexible(h) || habitDueOn(h, date)))
  const monthly = habits.filter((h) => frequencyOf(h) === 'mensal')
  const dueToday = habits.filter((h) => habitDueOn(h, date))
  const doneToday = dueToday.filter((h) => done.get(h.id)!.has(date)).length

  const row = (h: Habit) => {
    const d = done.get(h.id)!
    const isDone = d.has(date)
    const p = periodOf(h, date)
    const flex = isFlexible(h)
    const count = countDone(d, p.from, p.to)
    const target = targetOf(h)
    return (
      <div key={h.id} className={cn('h-row', isDone && 'is-done')} style={pillarStyle(h.pillar)}>
        <HabitCheck done={isDone} disabled={future} label={`Feito: ${h.name}`} onChange={(v) => onToggle(h, date, v)} />
        <HabitName h={h} onEdit={onEdit} sub={flex ? describeHabit(h) : streakLabel(streakOf(h, d, today))} />
        {flex && (
          <>
            <Bar value={count} max={target} />
            <b className="w-16 text-right text-xs tabular-nums">
              {count}/{target} {frequencyOf(h) === 'mensal' ? 'no mês' : 'na semana'}
            </b>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="cal-layout">
      <div className="flex min-w-0 flex-col gap-5">
        <Nav
          label={capitalize(longDayFmt.format(noon(date)))}
          onPrev={() => onDate(addDaysISO(date, -1))}
          onNext={() => onDate(addDaysISO(date, 1))}
          prevLabel="Dia anterior"
          nextLabel="Próximo dia"
          extra={
            date !== today && (
              <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => onDate(today)}>
                Hoje
              </button>
            )
          }
        />
        {future && <p className="m-0 text-sm text-muted">Dia que ainda não chegou: dá para ver, mas o check fica para o dia.</p>}
        {[
          { label: 'Diários', list: daily, empty: 'Nenhum hábito diário neste dia.' },
          { label: 'Semanais', list: weekly, empty: 'Nenhum hábito semanal.' },
          { label: 'Mensais', list: monthly, empty: 'Nenhum hábito mensal.' },
        ].map((g) => (
          <section key={g.label} className="card">
            <header className="card-head">
              <h2 className="card-title">{g.label}</h2>
            </header>
            {g.list.length ? <div className="flex flex-col gap-1.5">{g.list.map(row)}</div> : <p className="m-0 text-sm text-muted">{g.empty}</p>}
          </section>
        ))}
      </div>
      <aside className="flex min-w-0 flex-col gap-5">
        <section className="card">
          <header className="card-head">
            <h2 className="card-title">{date === today ? 'Hoje' : 'Neste dia'}</h2>
          </header>
          <div className="flex items-center gap-4">
            <Ring value={doneToday} max={dueToday.length} pillars={dueToday.filter((h) => done.get(h.id)!.has(date)).map((h) => h.pillar ?? null)} />
            <p className="m-0 text-sm text-muted">
              {dueToday.length === 0
                ? 'Nenhum hábito com dia marcado.'
                : doneToday === dueToday.length
                  ? 'Tudo feito. Que dia!'
                  : `${doneToday} de ${dueToday.length} feitos. Faltam: ${dueToday
                      .filter((h) => !done.get(h.id)!.has(date))
                      .map((h) => h.name)
                      .join(', ')}.`}
            </p>
          </div>
          <p className="mb-0 mt-3 text-xs text-muted">Conta os diários e os semanais de dia fixo. Os de “X vezes” contam na semana ou no mês.</p>
        </section>
      </aside>
    </div>
  )
}

/** Anel do dia: um pedaço na cor do pilar de cada hábito feito (sem pilar = cinza-lavanda). */
export function Ring({ value, max, pillars }: { value: number; max: number; pillars: (PillarKey | null)[] }) {
  const r = 32
  const c = 2 * Math.PI * r
  const step = max ? c / max : 0
  const gap = max > 1 ? 3 : 0
  return (
    <svg viewBox="0 0 80 80" width="88" height="88" role="img" aria-label={`${value} de ${max} feitos`} className="shrink-0">
      <circle cx="40" cy="40" r={r} fill="none" stroke="var(--v-surface-2)" strokeWidth="9" />
      {pillars.slice(0, max).map((p, i) => (
        <circle
          key={i}
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke={p ? pillarVar(p) : 'var(--v-no-pillar)'}
          strokeWidth="9"
          strokeDasharray={`${Math.max(step - gap, 1)} ${c}`}
          strokeDashoffset={-i * step}
          transform="rotate(-90 40 40)"
        />
      ))}
      <text x="40" y="45" textAnchor="middle" fontWeight="700" fontSize="16" fill="var(--v-ink)" fontFamily="var(--font-body)">
        {value}/{max}
      </text>
    </svg>
  )
}

/* ---------------- Semanal ---------------- */

export function WeekHabits({ habits, logs, today, date, onDate, onToggle, onEdit }: HabitViewProps) {
  const done = useDone(logs, habits)
  const start = weekStartOf(date)
  const end = addDaysISO(start, 6)
  const days = daysBetween(start, end)
  return (
    <div className="flex flex-col gap-5">
      <Nav
        label={`${short(start)} a ${short(end)}`}
        onPrev={() => onDate(addDaysISO(start, -7))}
        onNext={() => onDate(addDaysISO(start, 7))}
        prevLabel="Semana anterior"
        nextLabel="Próxima semana"
        extra={
          (today < start || today > end) && (
            <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => onDate(today)}>
              Esta semana
            </button>
          )
        }
      />
      {GROUPS.map((g) => {
        const list = habits.filter((h) => frequencyOf(h) === g.f)
        if (!list.length) return null
        return (
          <section key={g.f} className="card">
            <header className="card-head">
              <h2 className="card-title">{g.label}</h2>
            </header>
            <div className="flex flex-col gap-1.5">
              {list.map((h) => {
                const d = done.get(h.id)!
                const flex = isFlexible(h)
                const p = g.f === 'mensal' ? { from: monthStartOf(date), to: monthEndOf(date) } : { from: start, to: end }
                const count = countDone(d, p.from, p.to)
                return (
                  <div key={h.id} className="h-row" style={pillarStyle(h.pillar)}>
                    <HabitName h={h} onEdit={onEdit} sub={flex ? describeHabit(h) : `${describeHabit(h)} · ${streakLabel(streakOf(h, d, today))}`} />
                    {flex && (
                      <span className="flex items-center gap-2">
                        <Bar value={count} max={targetOf(h)} />
                        <b className="w-20 text-right text-xs tabular-nums">
                          {count}/{targetOf(h)} {g.f === 'mensal' ? 'no mês' : 'na semana'}
                        </b>
                      </span>
                    )}
                    <span className="flex gap-1" role="group" aria-label={`Dias de ${h.name}`}>
                      {days.map((iso, i) => {
                        const due = flex || habitDueOn(h, iso)
                        const isDone = d.has(iso)
                        return (
                          <button
                            key={iso}
                            type="button"
                            role="checkbox"
                            aria-checked={isDone}
                            disabled={iso > today || (!due && !isDone)}
                            className={cn('h-day', isDone && 'is-on', !due && 'is-off', iso === today && 'is-today')}
                            aria-label={`${h.name}, ${WD[i]} ${Number(iso.slice(8))}${iso > today ? ': ainda não chegou' : !due ? ': não é dia' : isDone ? ': feito' : ': não feito'}`}
                            onClick={() => onToggle(h, iso, !isDone)}
                          >
                            {LETTERS[i]}
                          </button>
                        )
                      })}
                    </span>
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}
      <p className="m-0 text-xs text-muted">Toque num dia para marcar ou desmarcar. Dias apagados não são dias do hábito; dias que ainda não chegaram ficam bloqueados.</p>
    </div>
  )
}

/* ---------------- Mensal ---------------- */

export function MonthHabits({ habits, logs, today, date, onDate, onToggle, onEdit }: HabitViewProps) {
  const done = useDone(logs, habits)
  const first = monthStartOf(date)
  const last = monthEndOf(date)
  const days = daysBetween(first, last)
  const shift = (d: number) => {
    const [y, m] = first.split('-').map(Number) as [number, number]
    onDate(new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 10))
  }
  return (
    <div className="flex flex-col gap-4">
      <Nav
        label={capitalize(monthFmt.format(noon(first)))}
        onPrev={() => shift(-1)}
        onNext={() => shift(1)}
        prevLabel="Mês anterior"
        nextLabel="Próximo mês"
        extra={
          (today < first || today > last) && (
            <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => onDate(today)}>
              Este mês
            </button>
          )
        }
      />
      <section className="card min-w-0">
        <div className="mb-2 flex flex-wrap gap-3 text-xs font-semibold text-muted">
          {legendPillars(habits).map((p) => (
            <span key={p ?? 'none'} className="inline-flex items-center gap-1.5">
              <i className="m-cell m-legend is-on" style={pillarStyle(p)} /> {p ? PILLARS[p].name : 'Sem pilar'}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <i className="m-cell m-legend" /> não feito
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="m-cell m-legend is-off" /> não é dia
          </span>
        </div>
        <div className="overflow-x-auto">
          <div className="m-grid" style={{ gridTemplateColumns: `minmax(9rem, 13rem) repeat(${days.length}, minmax(1.15rem, 1fr)) 3.2rem` }} role="table" aria-label={`Hábitos de ${monthFmt.format(noon(first))}`}>
            <span />
            {days.map((iso) => (
              <span key={iso} className={cn('m-head', iso === today && 'is-today')}>
                {Number(iso.slice(8))}
              </span>
            ))}
            <span className="m-head">Total</span>
            {GROUPS.map((g) => {
              const list = habits.filter((h) => frequencyOf(h) === g.f)
              if (!list.length) return null
              return (
                <div key={g.f} className="contents">
                  <span className="m-group">{g.label}</span>
                  {list.map((h) => {
                    const d = done.get(h.id)!
                    const flex = isFlexible(h)
                    const c = completion(h, d, first, last, today)
                    const total = flex ? `${countDone(d, first, last)}` : `${c.done}/${c.expected}`
                    return (
                      <div key={h.id} className="contents">
                        <span className="m-name" style={pillarStyle(h.pillar)}>
                          <button type="button" className="pend-title truncate text-xs" onClick={() => onEdit(h)}>
                            {h.name}
                          </button>
                          <span className="truncate text-[0.625rem] text-muted">{describeHabit(h)}</span>
                        </span>
                        {days.map((iso) => {
                          const due = flex || habitDueOn(h, iso)
                          const isDone = d.has(iso)
                          return (
                            <button
                              key={iso}
                              type="button"
                              role="checkbox"
                              aria-checked={isDone}
                              disabled={iso > today}
                              title={`${h.name} · ${Number(iso.slice(8))}/${iso.slice(5, 7)} · ${isDone ? 'feito' : due ? 'não feito' : 'não é dia'}`}
                              aria-label={`${h.name}, dia ${Number(iso.slice(8))}: ${isDone ? 'feito' : due ? 'não feito' : 'não é dia'}`}
                              className={cn('m-cell', isDone && 'is-on', !due && !isDone && 'is-off', iso > today && 'is-future')}
                              style={pillarStyle(h.pillar)}
                              onClick={() => onToggle(h, iso, !isDone)}
                            />
                          )
                        })}
                        <b className="text-right text-xs tabular-nums" title={flex ? `Meta: ${describeHabit(h)}` : undefined}>
                          {total}
                        </b>
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
      </section>
      <p className="m-0 text-xs text-muted">Cada quadradinho é um dia: toque para marcar ou desmarcar. Total = feitos / dias do hábito até hoje (nos de “X vezes”, quantas vezes no mês).</p>
    </div>
  )
}

/** Pilares dos hábitos mostrados, na ordem dos pilares (sem pilar por último). */
function legendPillars(habits: Habit[]): (PillarKey | null)[] {
  const used = new Set(habits.map((h) => h.pillar ?? null))
  return [...PILLAR_KEYS.filter((k) => used.has(k)), ...(used.has(null) ? [null] : [])]
}
