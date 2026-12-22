import { DragHandle, useDragReorder } from '../common/Reorder'
import { createContext, useContext, useMemo, type ReactNode } from 'react'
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

/** A busca da página, que fica na mesma linha da data (Diária, Semanal e Mensal; 22/12). */
export const NavSearch = createContext<ReactNode>(null)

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
      <NavSearchSlot />
    </div>
  )
}
function NavSearchSlot() {
  const search = useContext(NavSearch)
  return search ? <div className="cal-nav-search">{search}</div> : null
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
  const reorder = useDragReorder('habits', habits)

  const card = (h: Habit) => {
    const d = done.get(h.id)!
    const isDone = d.has(date)
    const flex = isFlexible(h)
    const p = periodOf(h, date)
    const count = countDone(d, p.from, p.to)
    const target = targetOf(h)
    const rp = reorder.rowProps(h.id)
    return (
      <div key={h.id} data-reorder-id={rp['data-reorder-id']} className={cn('hd-card', isDone && 'is-done', rp.className)} style={pillarStyle(h.pillar)}>
        <DragHandle {...reorder.handleProps(h.id, h.name)} className="hd-drag" />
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
            <div className="hd-grid" {...reorder.gridProps}>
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

/** Semanal: a mesma grade da Mensal (quadradinhos, legenda e total), com os 7 dias da semana. */
export function WeekHabits({ habits, logs, today, date, onDate, onToggle, onEdit }: HabitViewProps) {
  const done = useDone(logs, habits)
  const start = weekStartOf(date)
  const end = addDaysISO(start, 6)
  const days = daysBetween(start, end)
  const total = (h: Habit, d: Set<string>) => {
    if (!isFlexible(h)) {
      const c = completion(h, d, start, end, today)
      return c.expected ? { text: `${c.done}/${c.expected}`, title: `${c.done} de ${c.expected} dias do hábito nesta semana` } : { text: '—', title: 'Nenhum dia deste hábito nesta semana' }
    }
    const month = frequencyOf(h) === 'mensal'
    const n = month ? countDone(d, monthStartOf(start), monthEndOf(start)) : countDone(d, start, end)
    return { text: `${n}/${targetOf(h)}`, title: `${n} de ${targetOf(h)} ${month ? 'no mês' : 'na semana'}` }
  }
  return (
    <div className="flex flex-col gap-4">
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
      <HabitGrid week habits={habits} done={done} days={days} today={today} label={`Hábitos da semana de ${short(start)} a ${short(end)}`} total={total} onToggle={onToggle} onEdit={onEdit} />
      <p className="m-0 text-xs text-muted">Cada bolinha é um dia: toque para marcar ou desmarcar (o pontinho é dia que não é do hábito). O anel = feitos / dias do hábito na semana (nos de “X vezes”, quantas vezes na semana; nos mensais, no mês). Segure os pontinhos ao lado do nome para mudar a ordem.</p>
    </div>
  )
}

/** A grade de hábitos da Semanal e da Mensal: um quadradinho por dia, agrupada por frequência, com ⋮⋮ para mudar a ordem. */
function HabitGrid({ habits, done, days, today, label, week, total, onToggle, onEdit }: { habits: Habit[]; done: Map<string, Set<string>>; days: string[]; today: string; label: string; week?: boolean; total: (h: Habit, d: Set<string>) => { text: string; title?: string }; onToggle: HabitViewProps['onToggle']; onEdit: (h: Habit) => void }) {
  const reorder = useDragReorder('habits', habits)
  const cols = week ? undefined : `minmax(10.5rem, 15rem) repeat(${days.length}, minmax(1.15rem, 1fr)) 3.2rem`
  const dayName = (iso: string) => (week ? `${WD[new Date(`${iso}T12:00:00Z`).getUTCDay()]} ${Number(iso.slice(8))}` : `dia ${Number(iso.slice(8))}`)
  return (
    <section className={cn('card min-w-0', week && 'hg-week')}>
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
      <div className={cn('overflow-x-auto', week && 'hg-wrap')}>
        <div className={cn('m-grid', week && 'is-week')} style={{ gridTemplateColumns: cols }} role="table" aria-label={label} {...reorder.listProps}>
          <span />
          {days.map((iso) => (
            <span key={iso} className={cn('m-head', iso === today && 'is-today')} title={dayName(iso)}>
              {week ? (
                <>
                  <span aria-hidden="true">{LETTERS[new Date(`${iso}T12:00:00Z`).getUTCDay()]}</span>
                  <b>{Number(iso.slice(8))}</b>
                </>
              ) : (
                Number(iso.slice(8))
              )}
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
                  const t = total(h, d)
                  const rp = reorder.rowProps(h.id)
                  return (
                    <div key={h.id} className="contents" role="row" aria-label={`Dias de ${h.name}`}>
                      <span data-reorder-id={rp['data-reorder-id']} className={cn('m-name has-handle', rp.className)} style={pillarStyle(h.pillar)}>
                        <DragHandle {...reorder.handleProps(h.id, h.name)} />
                        <span className="flex min-w-0 flex-col">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <button type="button" className={cn('pend-title truncate text-left', week ? 'text-sm' : 'text-xs')} onClick={() => onEdit(h)}>
                              {h.name}
                            </button>
                            <ItemPencil item={{ kind: 'habit', id: h.id, title: h.name }} />
                          </span>
                          <span className="truncate text-[0.625rem] text-muted">{week && !flex ? `${describeHabit(h)} · ${streakLabel(streakOf(h, d, today))}` : describeHabit(h)}</span>
                        </span>
                      </span>
                      {days.map((iso) => {
                        const due = flex || habitDueOn(h, iso)
                        const isDone = d.has(iso)
                        const state = iso > today && !isDone ? 'ainda não chegou' : isDone ? 'feito' : due ? 'não feito' : 'não é dia'
                        return (
                          <button
                            key={iso}
                            type="button"
                            role="checkbox"
                            aria-checked={isDone}
                            disabled={iso > today}
                            title={`${h.name} · ${Number(iso.slice(8))}/${iso.slice(5, 7)} · ${state}`}
                            aria-label={`${h.name}, ${dayName(iso)}: ${state}`}
                            className={cn('m-cell', isDone && 'is-on', !due && !isDone && 'is-off', iso > today && 'is-future', iso === today && 'is-today')}
                            style={pillarStyle(h.pillar)}
                            onClick={() => onToggle(h, iso, !isDone)}
                          >
                            {week && isDone && <Check aria-hidden />}
                          </button>
                        )
                      })}
                      {week ? (
                        <b className="hg-ring" title={t.title} style={{ ...pillarStyle(h.pillar), '--pct': `${ringPct(t.text)}%` } as React.CSSProperties}>
                          <span>{t.text}</span>
                        </b>
                      ) : (
                        <b className="text-right text-xs tabular-nums" title={t.title}>
                          {t.text}
                        </b>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/** “2/3” → 67 (o anel do total na Semanal). */
const ringPct = (text: string) => {
  const [a, b] = text.split('/').map(Number)
  return a != null && b ? Math.min(100, Math.round((a / b) * 100)) : 0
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
  const total = (h: Habit, d: Set<string>) => {
    if (isFlexible(h)) return { text: `${countDone(d, first, last)}`, title: `Meta: ${describeHabit(h)}` }
    const c = completion(h, d, first, last, today)
    return { text: `${c.done}/${c.expected}` }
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
      <HabitGrid habits={habits} done={done} days={days} today={today} label={`Hábitos de ${monthFmt.format(noon(first))}`} total={total} onToggle={onToggle} onEdit={onEdit} />
      <p className="m-0 text-xs text-muted">Cada bolinha é um dia: toque para marcar ou desmarcar (o pontinho é dia que não é do hábito). O anel = feitos / dias do hábito até hoje (nos de “X vezes”, quantas vezes no mês). Segure os pontinhos ao lado do nome para mudar a ordem.</p>
    </div>
  )
}

/** Pilares dos hábitos mostrados, na ordem dos pilares (sem pilar por último). */
function legendPillars(habits: Habit[]): (PillarKey | null)[] {
  const used = new Set(habits.map((h) => h.pillar ?? null))
  return [...PILLAR_KEYS.filter((k) => used.has(k)), ...(used.has(null) ? [null] : [])]
}
