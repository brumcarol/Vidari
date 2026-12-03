import { useMemo } from 'react'
import type { CalendarItem } from '@/domain/calendar'
import { layoutDay, toMinutes } from '@/domain/calendar'
import { weekStartOf } from '@/domain/habits'
import { LOCALE } from '@/config/locale'
import { addDaysISO, weekdayOfISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { pillarStyle, WEEKDAY_NAMES } from '../calendar/shared'
import { Nav } from '../habits/views'
import { rangeLabel } from './shared'

/**
 * Linha do tempo: a semana em faixas horizontais.
 * Cada dia é uma linha; cada coisa com horário vira uma barra do tamanho que dura.
 * O que se sobrepõe fica em faixas diferentes, uma embaixo da outra.
 */
export function TimelineView({
  itemsOn,
  date,
  today,
  onDate,
  onOpenItem,
  onOpenDay,
  empty = 'Nada com horário nesta semana.',
}: {
  itemsOn: (iso: string) => CalendarItem[]
  date: string
  today: string
  onDate: (iso: string) => void
  onOpenItem: (item: CalendarItem, iso: string) => void
  onOpenDay?: (iso: string) => void
  empty?: string
}) {
  const start = weekStartOf(date)
  const end = addDaysISO(start, 6)
  const rows = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const iso = addDaysISO(start, i)
        const items = itemsOn(iso)
        const timed = layoutDay(items)
        return { iso, timed, untimed: items.filter((it) => !it.start), lanes: Math.max(1, ...timed.map((t) => t.cols)) }
      }),
    [start, itemsOn],
  )
  // janela de horas: do primeiro ao último horário da semana (mínimo 8h–20h)
  const all = rows.flatMap((r) => r.timed)
  const from = Math.min(8 * 60, ...all.map((t) => Math.floor(t.start / 60) * 60))
  const to = Math.max(20 * 60, ...all.map((t) => Math.ceil(t.end / 60) * 60))
  const span = to - from
  const hours = Array.from({ length: span / 60 + 1 }, (_, i) => from / 60 + i)
  const pos = (min: number) => `${((min - from) / span) * 100}%`

  return (
    <section className="card min-w-0">
      <Nav
        label={rangeLabel(start, end)}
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
      <div className="wl-scroll">
        <div className="wl" style={{ minWidth: `${6 + (span / 60) * 4.2}rem` }} role="table" aria-label={`Linha do tempo de ${rangeLabel(start, end)}`}>
          <div className="wl-row wl-axis" role="row">
            <span role="columnheader" className="wl-day" />
            <div className="wl-track" role="columnheader" aria-label="Horas">
              {hours.map((h) => (
                <span key={h} className="wl-hour" style={{ left: pos(h * 60) }}>
                  {String(h).padStart(2, '0')}h
                </span>
              ))}
            </div>
          </div>
          {rows.map(({ iso, timed, untimed, lanes }) => {
            const wd = WEEKDAY_NAMES[weekdayOfISO(iso)]!
            return (
              <div key={iso} className={cn('wl-row', iso === today && 'is-today')} role="row">
                <div className="wl-day" role="rowheader">
                  {onOpenDay ? (
                    <button type="button" className="wl-day-btn" onClick={() => onOpenDay(iso)} aria-label={`Abrir ${wd}, dia ${Number(iso.slice(8))}`}>
                      <b>{wd.slice(0, 3)}</b> {Number(iso.slice(8))}
                    </button>
                  ) : (
                    <span>
                      <b>{wd.slice(0, 3)}</b> {Number(iso.slice(8))}
                    </span>
                  )}
                  {untimed.length > 0 && (
                    <span className="text-[0.625rem] text-muted" title={untimed.map((u) => u.title).join(', ')}>
                      +{untimed.length} sem horário
                    </span>
                  )}
                </div>
                <div className="wl-track" role="cell" style={{ height: `${lanes * 1.6 + 0.4}rem` }}>
                  {hours.map((h) => (
                    <i key={h} className="wl-grid" style={{ left: pos(h * 60) }} aria-hidden="true" />
                  ))}
                  {iso === today && <NowLine pos={pos} from={from} to={to} />}
                  {timed.map((t) => (
                    <button
                      key={t.item.key}
                      type="button"
                      className={cn('wl-bar', t.item.done && 'is-done', t.conflict && 'is-conflict')}
                      style={{ ...pillarStyle(t.item.pillar), left: pos(t.start), width: `${((t.end - t.start) / span) * 100}%`, top: `${t.col * 1.6 + 0.2}rem` }}
                      title={`${t.item.start}${t.item.end ? `–${t.item.end}` : ''} · ${t.item.title} · ${t.item.origin}`}
                      onClick={() => onOpenItem(t.item, iso)}
                    >
                      <span className="sr-only">{t.item.start}</span>
                      {t.item.title}
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      {all.length === 0 && <p className="m-0 mt-2 text-sm text-muted">{empty}</p>}
      <p className="mb-0 mt-2 text-xs text-muted">Cada barra começa no horário e tem o tamanho que dura (sem horário de fim, conta 30 min). Barras com borda tracejada se sobrepõem.</p>
    </section>
  )
}

function NowLine({ pos, from, to }: { pos: (m: number) => string; from: number; to: number }) {
  const d = new Date()
  const parts = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: LOCALE.timeZone }).format(d)
  const now = toMinutes(parts)
  if (now < from || now > to) return null
  return <i className="wl-now" style={{ left: pos(now) }} aria-hidden="true" />
}
