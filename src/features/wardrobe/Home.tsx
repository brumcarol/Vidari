import { useMemo, type CSSProperties } from 'react'
import { CalendarPlus, ListChecks } from 'lucide-react'
import { Button } from '@/design-system/components'
import { dateWithWeekday, todayISO } from '@/lib/format'
import { defaultStatus, insights, isAvailable, itemTitle, planState, PLAN_STATE_LABELS, recurringPairs } from '@/domain/wardrobe'
import { VHead } from '../visual/parts'
import { ItemPhoto } from './parts'
import { LookCanvas } from './lookView'
import { useWardrobeActions, useWardrobeNav, type Wardrobe } from './useWardrobe'
import { useWardrobeUI } from './ui'

/** Embaixo do Armário: o look de hoje, estados, últimos looks usados e o que está na lavanderia. */
export function WardrobeHome({ w }: { w: Wardrobe }) {
  const ui = useWardrobeUI()
  const nav = useWardrobeNav()
  const act = useWardrobeActions()
  const today = todayISO()
  const alive = w.items.filter((i) => !i.archived)
  const todayPlans = w.plans.filter((p) => p.date === today)
  const aliveIds = useMemo(() => new Set(w.items.map((i) => i.id)), [w.items])
  const states = w.o.estado.map((s) => ({ s, n: alive.filter((i) => i.status === s.key).length }))
  const away = alive.filter((i) => !isAvailable(i, w.o))
  const back = defaultStatus(w.o)
  const lastLooks = useMemo(() => {
    const seen = new Set<string>()
    const out: { id: string; date: string }[] = []
    const used = [...w.plans.filter((p) => p.status === 'usado' && p.lookId).map((p) => ({ id: p.lookId!, date: p.date })), ...w.wears.filter((x) => x.lookId).map((x) => ({ id: x.lookId!, date: x.date }))].sort((a, b) => b.date.localeCompare(a.date))
    for (const u of used)
      if (!seen.has(u.id) && w.lookById.has(u.id)) {
        seen.add(u.id)
        out.push(u)
      }
    return out.slice(0, 4)
  }, [w.plans, w.wears, w.lookById])
  const tips = useMemo(() => insights({ items: w.items, usage: w.usage, inLooks: w.inLooks, pairs: recurringPairs(w.plans, w.looks), o: w.o }), [w])

  return (
    <div className="gr-home">
      <div className="gr-home-grid">
        <section className="vi-card gr-today" aria-label="Hoje">
          <VHead title="Look de hoje" level={3}>
            <Button size="sm" variant="ghost" onClick={() => ui.openWear()}>
              <ListChecks aria-hidden /> Registrar uso
            </Button>
          </VHead>
          {todayPlans.length === 0 && (
            <>
              <p className="m-0 text-sm text-muted">Nenhum look planejado para hoje.</p>
              <Button size="sm" variant="secondary" onClick={() => ui.openPlan({ date: today })}>
                <CalendarPlus aria-hidden /> Planejar look
              </Button>
            </>
          )}
          {todayPlans.map((p) => {
            const look = p.lookId ? w.lookById.get(p.lookId) : undefined
            const st = planState(p, today)
            return (
              <div key={p.id} className="gr-today-row">
                <b>{look?.name ?? 'Look excluído'}</b>
                {p.period && <small>{p.period}</small>}
                {st === 'usado' ? (
                  <span className="gr-state" style={{ '--c': '#2a9d8f' } as CSSProperties}>{PLAN_STATE_LABELS.usado}</span>
                ) : (
                  <Button size="sm" disabled={!look} onClick={() => act.confirmPlan(p, look, w.wears, aliveIds)}>
                    Usei
                  </Button>
                )}
              </div>
            )
          })}
        </section>
        <section className="vi-card gr-kpi-states" aria-label="Peças por estado">
          <VHead title="Peças por estado" level={3} />
          {alive.length ? (
            <>
              <div className="gr-stack" aria-hidden>
                {states.filter((x) => x.n).map((x) => (
                  <i key={x.s.key} style={{ flex: x.n, background: x.s.color ?? '#5b3f94' }} />
                ))}
              </div>
              <ul className="gr-legend">
                {states.map((x) => (
                  <li key={x.s.key}>
                    <i style={{ background: x.s.color ?? '#5b3f94' }} aria-hidden />
                    {x.s.name} <b>{x.n}</b>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <small className="text-muted">Sem peças ainda.</small>
          )}
        </section>
      </div>

      <div className="gr-home-grid">
        <section className="vi-card">
          <VHead title="Últimos looks usados" level={3}>
            <Button size="sm" variant="ghost" onClick={() => nav.go('calendario')}>
              Calendário
            </Button>
          </VHead>
          {lastLooks.length ? (
            <div className="gr-look-row">
              {lastLooks.map(({ id, date }) => {
                const l = w.lookById.get(id)!
                return (
                  <button key={id} type="button" className="gr-look-mini" onClick={() => ui.openLook(id)}>
                    <LookCanvas look={l} itemById={w.itemById} o={w.o} />
                    <b>{l.name}</b>
                    <small>{dateWithWeekday(date)}</small>
                  </button>
                )
              })}
            </div>
          ) : (
            <p className="m-0 text-sm text-muted">Quando você marcar “Usei” num look do calendário (ou registrar o uso), ele aparece aqui.</p>
          )}
        </section>
        <section className="vi-card">
          <VHead title="Fora de uso agora" level={3} text="Na lavanderia ou em outro estado que não entra nas sugestões, até voltar." />
          {away.length ? (
            <ul className="gr-mini-list">
              {away.slice(0, 8).map((i) => {
                const st = i.status ? w.o.byKey.get(`estado:${i.status}`) : null
                return (
                  <li key={i.id}>
                    <button type="button" className="gr-mini-open" onClick={() => ui.openItem(i.id)}>
                      <ItemPhoto item={i} o={w.o} className="gr-mini-pic" />
                      <span className="min-w-0">
                        <b className="block truncate">{itemTitle(i, w.o)}</b>
                        <small className="gr-tag" style={{ '--c': st?.color ?? '#5b7a99' } as CSSProperties}>
                          {st?.name}
                        </small>
                      </span>
                    </button>
                    {back && (
                      <Button size="sm" variant="secondary" onClick={() => act.updateItem(i.id, { status: back })}>
                        Voltou
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="m-0 text-sm text-muted">Tudo disponível.</p>
          )}
        </section>
      </div>

      {tips.length > 0 && (
        <section className="vi-card">
          <VHead title="O que os seus números mostram" level={3} text="Só observações, sem cobrança." />
          <ul className="gr-tips">
            {tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
