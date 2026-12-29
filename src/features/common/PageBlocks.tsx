import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { Button, Card, Checkbox, Segmented } from '@/design-system/components'
import { isOpen, sortTasksForDisplay, useTasks } from '@/domain/hooks'
import { useToggleTaskOn } from '@/domain/calendar-hooks'
import { isRecurring, nextOccurrence, taskDoneOn, taskOccursOn } from '@/domain/tasks'
import { useCollection } from '@/data/hooks'
import { fmtQty, restockQty, stockState } from '@/domain/food'
import { dateShort, relativeDay, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { TaskDestination } from '../inbox/inbox'
import { TaskDialog } from '../pending/TaskDialog'
import { filterTasks, TASK_FILTERS, type TaskFilter } from '../dashboard/widgets/TaskListWidget'
import { usePeek } from '../item/peek'
import { useFood } from '../food/useFood'
import { StockShape } from '../food/Shapes'
import { Line } from './Blocks'

/** Os blocos que se repetem em todas as páginas principais (29/12): as pendências da página e o que está acabando. */

const NONE: never[] = []
/** As pendências em aberto marcadas para a página (a página ou o pilar dela). */
export function usePagePending(area: TaskDestination) {
  const { tasks } = useTasks()
  const logs = useCollection('task_logs').data ?? NONE
  const today = todayISO()
  const mine = tasks.filter((t) => t.area !== 'inbox' && (t.area === area || (t.area === 'pendencias' && t.pillar === area)) && isOpen(t) && !(isRecurring(t) && taskOccursOn(t, today) && taskDoneOn(t, today, logs)))
  return sortTasksForDisplay(mine, today)
}

export const PendingLink = ({ area }: { area: TaskDestination }) => (
  <Link to={'/pendencias' as never} search={{ pagina: area } as never} className="text-brand">
    Ver tudo
  </Link>
)

/** As pendências da página: o check, a data e o + para criar uma já marcada para ela. */
export function PagePending({ area, max = 6 }: { area: TaskDestination; max?: number }) {
  const today = todayISO()
  const all = usePagePending(area)
  const [filter, setFilter] = useState<TaskFilter>('todas')
  const list = filterTasks(all, filter, today)
  const toggle = useToggleTaskOn()
  const peek = usePeek((s) => s.open)
  const [adding, setAdding] = useState(false)
  return (
    <>
      <div className="filter-seg rt-tools">
        <Segmented<TaskFilter> label="Filtrar Pendências" value={filter} onChange={setFilter} options={TASK_FILTERS} />
      </div>
      {list.length > 0 && (
        <ul className="hs-list pg-pend" aria-label="Pendências da página">
          {list.slice(0, max).map((t) => {
            const date = isRecurring(t) ? nextOccurrence(t, today) : (t.dueDate ?? null)
            const late = !!date && date < today
            return (
              <li key={t.id} className={cn('hs-it', late && 'is-late')} style={{ '--c': '#a8335f' } as React.CSSProperties}>
                <Checkbox checked={false} onChange={(v) => toggle(t, date ?? today, v)} label={`Concluir: ${t.title}`} />
                <button type="button" onClick={() => peek({ tipo: 'tarefa', id: t.id, data: date ?? undefined })}>
                  {t.title}
                </button>
                <small title={late ? 'Atrasada' : undefined}>{date ? (relativeDay(date, today) ?? dateShort(date)) : 'sem prazo'}</small>
              </li>
            )
          })}
        </ul>
      )}
      {!list.length && <p className="bl-empty">{all.length ? 'Nada neste filtro.' : 'Nenhuma pendência aqui.'}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
          <Plus aria-hidden /> Pendência
        </Button>
        {list.length > max && <small className="text-muted">mais {list.length - max} em Pendências</small>}
      </div>
      <TaskDialog task={null} draft={adding ? { area } : null} onOpenChange={(o) => !o && setAdding(false)} />
    </>
  )
}

/** O mesmo, já dentro do cartão das páginas sem painel. */
export function PendingCard({ area, className }: { area: TaskDestination; className?: string }) {
  const n = usePagePending(area).length
  return (
    <Card className={className} icon="list-checks" label="Pendências" title={n ? <>Pendências <span className="card-count">{n}</span></> : 'Pendências'} action={{ label: 'Ver tudo', to: '/pendencias', search: { pagina: area } }}>
      <PagePending area={area} />
    </Card>
  )
}

/** O que está abaixo do mínimo no estoque, para repor com um toque. */
export function useLowStock(inGroup: (cat: string) => boolean) {
  const food = useFood()
  return { food, low: food.items.filter((i) => (i.kind === 'ingrediente' || i.kind === 'produto') && !!i.marketCat && inGroup(i.marketCat) && ['acabando', 'acabou'].includes(stockState(i))) }
}

export function LowStock({ inGroup, onOpen, empty = 'Nada abaixo do mínimo.' }: { inGroup: (cat: string) => boolean; onOpen: (id: string) => void; empty?: string }) {
  const { food, low } = useLowStock(inGroup)
  if (!low.length) return <p className="bl-empty">{empty}</p>
  return (
    <div role="group" aria-label="Acabando" style={{ '--c': '#805a43' } as React.CSSProperties}>
      {low.slice(0, 6).map((i) => (
        <Line
          key={i.id}
          media={<StockShape it={i} />}
          title={i.name}
          sub={(i.stock ?? 0) <= 0 ? 'acabou' : `${(i.stock ?? 0) === 1 ? 'resta' : 'restam'} ${fmtQty(i.stock, i.unit)}`}
          onOpen={() => onOpen(i.id)}
          end={
            food.toBuy.some((x) => x.itemId === i.id) ? (
              <small className="li-end">na lista</small>
            ) : (
              <button type="button" className="mini" aria-label={`Comprar ${i.name}`} onClick={() => food.addToMarket([{ itemId: i.id, unit: i.unit ?? null, need: 0, buy: restockQty(i) || 1, sources: [{ t: 'estoque', id: i.id, label: 'acabando em casa' }] }], null)}>
                comprar
              </button>
            )
          }
        />
      ))}
      {low.length > 6 && <small className="mt-2 block text-muted">mais {low.length - 6} no Estoque</small>}
    </div>
  )
}
