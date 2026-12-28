import { useMemo, useState, type CSSProperties } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { enqueue } from '@/data/write-queue'
import { toast } from '@/design-system/components/Toaster'
import { isLinkedKind, linkedRoute, type CalendarItem } from '@/domain/calendar'
import type { CollectionName } from '@/data/collections'
import { monthName } from '@/domain/favorites'
import { clashes, FULL_DAY, type PlanPeriod } from '@/domain/planning'
import { agendaOf, fullDay } from '@/domain/planning-rows'
import { cn } from '@/lib/cn'
import { formatHM, weekdayOfISO } from '@/lib/format'
import { ITEM_SLUG } from '../calendar/ItemDialog'
import { usePeek, type PeekKind } from '../item/peek'
import type { Planning } from './data'

const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const FIELD: Partial<Record<CalendarItem['kind'], [CollectionName, string]>> = { event: ['events', 'date'], task: ['tasks', 'dueDate'], care: ['health_items', 'date'], spirit: ['spirit_records', 'date'], shop: ['shop_lists', 'plannedFor'] }

/** A semana em calendário: tocar numa coisa abre o que dá para fazer com ela, ali embaixo. */
export function WeekGrid({ plan, period, month }: { plan: Planning; period: PlanPeriod; /** o mês planejado: os dias de fora ficam tracejados */ month?: string }) {
  const { d } = plan
  const [sel, setSel] = useState<string | null>(null)
  const peek = usePeek((s) => s.open)
  const navigate = useNavigate()
  const days = useMemo(() => agendaOf(d, period), [d, period])
  const hits = days.flatMap((x) => clashes(x.items).map((pair) => ({ iso: x.iso, pair })))
  const inClash = new Set(hits.flatMap((h) => h.pair.map((i) => `${h.iso}|${i.key}`)))
  const full = days.filter((x) => x.items.length >= FULL_DAY)
  const chosen = days.flatMap((x) => x.items.map((i) => ({ iso: x.iso, i }))).find((x) => `${x.iso}|${x.i.key}` === sel)
  const recOf = (i: CalendarItem) => {
    const f = FIELD[i.kind]
    return f ? ((d as unknown as Record<string, { id: string; recurrence?: string | null }[]>)[f[0]] ?? []).find((x) => x.id === i.id) : undefined
  }
  const canMove = (i: CalendarItem) => !!recOf(i) && !recOf(i)!.recurrence
  const move = (i: CalendarItem, from: string, to: string) => {
    const f = FIELD[i.kind]
    if (!f || !to || to === from) return
    enqueue(f[0], 'update', i.id, { [f[1]]: to })
    setSel(null)
    toast({ message: `${i.title}: agora é ${fullDay(to)}.`, action: { label: 'Desfazer', onClick: () => enqueue(f[0], 'update', i.id, { [f[1]]: from }) } })
  }
  const open = (i: CalendarItem, iso: string, edit?: boolean) => (isLinkedKind(i.kind) && i.kind !== 'care' ? void navigate(linkedRoute(i.kind, i.id) as never) : peek({ tipo: ITEM_SLUG[i.kind] as PeekKind, id: i.id, data: iso, edit }))
  return (
    <>
      {hits.map(({ iso, pair: [a, b] }) => (
        <div className="pl-note is-red" key={`${iso}${a.key}${b.key}`} role="status">
          <span className="pl-t">
            <b>{a.start === b.start ? `Dois itens no mesmo horário, ${fullDay(iso)}, às ${formatHM(a.start!)}.` : `Horários que se encostam, ${fullDay(iso)}.`}</b> {a.title} e {b.title}.
          </span>
          {[a, b].filter((i) => ['event', 'task', 'routine', 'workout'].includes(i.kind)).map((i) => (
            <button type="button" className="pl-b is-s" key={i.key} onClick={() => (canMove(i) ? setSel(`${iso}|${i.key}`) : open(i, iso, true))}>
              Mudar {i.title}
            </button>
          ))}
        </div>
      ))}
      {full.length > 0 && <p className="pl-sm">{full.length === 1 ? 'Dia cheio' : 'Dias cheios'}: {full.map((x) => `${fullDay(x.iso)} (${x.items.length})`).join('; ')}.</p>}
      <div className="pl-wk" role="group" aria-label="Dias da semana">
        {days.map(({ iso, items }) => {
          const out = !!month && iso.slice(0, 7) !== month
          return (
            <div className={cn('pl-day', out && 'is-out')} key={iso}>
              <h4>
                {Number(iso.slice(8))}
                <small>
                  {WD[weekdayOfISO(iso)]}
                  {out || (period.from.slice(0, 7) !== period.to.slice(0, 7) && !month) ? `, ${monthName(iso.slice(0, 7)).slice(0, 3)}` : ''}
                </small>
              </h4>
              <div>
                {items.map((i) => {
                  const k = `${iso}|${i.key}`
                  return (
                    <button type="button" key={i.key} className={cn('pl-ev', inClash.has(k) && 'is-cf', i.done && 'is-done')} style={{ '--k': i.color ?? 'var(--v-brand)' } as CSSProperties} aria-pressed={sel === k} onClick={() => setSel(sel === k ? null : k)}>
                      {i.start && <small>{formatHM(i.start)}</small>}
                      {i.title}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
      {chosen ? (
        <div className="pl-note">
          <span className="pl-t">
            <b>{chosen.i.title}</b> {chosen.i.origin}
          </span>
          {canMove(chosen.i) && (
            <select className="pl-pk" value="" aria-label="Mudar o dia" onChange={(e) => move(chosen.i, chosen.iso, e.target.value)}>
              <option value="" disabled hidden>
                Mudar para
              </option>
              {days.filter((x) => x.iso !== chosen.iso).map((x) => (
                <option key={x.iso} value={x.iso}>
                  {fullDay(x.iso)}
                </option>
              ))}
            </select>
          )}
          {!isLinkedKind(chosen.i.kind) && (
            <button type="button" className="pl-b is-s" onClick={() => open(chosen.i, chosen.iso, true)}>
              Editar
            </button>
          )}
          <button type="button" className="pl-b is-s" onClick={() => open(chosen.i, chosen.iso)}>
            Abrir
          </button>
        </div>
      ) : (
        <p className="pl-sm">{days.some((x) => x.items.length) ? 'Toque num item para mudar o dia, editar ou abrir.' : 'Nada marcado nesta semana.'}</p>
      )}
    </>
  )
}
