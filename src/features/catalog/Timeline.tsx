import { useMemo } from 'react'
import { Checkbox } from '@/design-system/components'
import type { CalendarItem } from '@/domain/calendar'
import { layoutDay, toMinutes } from '@/domain/calendar'
import { weekStartOf } from '@/domain/habits'
import { LOCALE } from '@/config/locale'
import { addDaysISO, weekdayOfISO, formatHM } from '@/lib/format'
import { cn } from '@/lib/cn'
import { itemStyle, WEEKDAY_NAMES } from '../calendar/shared'
import { Nav } from '../habits/views'
import { rangeLabel } from './shared'
import { ItemPencil } from '../calendar/ItemPencil'

/** rem por hora, largura mínima da barra (para o nome caber) e altura de cada faixa */
const HOUR_REM = 5
const MIN_REM = 8.5
const MIN_MINUTES = (MIN_REM / HOUR_REM) * 60
const LANE = 1.9

/**
 * Linha do tempo: a semana em faixas horizontais.
 * Cada dia é uma linha; cada coisa com horário vira uma barra com o nome e o quadradinho, do tamanho que dura (no mínimo o do nome).
 * O que se sobrepõe fica em faixas diferentes, uma embaixo da outra.
 */
export function TimelineView({
  itemsOn,
  date,
  today,
  onDate,
  onOpenItem,
  onOpenDay,
  onToggle,
  empty = 'Nada com horário nesta semana.',
}: {
  itemsOn: (iso: string) => CalendarItem[]
  date: string
  today: string
  onDate: (iso: string) => void
  onOpenItem: (item: CalendarItem, iso: string) => void
  onOpenDay?: (iso: string) => void
  onToggle?: (item: CalendarItem, iso: string, done: boolean) => void
  empty?: string
}) {
  const start = weekStartOf(date)
  const end = addDaysISO(start, 6)
  const rows = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const iso = addDaysISO(start, i)
        const items = itemsOn(iso)
        // cada barra tem largura mínima para o nome caber; as faixas contam esse tamanho para não encavalar
        const ends: number[] = []
        const timed = layoutDay(items).map((t) => {
          const vEnd = Math.max(t.end, t.start + MIN_MINUTES)
          let lane = ends.findIndex((e) => e <= t.start)
          if (lane === -1) lane = ends.length
          ends[lane] = vEnd
          return { ...t, lane }
        })
        return { iso, timed, untimed: items.filter((it) => !it.start), lanes: Math.max(1, ends.length) }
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
        <div className="wl" style={{ minWidth: `${6 + (span / 60) * HOUR_REM}rem` }} role="table" aria-label={`Linha do tempo de ${rangeLabel(start, end)}`}>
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
                <div className="wl-track" role="cell" style={{ height: `${lanes * LANE + 0.4}rem` }}>
                  {hours.map((h) => (
                    <i key={h} className="wl-grid" style={{ left: pos(h * 60) }} aria-hidden="true" />
                  ))}
                  {iso === today && <NowLine pos={pos} from={from} to={to} />}
                  {timed.map((t) => (
                    <div
                      key={t.item.key}
                      className={cn('wl-bar', t.item.done && 'is-done', t.conflict && 'is-conflict')}
                      style={{ ...itemStyle(t.item), left: pos(t.start), width: `max(${((t.end - t.start) / span) * 100}%, ${MIN_REM}rem)`, top: `${t.lane * LANE + 0.2}rem` }}
                      title={`${formatHM(t.item.start)}${t.item.end ? `–${formatHM(t.item.end)}` : ''} · ${t.item.title} · ${t.item.origin}`}
                    >
                      {t.item.checkable && onToggle && <Checkbox checked={t.item.done} onChange={(v) => onToggle(t.item, iso, v)} label={`Concluir: ${t.item.title}`} />}
                      <button type="button" className="wl-bar-title" onClick={() => onOpenItem(t.item, iso)}>
                        <small>{formatHM(t.item.start)}</small> {t.item.title}
                      </button>
                      <ItemPencil item={t.item} date={iso} className="pencil-hover" />
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      {all.length === 0 && <p className="m-0 mt-2 text-sm text-muted">{empty}</p>}
      <p className="mb-0 mt-2 text-xs text-muted">Cada barra começa no horário e tem o tamanho que dura (as curtas ficam do tamanho do nome). Barras com borda tracejada se sobrepõem no horário.</p>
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
