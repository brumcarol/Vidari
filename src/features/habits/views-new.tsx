import { useMemo } from 'react'
import { Check, Plus } from 'lucide-react'
import type { Habit, HabitFrequency } from '@/domain/entities'
import { completion, countDone, daysBetween, describeHabit, doneDates, frequencyOf, habitDueOn, isFlexible, monthEndOf, monthStartOf, periodOf, streakLabel, streakOf, targetOf, weekStartOf } from '@/domain/habits'
import { addDaysISO, dateShort } from '@/lib/format'
import { cn } from '@/lib/cn'
import { capitalize, longDayFmt, monthFmt, noon, pillarStyle } from '../calendar/shared'
import { ItemPencil } from '../calendar/ItemPencil'
import { HabitChips } from '../common/EditChips'
import { DragHandle, useDragReorder } from '../common/Reorder'
import { HabitIcon } from './HabitIcon'
import { Nav, type HabitViewProps } from './views'

/** O jeito novo da Diária, Semanal e Mensal (22/12, prévia aprovada). O de antes continua em views.tsx: “Clássico”, no olho. */

const LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const WD = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const GROUPS: { f: HabitFrequency; label: string }[] = [
  { f: 'diario', label: 'Diários' },
  { f: 'semanal', label: 'Semanais' },
  { f: 'mensal', label: 'Mensais' },
]
const useDone = ({ logs, habits }: Pick<HabitViewProps, 'logs' | 'habits'>) => useMemo(() => new Map(habits.map((h) => [h.id, doneDates(logs, h.id)])), [logs, habits])
const wdOf = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay()
const dayNum = (iso: string) => Number(iso.slice(8))
const stateOf = (h: Habit, iso: string, d: Set<string>, today: string) => (iso > today && !d.has(iso) ? 'ainda não chegou' : d.has(iso) ? 'feito' : isFlexible(h) || habitDueOn(h, iso) ? 'não feito' : 'não é dia')

function BackButton({ show, label, onClick }: { show: boolean; label: string; onClick: () => void }) {
  return show ? (
    <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={onClick}>
      {label}
    </button>
  ) : null
}

function HabitName({ h, onEdit, sub }: { h: Habit; onEdit: (h: Habit) => void; sub?: string }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="flex min-w-0 items-center gap-1.5">
        <button type="button" className="pend-title min-w-0 text-left" onClick={() => onEdit(h)}>
          {h.name}
        </button>
        <ItemPencil item={{ kind: 'habit', id: h.id, title: h.name }} />
      </span>
      {sub && <span className="text-xs text-muted">{sub}</span>}
    </span>
  )
}

/* ---------------- Diária: bolinhas grandes com o desenho do hábito (23/12) ---------------- */

