import { useMemo, type CSSProperties } from 'react'
import { CalendarPlus, Camera, Layers, LayoutGrid, ListChecks } from 'lucide-react'
import { Button } from '@/design-system/components'
import { dateWithWeekday, todayISO } from '@/lib/format'
import { defaultStatus, insights, isAvailable, itemTitle, planState, PLAN_STATE_LABELS, recurringPairs } from '@/domain/wardrobe'
import { VHead } from '../visual/parts'
import { ItemPhoto } from './parts'
import { LookCanvas } from './lookView'
import { useWardrobeActions, useWardrobeNav, type Wardrobe } from './useWardrobe'
import { useWardrobeUI } from './ui'

/** Visão geral: números, o look de hoje, estados, últimos looks usados e o que está na lavanderia. */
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
  const todo = alive.filter((i) => i.incomplete).length
  const tips = useMemo(() => insights({ items: w.items, usage: w.usage, inLooks: w.inLooks, pairs: recurringPairs(w.plans, w.looks), o: w.o }), [w])
  const favLooks = w.looks.filter((l) => l.favorite).length

  return (
    <div className="gr-home">
      <ul className="create-blocks is-4" aria-label="Atalhos do Guarda-roupa">
        <li>
          <button type="button" className="create-block" style={{ '--c': '#a8506e' } as CSSProperties} onClick={() => ui.openAdd('rapido')}>
            <span className="create-block-icon"><Camera aria-hidden /></span>
            <b>Cadastrar peça</b>
            <small>Foto e categoria; o resto depois.</small>
          </button>
        </li>
        <li>
          <button type="button" className="create-block" style={{ '--c': '#4f5fb0' } as CSSProperties} onClick={() => ui.openBatch()}>
            <span className="create-block-icon"><Layers aria-hidden /></span>
            <b>Cadastrar várias</b>
            <small>Muitas fotos de uma vez, em lote.</small>
          </button>
        </li>
        <li>
          <button type="button" className="create-block" style={{ '--c': '#8a3f8f' } as CSSProperties} onClick={() => nav.go('looks')}>
            <span className="create-block-icon"><LayoutGrid aria-hidden /></span>
            <b>Montar look</b>
            <small>Escolha uma peça e veja o que combina.</small>
          </button>
        </li>
        <li>
          <button type="button" className="create-block" style={{ '--c': '#3f8a64' } as CSSProperties} onClick={() => ui.openWear()}>
            <span className="create-block-icon"><ListChecks aria-hidden /></span>
            <b>Registrar uso</b>
            <small>O que você vestiu em um dia.</small>
          </button>
        </li>
      </ul>

      <div className="gr-kpis">
        <button type="button" className="vi-card gr-kpi" onClick={() => nav.go('acervo')}>
          <span className="gr-label">Peças</span>
          <b>{alive.length}</b>
          <small>{todo ? `${todo} para completar a ficha` : 'no acervo'}</small>
        </button>
        <button type="button" className="vi-card gr-kpi" onClick={() => nav.go('looks', { aba: 'meus' })}>
          <span className="gr-label">Looks salvos</span>
          <b>{w.looks.length}</b>
          <small>{favLooks ? `${favLooks} ${favLooks === 1 ? 'favorito' : 'favoritos'}` : 'nenhum favorito ainda'}</small>
        </button>
        <section className="vi-card gr-today" aria-label="Hoje">
          <span className="gr-label">Hoje · {dateWithWeekday(today)}</span>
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
          <span className="gr-label">Peças por estado</span>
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

      {alive.length === 0 && (
        <div className="vi-card gr-welcome">
          <VHead title="Comece pelo que você mais usa" text="Uma foto e a categoria já bastam: o resto da ficha é opcional e pode ser completado depois. Para fotografar muitas peças de uma vez, use o cadastro em lote." />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => ui.openAdd('rapido')}>Cadastro rápido</Button>
            <Button variant="secondary" onClick={() => ui.openAdd('guiado')}>
              Cadastro guiado
            </Button>
            <Button variant="secondary" onClick={() => ui.openBatch()}>
              Em lote
            </Button>
          </div>
        </div>
      )}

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
