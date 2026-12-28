import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Button, Dialog, TextField } from '@/design-system/components'
import { useInsert, useUpdate } from '@/data/hooks'
import { enqueue } from '@/data/write-queue'
import type { PlanCycle, Task } from '@/domain/entities'
import { restockQty } from '@/domain/food'
import { LINK_TYPES } from '@/domain/links'
import { monthName } from '@/domain/favorites'
import type { PlanPeriod } from '@/domain/planning'
import type { PlanAct, PlanRow, PlanSec } from '@/domain/planning-rows'
import { nowISO } from '@/lib/id'
import { ScheduleDialog } from '../common/ScheduleDialog'
import { VisitDialog } from '../explore/VisitDialog'
import { OrganizeDialog } from '../inbox/OrganizeDialog'
import { usePeek } from '../item/peek'
import type { Planning } from './data'

type Done = { row: PlanRow; label: string; undo?: () => void }
type Ask = { kind: 'organizar' | 'data' | 'agendar' | 'visita'; row: PlanRow; act: PlanAct }
const LIMIT = 6

/** As linhas de uma etapa. Cada ação mexe no registro original; o que foi resolvido fica à vista, com Desfazer. */
export function Rows({ plan, rows, period, stage, cycle, color, empty }: { plan: Planning; rows: PlanRow[]; period: PlanPeriod; stage: string; cycle?: PlanCycle; color: string; /** o que aparece quando não há nada (a lista continua viva: o último resolvido ainda tem Desfazer) */ empty: ReactNode }) {
  const [done, setDone] = useState<Record<string, Done>>({})
  const [ask, setAsk] = useState<Ask | null>(null)
  const [all, setAll] = useState<Partial<Record<PlanSec, boolean>>>({})
  const [moved, setMoved] = useState('')
  const seen = useRef(new Map<string, { row: PlanRow; i: number }>())
  const peek = usePeek((s) => s.open)
  const navigate = useNavigate()
  const insertProject = useInsert('projects')
  const insertShop = useInsert('shop_items')
  const insertLink = useInsert('entity_links')
  const updateTask = useUpdate('tasks')
  const { d } = plan
  rows.forEach((row, i) => done[row.key] || seen.current.set(row.key, { row, i }))
  // o que acabou de ser resolvido continua no lugar em que estava
  const shown = useMemo(() => {
    const out = rows.filter((r) => !done[r.key])
    for (const [k, x] of Object.entries(done)) out.splice(Math.min(seen.current.get(k)?.i ?? out.length, out.length), 0, x.row)
    return out
  }, [rows, done])

  const recordOf = (r: PlanRow) => (d[r.c] as { id: string }[]).find((x) => x.id === r.id) as Record<string, unknown> | undefined
  const finish = (row: PlanRow, label: string, undo?: () => void) => setDone((x) => ({ ...x, [row.key]: { row, label, undo } }))
  const change = (row: PlanRow, patch: Record<string, unknown>, label: string) => {
    const rec = recordOf(row)
    if (!rec) return
    const before = Object.fromEntries(Object.keys(patch).map((k) => [k, rec[k] ?? null]))
    if (Object.keys(patch).length) enqueue(row.c, 'update', row.id, patch)
    finish(row, label, Object.keys(patch).length ? () => enqueue(row.c, 'update', row.id, before) : undefined)
  }
  const open = (row: PlanRow) => (row.tipo ? peek({ tipo: row.tipo, id: row.id, data: row.date }) : row.to && void navigate({ to: row.to.to, search: row.to.search ?? {} } as never))
  const picked = (row: PlanRow) => cycle?.picks.some((p) => p.id === row.id && p.type === (row.tipo ?? row.c))
  const run = (row: PlanRow, act: PlanAct) => {
    const label = act.done ?? act.label
    if (act.patch) return change(row, act.patch, label)
    if (act.run === 'feita') return change(row, { status: 'concluido', completedAt: nowISO() }, label)
    if (act.run === 'excluir') {
      const rec = recordOf(row)
      // vai para a Lixeira (30 dias), e o Desfazer fica na linha
      enqueue(row.c, 'remove', row.id, { ...rec })
      return finish(row, label, () => enqueue(row.c, 'restore', row.id, { ...rec }))
    }
    if (act.run === 'editar') return row.tipo ? peek({ tipo: row.tipo, id: row.id, data: row.date, edit: true }) : open(row)
    if (act.run === 'abrir') return open(row)
    if (act.run === 'escolher') return plan.patch(period.kind, period.key, (c) => ({ picks: [...c.picks.filter((p) => p.id !== row.id), { type: row.tipo ?? row.c, id: row.id, title: row.title.slice(0, 400), stage }] }))
    if (act.run === 'prioridade') return plan.patch(period.kind, period.key, (c) => (c.priorities.some((p) => p.ref === row.id) ? {} : { priorities: [...c.priorities, { id: row.id, text: row.title.slice(0, 400), type: row.tipo ?? row.c, ref: row.id }] }))
    if (act.run === 'projeto') {
      const rec = recordOf(row)
      const id = insertProject.mutate({ title: row.title.slice(0, 300), status: 'pendente', pillar: (rec?.pillar as never) ?? null, notes: ((rec?.notes ?? rec?.description) as string) ?? null, goalId: null, startDate: null, dueDate: null } as never)
      const task = row.c === 'tasks' ? (rec as unknown as Task) : null
      if (task) updateTask.mutate({ id: task.id, patch: { status: 'concluido', completedAt: nowISO() } })
      return finish(row, label, () => {
        enqueue('projects', 'remove', id, {})
        if (task) updateTask.mutate({ id: task.id, patch: { status: task.status, completedAt: null } })
      })
    }
    if (act.run === 'comprar') {
      let id = ''
      if (row.c === 'food_items') {
        const it = plan.food.byId.get(row.id)
        if (!it) return
        const cat = plan.food.marketCatOf(it.marketCat)
        id = insertShop.mutate({ kind: cat?.gerais ? 'geral' : 'mercado', listId: null, itemId: it.id, name: it.name, category: cat?.gerais ? cat.label : (it.marketCat ?? null), image: it.photo ?? null, qty: restockQty(it) || 1, unit: it.unit ?? null, priceEst: it.priceEst ?? null, origin: 'estoque', sources: [{ t: 'estoque', id: it.id, label: 'acabando em casa' }], status: 'pendente', position: Date.now() } as never)
      } else {
        const p = d.beauty_products.find((x) => x.id === row.id)
        if (!p) return
        id = insertShop.mutate({ kind: 'geral', name: p.name, category: 'Beleza', image: p.photo ?? null, priceEst: p.price ?? null, url: p.url ?? null, store: p.store ?? null, priority: null, dueDate: null, origin: 'beleza', originId: p.id, sources: [], status: 'pendente', position: Date.now() } as never)
      }
      return finish(row, label, () => enqueue('shop_items', 'remove', id, {}))
    }
    if (act.run === 'compromisso' || act.run === 'organizar') return setAsk({ kind: 'organizar', row, act })
    if (act.run === 'data' || act.run === 'agendar' || act.run === 'visita') {
      setMoved(act.run === 'data' ? ((recordOf(row)?.[act.field!] as string) ?? (period.from > d.today ? period.from : d.today)) : '')
      return setAsk({ kind: act.run, row, act })
    }
  }
  const state = (row: PlanRow): { label: string; undo?: () => void } | null => {
    const x = done[row.key]
    if (x) return { label: x.label, undo: () => (x.undo?.(), setDone(({ [row.key]: _, ...rest }) => rest)) }
    if (picked(row)) return { label: 'Escolhido', undo: () => plan.patch(period.kind, period.key, (c) => ({ picks: c.picks.filter((p) => p.id !== row.id) })) }
    if (cycle?.priorities.some((p) => p.ref === row.id)) return { label: 'Nas prioridades', undo: () => plan.patch(period.kind, period.key, (c) => ({ priorities: c.priorities.filter((p) => p.ref !== row.id) })) }
    return null
  }
  const name = period.kind === 'mes' ? `Em ${monthName(period.key)}` : 'Nesta semana'
  const place = ask && d.places.find((x) => x.id === ask.row.id)
  return (
    <>
      {!shown.length && empty}
      {([['decidir', 'Para decidir'], ['periodo', name], ['aberto', 'Em aberto']] as const).map(([sec, title]) => {
        const list = shown.filter((r) => r.sec === sec)
        if (!list.length) return null
        const part = all[sec] ? list : list.slice(0, LIMIT)
        return (
          <section className="pl-box" key={sec} aria-label={title}>
            <h3>
              {title}
              <small>{sec === 'decidir' ? `${list.filter((r) => !state(r)).length} de ${list.length}` : list.length}</small>
            </h3>
            <ul className="pl-li">
              {part.map((row) => {
                const s = state(row)
                const [first, ...more] = row.acts
                return (
                  <li key={row.key} style={{ '--k': color } as CSSProperties}>
                    <span className="pl-dot" aria-hidden />
                    {row.tipo || row.to ? (
                      <button type="button" className="pl-t" onClick={() => open(row)}>
                        <b>{row.title}</b>
                        <small>{row.info}</small>
                      </button>
                    ) : (
                      <span className="pl-t">
                        <b>{row.title}</b>
                        <small>{row.info}</small>
                      </span>
                    )}
                    <span className="pl-ac">
                      {s ? (
                        <>
                          <span className="pl-st">{s.label}</span>
                          <button type="button" className="pl-b is-s" onClick={s.undo}>
                            Desfazer
                          </button>
                        </>
                      ) : (
                        <>
                          {first && (
                            <button type="button" className={`pl-b is-s${sec === 'decidir' ? ' is-p' : ''}`} onClick={() => run(row, first)}>
                              {first.label === 'Quero neste período' ? (period.kind === 'mes' ? `Quero em ${monthName(period.key)}` : 'Quero nesta semana') : first.label}
                            </button>
                          )}
                          {more.length > 0 && (
                            <select className="pl-pk" value="" aria-label={`Mais ações para ${row.title}`} onChange={(e) => run(row, more[Number(e.target.value)]!)}>
                              <option value="" disabled hidden>
                                Mais
                              </option>
                              {more.map((a, i) => (
                                <option key={a.label} value={i}>
                                  {a.label}
                                </option>
                              ))}
                            </select>
                          )}
                        </>
                      )}
                    </span>
                  </li>
                )
              })}
            </ul>
            {list.length > LIMIT && (
              <button type="button" className="pl-more" onClick={() => setAll((x) => ({ ...x, [sec]: !x[sec] }))}>
                {all[sec] ? 'Ver menos' : `Ver mais ${list.length - LIMIT}`}
              </button>
            )}
          </section>
        )
      })}
      <OrganizeDialog item={ask?.kind === 'organizar' ? ((d.tasks.find((t) => t.id === ask.row.id) as Task) ?? null) : null} preset={ask?.act.run === 'compromisso' ? 'compromisso' : undefined} onOpenChange={(o) => !o && setAsk(null)} />
      <Dialog open={ask?.kind === 'data'} onOpenChange={(o) => !o && setAsk(null)} title={ask ? `${ask.act.label}: ${ask.row.title}` : ''}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (!ask || !/^\d{4}-\d{2}-\d{2}$/.test(moved)) return
            change(ask.row, { [ask.act.field!]: moved, ...ask.act.extra }, `Para ${moved.slice(8)}/${moved.slice(5, 7)}`)
            setAsk(null)
          }}
        >
          <TextField label="Dia" type="date" value={moved} onChange={(e) => setMoved(e.target.value)} required />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setAsk(null)}>
              Cancelar
            </Button>
            <Button type="submit">Salvar</Button>
          </div>
        </form>
      </Dialog>
      <ScheduleDialog
        open={ask?.kind === 'agendar'}
        onOpenChange={(o) => !o && setAsk(null)}
        title={ask?.row.title ?? ''}
        notes=""
        eyebrow="Planejamento"
        repeat
        day={period.from > d.today ? period.from : undefined}
        onCreated={(id) => {
          if (!ask) return
          const type = ask.row.tipo as string
          if ((LINK_TYPES as readonly string[]).includes(type)) insertLink.mutate({ fromType: 'compromisso', fromId: id, toType: type, toId: ask.row.id, relation: 'ligado', note: null })
          finish(ask.row, 'No Calendário', () => enqueue('events', 'remove', id, {}))
        }}
      />
      <VisitDialog place={ask?.kind === 'visita' ? (place ?? null) : null} visit={ask?.kind === 'visita' ? (d.events.find((e) => e.id === place?.visitEventId && !e.deletedAt) ?? null) : null} onOpenChange={(o) => !o && setAsk(null)} />
    </>
  )
}