export function DayLines(props: HabitViewProps) {
  const { habits, today, date, onDate, onToggle, onEdit, onNew } = props
  const done = useDone(props)
  const future = date > today
  const reorder = useDragReorder('habits', habits)
  const shown = habits.filter((h) => isFlexible(h) || habitDueOn(h, date))
  const doneN = shown.filter((h) => done.get(h.id)!.has(date)).length
  const last = daysBetween(addDaysISO(date, -6), date)
  const row = (h: Habit) => {
    const d = done.get(h.id)!
    const isDone = d.has(date)
    const p = periodOf(h, date)
    const count = countDone(d, p.from, p.to)
    const target = targetOf(h)
    const rp = reorder.rowProps(h.id)
    return (
      <li key={h.id} data-reorder-id={rp['data-reorder-id']} className={cn('hl-row', isDone && 'is-done', rp.className)} style={pillarStyle(h.pillar)}>
        <button type="button" role="checkbox" aria-checked={isDone} aria-label={`Feito: ${h.name}`} disabled={future} className={cn('hl-check', isDone && 'is-on')} onClick={() => onToggle(h, date, !isDone)}>
          {isDone ? <Check aria-hidden /> : <HabitIcon habit={h} aria-hidden />}
        </button>
        <HabitName h={h} onEdit={onEdit} sub={[describeHabit(h), streakLabel(streakOf(h, d, today))].filter(Boolean).join(' · ')} />
        <span className="hl-dots" role="img" aria-label={`Últimos 7 dias: ${last.filter((x) => d.has(x)).length} feitos`}>
          {last.map((iso) => (
            <i key={iso} className={d.has(iso) ? 'is-on' : undefined} title={dateShort(iso)} />
          ))}
        </span>
        <span className="hl-end">
          <HabitChips habit={h} />
          {isFlexible(h) && (
            <b className="hl-count">
              {count} de {target}
            </b>
          )}
          <DragHandle {...reorder.handleProps(h.id, h.name)} />
        </span>
      </li>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <Nav label={capitalize(longDayFmt.format(noon(date)))} onPrev={() => onDate(addDaysISO(date, -1))} onNext={() => onDate(addDaysISO(date, 1))} prevLabel="Dia anterior" nextLabel="Próximo dia" extra={<BackButton show={date !== today} label="Hoje" onClick={() => onDate(today)} />} />
      <section aria-label={date === today ? 'Hábitos de hoje' : 'Hábitos do dia'}>
        <div className="hl-head">
          <h2 className="m-0">{date === today ? 'Hoje' : 'Neste dia'}</h2>
          <span className="hb-today-count">
            <b>{doneN}</b> de {shown.length} feitos
          </span>
        </div>
        {!shown.length && <p className="m-0 text-sm text-muted">Nenhum hábito para este dia.</p>}
        <div className="flex flex-col gap-4">
          {GROUPS.map((g) => {
            const list = shown.filter((h) => frequencyOf(h) === g.f)
            return list.length ? (
              <div key={g.f}>
                <h3 className="routine-sub m-0">{g.label}</h3>
                <ul className="hl-list hl-orbs" {...reorder.gridProps}>{list.map(row)}</ul>
              </div>
            ) : null
          })}
        </div>
        {future && <p className="m-0 mt-2 text-sm text-muted">Dia que ainda não chegou: dá para ver, mas o check fica para o dia.</p>}
        {onNew && (
          <button type="button" className="text-add mt-2" onClick={onNew}>
            <Plus aria-hidden /> Novo hábito
          </button>
        )}
      </section>
    </div>
  )
}

/* ---------------- Semanal: as letras dos dias em bolinhas ---------------- */

export function WeekLetters(props: HabitViewProps) {
  const { habits, today, date, onDate, onToggle, onEdit } = props
  const done = useDone(props)
  const reorder = useDragReorder('habits', habits)
  const start = weekStartOf(date)
  const end = addDaysISO(start, 6)
  const days = daysBetween(start, end)
  const totalOf = (h: Habit, d: Set<string>) => {
    if (!isFlexible(h)) {
      const c = completion(h, d, start, end, today)
      return c.expected ? `${c.done}/${c.expected}` : '—'
    }
    const n = frequencyOf(h) === 'mensal' ? countDone(d, monthStartOf(start), monthEndOf(start)) : countDone(d, start, end)
    return `${n}/${targetOf(h)}`
  }
  return (
    <div className="flex flex-col gap-4">
      <Nav label={`${dateShort(start)} a ${dateShort(end)}`} onPrev={() => onDate(addDaysISO(start, -7))} onNext={() => onDate(addDaysISO(start, 7))} prevLabel="Semana anterior" nextLabel="Próxima semana" extra={<BackButton show={today < start || today > end} label="Esta semana" onClick={() => onDate(today)} />} />
      <section className="card min-w-0">
        <div className="hw-table" role="table" aria-label={`Hábitos da semana de ${dateShort(start)} a ${dateShort(end)}`} {...reorder.listProps}>
          {GROUPS.map((g) => {
            const list = habits.filter((h) => frequencyOf(h) === g.f)
            return list.length ? (
              <div key={g.f} className="hw-group">
                <h3 className="routine-sub m-0 mt-3 first:mt-0">{g.label}</h3>
                {list.map((h) => {
                  const d = done.get(h.id)!
                  const rp = reorder.rowProps(h.id)
                  return (
                    <div key={h.id} role="row" aria-label={`Dias de ${h.name}`} data-reorder-id={rp['data-reorder-id']} className={cn('hw-line', rp.className)} style={pillarStyle(h.pillar)}>
                      <span className="hw-line-name">
                        <DragHandle {...reorder.handleProps(h.id, h.name)} />
                        <HabitName h={h} onEdit={onEdit} sub={describeHabit(h)} />
                      </span>
                      <span className="hw-line-days">
                        {days.map((iso) => {
                          const st = stateOf(h, iso, d, today)
                          return (
                            <button key={iso} type="button" role="checkbox" aria-checked={d.has(iso)} disabled={iso > today} aria-label={`${h.name}, ${WD[wdOf(iso)]} ${dayNum(iso)}: ${st}`} title={`${h.name} · ${dateShort(iso)} · ${st}`} className={cn('hw-ball', d.has(iso) && 'is-on', st === 'não é dia' && 'is-off', iso === today && 'is-today')} onClick={() => onToggle(h, iso, !d.has(iso))}>
                              {LETTERS[wdOf(iso)]}
                            </button>
                          )
                        })}
                      </span>
                      <b className="hl-count">{totalOf(h, d)}</b>
                    </div>
                  )
                })}
              </div>
            ) : null
          })}
        </div>
      </section>
      <p className="m-0 text-xs text-muted">Toque na letra do dia para marcar ou desmarcar. Bolinha apagada = não é dia desse hábito.</p>
    </div>
  )
}

/* ---------------- Mensal: linhas contínuas em cima, calendários embaixo ---------------- */

export function MonthBoth(props: HabitViewProps) {
  const { habits, today, date, onDate, onToggle, onEdit } = props
  const done = useDone(props)
  const reorder = useDragReorder('habits', habits)
  const first = monthStartOf(date)
  const last = monthEndOf(date)
  const days = daysBetween(first, last)
  const name = monthFmt.format(noon(first))
  const shift = (d: number) => {
    const [y, m] = first.split('-').map(Number) as [number, number]
    onDate(new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 10))
  }
  const countOf = (h: Habit, d: Set<string>) => {
    if (isFlexible(h)) return String(countDone(d, first, last))
    const c = completion(h, d, first, last, today)
    return `${c.done}/${c.expected}`
  }
  return (
    <div className="flex flex-col gap-4">
      <Nav label={capitalize(name)} onPrev={() => shift(-1)} onNext={() => shift(1)} prevLabel="Mês anterior" nextLabel="Próximo mês" extra={<BackButton show={today < first || today > last} label="Este mês" onClick={() => onDate(today)} />} />
      <section className="card min-w-0">
        <div className="ml-scroll">
          <div className="ml-grid" role="table" aria-label={`Hábitos de ${name}`} style={{ '--days': days.length } as React.CSSProperties} {...reorder.listProps}>
            <div className="ml-line is-head" aria-hidden>
              <span />
              {days.map((iso) => (
                <span key={iso} className={cn('ml-num', iso === today && 'is-today')}>
                  {dayNum(iso)}
                </span>
              ))}
              <span />
            </div>
            {habits.map((h) => {
              const d = done.get(h.id)!
              const rp = reorder.rowProps(h.id)
              return (
                <div key={h.id} role="row" aria-label={`Dias de ${h.name}`} data-reorder-id={rp['data-reorder-id']} className={cn('ml-line', rp.className)} style={pillarStyle(h.pillar)}>
                  <span className="ml-name">
                    <DragHandle {...reorder.handleProps(h.id, h.name)} />
                    <i className="ml-dot" aria-hidden />
                    <HabitName h={h} onEdit={onEdit} />
                  </span>
                  {days.map((iso) => {
                    const on = d.has(iso)
                    const st = stateOf(h, iso, d, today)
                    return (
                      <button
                        key={iso}
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        disabled={iso > today}
                        aria-label={`${h.name}, dia ${dayNum(iso)}: ${st}`}
                        title={`${h.name} · ${dateShort(iso)} · ${st}`}
                        className={cn('ml-day', iso > today && 'is-future', on && 'is-on', st === 'não é dia' && 'is-off', on && iso !== first && d.has(addDaysISO(iso, -1)) && 'is-joined-l', on && iso !== last && d.has(addDaysISO(iso, 1)) && 'is-joined-r')}
                        onClick={() => onToggle(h, iso, !on)}
                      />
                    )
                  })}
                  <b className="hl-count">{countOf(h, d)}</b>
                </div>
              )
            })}
          </div>
        </div>
      </section>
      <h2 className="routine-sub m-0">Um calendário por hábito</h2>
      <div className="hm-grid">
        {habits.map((h) => {
          const d = done.get(h.id)!
          return (
            <section key={h.id} className="hc-card" style={pillarStyle(h.pillar)} aria-label={`Calendário de ${h.name}`}>
              <div className="flex items-start justify-between gap-2">
                <HabitName h={h} onEdit={onEdit} />
                <small className="hc-count">
                  {countDone(d, first, last)} {countDone(d, first, last) === 1 ? 'dia' : 'dias'}
                </small>
              </div>
              <div className="hm-cal">
                {LETTERS.map((l, i) => (
                  <span key={i} className="hm-head" aria-hidden>
                    {l}
                  </span>
                ))}
                {days.map((iso, i) => {
                  const on = d.has(iso)
                  const st = stateOf(h, iso, d, today)
                  return (
                    <button key={iso} type="button" role="checkbox" aria-checked={on} disabled={iso > today} aria-label={`Calendário: ${h.name}, dia ${dayNum(iso)}: ${st}`} className={cn('hm-day', on && 'is-on', st === 'não é dia' && 'is-off', iso === today && 'is-today')} style={i === 0 ? { gridColumnStart: wdOf(iso) + 1 } : undefined} onClick={() => onToggle(h, iso, !on)}>
                      {dayNum(iso)}
                    </button>
                  )
                })}
              </div>
              <span className="text-xs text-muted">{[describeHabit(h), streakLabel(streakOf(h, d, today))].filter(Boolean).join(' · ')}</span>
            </section>
          )
        })}
      </div>
      <p className="m-0 text-xs text-muted">Marcar um dia nas linhas marca também no calendário do hábito, e vice-versa.</p>
    </div>
  )
}
