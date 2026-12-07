import { DragHandle, useDragReorder } from '../common/Reorder'
import { useMemo } from 'react'
import { Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import type { Habit, HabitFrequency, HabitLog } from '@/domain/entities'
import { completion, countDone, describeHabit, doneDates, frequencyOf, habitDueOn, isFlexible, monthEndOf, monthStartOf, periodOf, streakLabel, streakOf, targetOf, weekStartOf, daysBetween } from '@/domain/habits'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { addDaysISO, dateShort } from '@/lib/format'
import { cn } from '@/lib/cn'
import { capitalize, longDayFmt, monthFmt, noon, pillarStyle } from '../calendar/shared'
import { HabitChips } from '../common/EditChips'
import { ItemPencil } from '../calendar/ItemPencil'

export interface HabitViewProps {
  habits: Habit[]
  logs: HabitLog[]
  today: string
  date: string
  onDate: (iso: string) => void
  onToggle: (habit: Habit, date: string, done: boolean) => void
  onEdit: (habit: Habit) => void
  /** criar um hábito (o bloco "+ Novo hábito" da diária) */
  onNew?: () => void
}

const GROUPS: { f: HabitFrequency; label: string }[] = [
  { f: 'diario', label: 'Diários' },
  { f: 'semanal', label: 'Semanais' },
  { f: 'mensal', label: 'Mensais' },
]
const LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const WD = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const short = (iso: string) => dateShort(iso)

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

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <span className="h-bar" role="img" aria-label={`${value} de ${max}`}>
      <i style={{ width: `${Math.min(100, Math.round((value / Math.max(1, max)) * 100))}%` }} />
    </span>
  )
}

/* ---------------- Diária ---------------- */

