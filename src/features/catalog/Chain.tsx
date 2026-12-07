import { useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { chainCells, currentChain, longestChain } from '@/domain/catalog'
import { daysBetween } from '@/domain/habits'
import type { PillarKey } from '@/domain/pillars'
import { addDaysISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { pillarStyle } from '../calendar/shared'
import { Nav } from '../habits/views'
import { rangeLabel, scrollToEnd, shortDay } from './shared'
import { EditPencil } from '../common/EditPencil'

export interface ChainRow {
  id: string
  name: string
  sub: string
  pillar: PillarKey | null
  isDone: (iso: string) => boolean
  isDue: (iso: string) => boolean
  /** texto pronto da sequência (ex.: hábitos de "X vezes por semana", que contam semanas) */
  streak?: string
}

const SPAN = 21

/**
 * Corrente ("não quebre a corrente"): os dias seguidos feitos viram elos ligados.
 * Os dias que não são do item aparecem apagados e não quebram a corrente.
 */
export function ChainView({ rows, today, onToggle, onOpen, onEdit }: { rows: ChainRow[]; today: string; onToggle: (id: string, iso: string, done: boolean) => void; onOpen: (id: string) => void; onEdit?: (id: string) => void }) {
  const [end, setEnd] = useState(today)
  const start = addDaysISO(end, -(SPAN - 1))
  const days = useMemo(() => daysBetween(start, end), [start, end])
  return (
    <section className="card min-w-0">
      <Nav
        label={rangeLabel(start, end)}
        onPrev={() => setEnd(addDaysISO(end, -SPAN))}
        onNext={() => setEnd(addDaysISO(end, SPAN))}
        prevLabel="Dias anteriores"
        nextLabel="Próximos dias"
        extra={
          end !== today && (
            <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => setEnd(today)}>
              Até hoje
            </button>
          )
        }
      />
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {rows.map((r) => {
          // a sequência atual olha para trás a partir de hoje, num período maior que o mostrado
          const history = r.streak ? [] : chainCells(daysBetween(addDaysISO(today, -365), today), today, r.isDone, r.isDue)
          const cells = chainCells(days, today, r.isDone, r.isDue)
          const now = currentChain(history, today)
          const best = longestChain(history)
          return (
            <li key={r.id} className="chain-row" style={pillarStyle(r.pillar)}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="flex min-w-0 flex-col">
                  <span className="flex items-center gap-1.5">
                    <button type="button" className="pend-title text-left" onClick={() => onOpen(r.id)}>
                      {r.name}
                    </button>
                    {onEdit && <EditPencil title={r.name} onClick={() => onEdit(r.id)} />}
                  </span>
                  <span className="text-xs text-muted">{r.sub}</span>
                </span>
                {r.streak ? (
                  <span className="text-xs text-muted">{r.streak}</span>
                ) : (
                  <span className="text-xs text-muted">
                    <b className="text-sm text-ink">{now}</b> {now === 1 ? 'dia seguido' : 'dias seguidos'} · recorde {best}
                  </span>
                )}
              </div>
              <div className="chain" ref={scrollToEnd} role="group" aria-label={`Corrente de ${r.name}`}>
                {cells.map((c) => {
                  const label = `${r.name}, ${shortDay(c.iso)}: ${c.state === 'done' ? 'feito' : c.state === 'off' ? 'não é dia' : c.state === 'missed' ? 'não feito' : 'ainda não'}`
                  return (
                    <span key={c.iso} className={cn('chain-cell', c.link && 'has-link')}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={c.state === 'done'}
                        aria-label={label}
                        title={label}
                        disabled={c.iso > today}
                        className={cn('chain-ring', `is-${c.state}`, c.iso === today && 'is-today')}
                        onClick={() => onToggle(r.id, c.iso, c.state !== 'done')}
                      >
                        {c.state === 'done' && <Check className="h-3 w-3" />}
                      </button>
                      <span className="chain-day" aria-hidden="true">
                        {Number(c.iso.slice(8))}
                      </span>
                    </span>
                  )
                })}
              </div>
            </li>
          )
        })}
      </ul>
      <p className="mb-0 mt-3 text-xs text-muted">Toque num elo para marcar ou desmarcar o dia. Elos apagados são dias que não fazem parte do item e não quebram a corrente.</p>
    </section>
  )
}
