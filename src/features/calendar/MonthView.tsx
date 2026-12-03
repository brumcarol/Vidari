import { useMemo } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { calendarItemsOn, type CalendarData, type CalendarItem } from '@/domain/calendar'
import { Checkbox } from '@/design-system/components'
import { monthEndOf, monthStartOf } from '@/domain/habits'
import { addDaysISO, formatTime, toISODateInTZ, weekdayOfISO } from '@/lib/format'
import { moonDay, phaseStartsBetween, principalPhasesBetween } from '@/lib/moon'
import { cn } from '@/lib/cn'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { capitalize, longDayFmt, monthFmt, MoonMark, noon, pillarStyle } from './shared'

const WEEK = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const MAX_ITEMS = 3
const shortDay = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'UTC',
})

/**
 * Visão mensal: os compromissos e tarefas marcados para o mensal, a Lua de cada dia
 * (anel e nome no dia exato das 4 fases principais), check em cada item e, ao tocar, a mini página do dia ou do item.
 */
export function MonthView({
  data,
  date,
  today,
  onDate,
  onOpenDay,
  onOpenMoon,
  onToggle,
  onOpenItem,
}: {
  data: CalendarData
  date: string
  today: string
  onDate: (iso: string) => void
  onOpenDay: (iso: string) => void
  onOpenMoon: (at: Date) => void
  onToggle: (item: CalendarItem, date: string, done: boolean) => void
  onOpenItem: (item: CalendarItem, date: string) => void
}) {
  const first = monthStartOf(date)
  const last = monthEndOf(date)
  const gridStart = addDaysISO(first, -weekdayOfISO(first))
  const weeks = Math.ceil((weekdayOfISO(first) + Number(last.slice(8))) / 7)
  const exact = useMemo(() => principalPhasesBetween(first, last, toISODateInTZ), [first, last])
  const starts = useMemo(() => phaseStartsBetween(first, last), [first, last])
  const days = useMemo(
    () =>
      Array.from({ length: weeks * 7 }, (_, i) => {
        const iso = addDaysISO(gridStart, i)
        const inMonth = iso >= first && iso <= last
        return {
          iso,
          inMonth,
          moon: moonDay(iso, exact),
          items: inMonth ? calendarItemsOn(data, iso, 'mes') : [],
        }
      }),
    [weeks, gridStart, first, last, exact, data],
  )
  const shift = (delta: number) => {
    const [y, m] = first.split('-').map(Number) as [number, number]
    const d = new Date(Date.UTC(y, m - 1 + delta, 1))
    onDate(d.toISOString().slice(0, 10))
  }

  return (
    <div className="cal-layout">
      <section className="card min-w-0">
        <div className="cal-nav">
          <button type="button" className="icon-btn" onClick={() => shift(-1)} aria-label="Mês anterior">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <h2 className="cal-title" aria-live="polite">
            {capitalize(monthFmt.format(noon(first)))}
          </h2>
          <button type="button" className="icon-btn" onClick={() => shift(1)} aria-label="Próximo mês">
            <ChevronRight className="h-5 w-5" />
          </button>
          {(today < first || today > last) && (
            <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => onDate(today)}>
              Hoje
            </button>
          )}
        </div>
        <div className="month-grid" role="grid" aria-label="Dias do mês">
          {WEEK.map((w) => (
            <span key={w} className="month-head" role="columnheader">
              {w}
            </span>
          ))}
          {days.map(({ iso, inMonth, moon, items }) => (
            <div key={iso} className={cn('month-cell', !inMonth && 'is-out', iso === today && 'is-today')} role="gridcell">
              <button
                type="button"
                className="month-day"
                onClick={() => onOpenDay(iso)}
                aria-label={`${capitalize(longDayFmt.format(noon(iso)))}${items.length ? `, ${items.length} ${items.length === 1 ? 'item' : 'itens'}` : ''}${moon.exact ? `, ${moon.exact.name} às ${formatTime(moon.exact.at)}` : ''}. Abrir o dia`}
              >
                <span className="month-num" aria-current={iso === today ? 'date' : undefined}>
                  {Number(iso.slice(8))}
                </span>
              </button>
              <span className="month-moon">
                <MoonMark moon={moon} onOpen={() => onOpenMoon(moon.exact?.at ?? new Date(iso + 'T12:00:00-03:00'))} />
              </span>
              {inMonth && moon.exact && (
                <span className="phase-start">
                  {moon.exact.name} · {formatTime(moon.exact.at)}
                </span>
              )}
              {items.length > 0 && (
                <span className="month-items">
                  {items.slice(0, MAX_ITEMS).map((i) => (
                    <span key={i.key} className={cn('month-item', i.done && 'is-done')} style={pillarStyle(i.pillar)}>
                      <Checkbox checked={i.done} onChange={(v) => onToggle(i, iso, v)} label={`Concluir: ${i.title}`} />
                      <button type="button" className="month-item-title" onClick={() => onOpenItem(i, iso)}>
                        {i.start && <b>{i.start} </b>}
                        {i.title}
                      </button>
                    </span>
                  ))}
                  {items.length > MAX_ITEMS && <span className="month-more">+{items.length - MAX_ITEMS} mais</span>}
                </span>
              )}
              {items.length > 0 && (
                <span className="month-dots" aria-hidden="true">
                  {items.slice(0, 4).map((i) => (
                    <i key={i.key} style={pillarStyle(i.pillar)} />
                  ))}
                </span>
              )}
            </div>
          ))}
        </div>
      </section>
      <aside className="flex min-w-0 flex-col gap-5">
        <section className="card">
          <header className="card-head">
            <h2 className="card-title">Fases da Lua no mês</h2>
          </header>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
            {starts.map((s, i) => {
              const m = moonDay(s.date)
              const until = starts[i + 1]?.date ?? addDaysISO(last, 1)
              const ex = [...exact.entries()].find(([d, v]) => v.name === s.name && d >= s.date && d < until)
              return (
                <li key={s.date} className="phase-row">
                  <MoonPhaseIcon phase={m.phase} className="h-4 w-4 shrink-0" />
                  <b className="tabular-nums">{s.date.slice(8)}</b>
                  <span className="flex-1">{s.name}</span>
                  {ex && (
                    <span className="text-xs text-muted">
                      exata dia {Number(ex[0].slice(8))}, {formatTime(ex[1].at)}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
          <p className="mb-0 mt-2 text-xs text-muted">
            No dia exato de cada fase principal, a Lua ganha um anel dourado, com o nome e o horário. Passe o mouse sobre a Lua de qualquer dia para ver a fase; toque nela para os detalhes.
          </p>
        </section>
        <Legend />
        <p className="m-0 text-xs text-muted">
          Aparecem aqui os compromissos e tarefas marcados para a visão mensal. Toque no espaço vazio de um dia para abrir a mini página dele; num item, para abrir a mini página do item. Mês exibido:{' '}
          {shortDay.format(noon(first))} a {shortDay.format(noon(last))}.
        </p>
      </aside>
    </div>
  )
}

export function Legend() {
  const items: [string, string | null][] = [
    ['Finanças', 'financas'],
    ['Estudos', 'estudos'],
    ['Espiritualidade', 'espiritualidade'],
    ['Saúde', 'saude'],
    ['Beleza', 'beleza'],
    ['Sem pilar', null],
  ]
  return (
    <section className="card">
      <header className="card-head">
        <h2 className="card-title">Cores dos pilares</h2>
      </header>
      <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs font-semibold">
        {items.map(([label, key]) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <i className="legend-dot" style={pillarStyle(key as never)} />
            {label}
          </span>
        ))}
      </div>
    </section>
  )
}