/** Diária: um mini bloco por hábito, com o quadradão do check de hoje; os feitos descem para o fim. */
export function DayHabits({ habits, logs, today, date, onDate, onToggle, onEdit, onNew }: HabitViewProps) {
  const done = useDone(logs, habits)
  const future = date > today
  const shownOn = (h: Habit) => isFlexible(h) || habitDueOn(h, date)
  const byDone = (list: Habit[]) => [...list].sort((a, b) => Number(done.get(a.id)!.has(date)) - Number(done.get(b.id)!.has(date)))
  const daily = byDone(habits.filter((h) => frequencyOf(h) === 'diario' && habitDueOn(h, date)))
  const others = byDone(habits.filter((h) => frequencyOf(h) !== 'diario' && shownOn(h)))
  const shown = [...daily, ...others]
  const doneNow = shown.filter((h) => done.get(h.id)!.has(date))
  const week = daysBetween(weekStartOf(date), addDaysISO(weekStartOf(date), 6))

  const card = (h: Habit) => {
    const d = done.get(h.id)!
    const isDone = d.has(date)
    const flex = isFlexible(h)
    const p = periodOf(h, date)
    const count = countDone(d, p.from, p.to)
    const target = targetOf(h)
    return (
      <div key={h.id} className={cn('hd-card', isDone && 'is-done')} style={pillarStyle(h.pillar)}>
        <div className="hd-top">
          <button type="button" role="checkbox" aria-checked={isDone} aria-label={`Feito: ${h.name}`} disabled={future} className={cn('hd-check', isDone && 'is-on')} onClick={() => onToggle(h, date, !isDone)}>
            {isDone && <Check className="h-6 w-6" />}
          </button>
          <span className="flex min-w-0 flex-col">
            <span className="flex min-w-0 items-center gap-1.5">
              <button type="button" className="pend-title text-left" onClick={() => onEdit(h)}>
                {h.name}
              </button>
              <ItemPencil item={{ kind: 'habit', id: h.id, title: h.name }} />
            </span>
            <span className="text-xs text-muted">{streakLabel(streakOf(h, d, today))}</span>
            <HabitChips habit={h} />
          </span>
        </div>
        {flex ? (
          <div className="hd-bottom">
            <Bar value={count} max={target} />
            <b className="text-xs tabular-nums">
              {count} de {target} {frequencyOf(h) === 'mensal' ? 'no mês' : 'na semana'}
            </b>
          </div>
        ) : (
          <div className="hd-week" role="img" aria-label={`Semana de ${h.name}: ${week.filter((x) => d.has(x)).length} de ${week.filter((x) => habitDueOn(h, x)).length} dias`}>
            {week.map((iso, i) => (
              <span key={iso} className={cn('hd-wday', d.has(iso) && 'is-on', !habitDueOn(h, iso) && 'is-off', iso === date && 'is-today')}>
                {LETTERS[i]}
              </span>
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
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
      <section className="card hb-today" aria-label={date === today ? 'Hábitos de hoje' : 'Hábitos do dia'}>
        <div className="hb-today-head">
          <h2 className="m-0">{date === today ? 'Hoje' : 'Neste dia'}</h2>
          <span className="hb-today-count">
            <b>{doneNow.length}</b> de {shown.length} feitos
          </span>
        </div>
        {shown.length > 0 && (
          <div className="hb-strip" role="group" aria-label="Faixa do dia">
            {shown.map((h) => {
              const isDone = done.get(h.id)!.has(date)
              return (
                <button key={h.id} type="button" role="checkbox" aria-checked={isDone} aria-label={`Faixa: ${h.name}`} disabled={future} className={cn('hb-chip', isDone && 'is-on')} style={pillarStyle(h.pillar)} onClick={() => onToggle(h, date, !isDone)}>
                  {h.name}
                </button>
              )
            })}
          </div>
        )}
        <p className="m-0 text-sm text-muted">
          {shown.length === 0 ? 'Nenhum hábito para este dia.' : doneNow.length === shown.length ? 'Tudo feito. Que dia!' : `Faltam: ${shown.filter((h) => !done.get(h.id)!.has(date)).map((h) => h.name).join(', ')}.`}
        </p>
        {future && <p className="m-0 text-sm text-muted">Dia que ainda não chegou: dá para ver, mas o check fica para o dia.</p>}
      </section>
      {[
        { label: 'Diários', list: daily },
        { label: date === today ? 'Semanais e mensais de hoje' : 'Semanais e mensais deste dia', list: others },
      ].map((g, gi) =>
        g.list.length || gi === 0 ? (
          <section key={g.label} className="flex flex-col gap-2">
            <h2 className="routine-sub m-0">{g.label}</h2>
            <div className="hd-grid">
              {g.list.map(card)}
              {gi === 0 && !g.list.length && <p className="m-0 text-sm text-muted">Nenhum hábito diário neste dia.</p>}
            </div>
          </section>
        ) : null,
      )}
      {onNew && (
        <button type="button" className="hd-new" onClick={onNew}>
          <Plus className="h-4 w-4" /> Novo hábito
        </button>
      )}
    </div>
  )
}

/* ---------------- Semanal ---------------- */

/** Semanal: a grade da Mensal com os 7 dias; os mensais ganham um calendário do mês para marcar. */
export function WeekHabits({ habits, logs, today, date, onDate, onToggle, onEdit }: HabitViewProps) {
  const done = useDone(logs, habits)
  const start = weekStartOf(date)
  const end = addDaysISO(start, 6)
  const days = daysBetween(start, end)
  const monthly = habits.filter((h) => frequencyOf(h) === 'mensal')
  const reorder = useDragReorder('habits', habits)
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
      {GROUPS.filter((g) => g.f !== 'mensal').map((g) => {
        const list = habits.filter((h) => frequencyOf(h) === g.f)
        if (!list.length) return null
        return (
          <section key={g.f} className="card" aria-label={`Hábitos ${g.label.toLowerCase()} da semana de ${short(start)} a ${short(end)}`}>
            <header className="card-head">
              <h2 className="card-title">{g.label}</h2>
            </header>
            <div className="flex flex-col gap-1.5" {...reorder.listProps}>
              {list.map((h) => {
                const d = done.get(h.id)!
                const flex = isFlexible(h)
                const count = countDone(d, start, end)
                const expected = flex ? targetOf(h) : completion(h, d, start, end, today).expected
                const rp = reorder.rowProps(h.id)
                return (
                  <div key={h.id} data-reorder-id={rp['data-reorder-id']} className={cn('h-row h-week-row', rp.className)} style={pillarStyle(h.pillar)}>
                    <span className="h-name flex min-w-0 items-start gap-1">
                      <DragHandle {...reorder.handleProps(h.id, h.name)} />
                      <span className="flex min-w-0 flex-col">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <button type="button" className="pend-title text-left" onClick={() => onEdit(h)}>
                            {h.name}
                          </button>
                          <ItemPencil item={{ kind: 'habit', id: h.id, title: h.name }} />
                        </span>
                        <span className="text-xs text-muted">
                          {h.pillar ? `${PILLARS[h.pillar].name} · ` : ''}
                          {flex ? describeHabit(h) : `${describeHabit(h)} · ${streakLabel(streakOf(h, d, today))}`}
                        </span>
                      </span>
                    </span>
                    <span className="h-week-bar">
                      <Bar value={count} max={expected} />
                      <b className="text-xs tabular-nums">
                        {count}/{expected} na semana
                      </b>
                    </span>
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
                            className={cn('h-day', isDone && 'is-on', !due && !isDone && 'is-off', iso === today && 'is-today')}
                            aria-label={`${h.name}, ${WD[i]} ${Number(iso.slice(8))}: ${iso > today ? 'ainda não chegou' : isDone ? 'feito' : due ? 'não feito' : 'não é dia'}`}
                            title={`${WD[i]} ${Number(iso.slice(8))}`}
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
      {monthly.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="routine-sub m-0">Mensais · calendário do mês para marcar</h2>
          <div className="hm-grid">
            {monthly.map((h) => (
              <MiniMonth key={h.id} h={h} done={done.get(h.id)!} date={date} today={today} onToggle={onToggle} onEdit={onEdit} />
            ))}
          </div>
        </section>
      )}
      <p className="m-0 text-xs text-muted">Toque numa bolinha para marcar ou desmarcar. Bolinhas apagadas não são dias do hábito; os dias que ainda não chegaram ficam bloqueados.</p>
    </div>
  )
}

/** Hábito mensal: um mini calendário do mês, com a barra de quanto falta. */
function MiniMonth({ h, done, date, today, onToggle, onEdit }: { h: Habit; done: Set<string>; date: string; today: string; onToggle: HabitViewProps['onToggle']; onEdit: (h: Habit) => void }) {
  const first = monthStartOf(date)
  const days = daysBetween(first, monthEndOf(date))
  const lead = new Date(`${first}T12:00:00Z`).getUTCDay()
  const flex = isFlexible(h)
  const count = countDone(done, first, monthEndOf(date))
  const target = targetOf(h)
  return (
    <div className="hm-card" style={pillarStyle(h.pillar)}>
      <div className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-center gap-1.5">
            <button type="button" className="pend-title text-left" onClick={() => onEdit(h)}>
              {h.name}
            </button>
            <ItemPencil item={{ kind: 'habit', id: h.id, title: h.name }} />
          </span>
          <HabitChips habit={h} />
        </span>
        <b className="text-xs tabular-nums">
          {count}/{target}
        </b>
      </div>
      <Bar value={count} max={target} />
      <div className="hm-cal" role="group" aria-label={`Dias de ${h.name} em ${monthFmt.format(noon(first))}`}>
        {LETTERS.map((l, i) => (
          <span key={i} className="hm-head" aria-hidden="true">
            {l}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`v${i}`} aria-hidden="true" />
        ))}
        {days.map((iso) => {
          const isDone = done.has(iso)
          const due = flex || habitDueOn(h, iso)
          return (
            <button
              key={iso}
              type="button"
              role="checkbox"
              aria-checked={isDone}
              disabled={iso > today}
              aria-label={`${h.name}, dia ${Number(iso.slice(8))}: ${isDone ? 'feito' : 'não feito'}`}
              className={cn('hm-day', isDone && 'is-on', !due && !isDone && 'is-off', iso === today && 'is-today')}
              onClick={() => onToggle(h, iso, !isDone)}
            >
              {Number(iso.slice(8))}
            </button>
          )
        })}
      </div>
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
                          <span className="flex min-w-0 items-center gap-1.5">
                            <button type="button" className="pend-title truncate text-xs" onClick={() => onEdit(h)}>
                              {h.name}
                            </button>
                            <ItemPencil item={{ kind: 'habit', id: h.id, title: h.name }} />
                          </span>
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
