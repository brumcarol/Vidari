import { useMemo } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useCollection } from '@/data/hooks'
import { placeMoney, visitExpenses } from '@/domain/places'
import { plannedPurchases, plannedTotal } from '@/domain/plans'
import { fmtBRL, monthLabel, type YM } from '@/domain/finance'
import { goalProgress, isActive, measureOf } from '@/domain/goals'
import { useOpenRef } from '../links/useLinkables'
import { useGoals } from '../goals/useGoals'
import { brDate } from './shared'

const EMPTY: never[] = []

type Row = { key: string; title: string; sub: string; pct: number; over?: boolean; value: string; note?: string; onOpen?: () => void; to?: string }

/**
 * Finanças › Visão geral › “Planejamentos”: planejado × realizado.
 * Lugares com orçamento (o realizado vem dos gastos em Finanças), compras planejadas do mês (Wishlist e itens de lugar) e metas de dinheiro.
 * Nada é inventado: sem orçamento, compra planejada ou meta de dinheiro, o bloco explica como aparece.
 */
export function PlansBlock({ ym, currentYm, available }: { ym: YM; currentYm: YM; available: number }) {
  const places = useCollection('places').data ?? EMPTY
  const items = useCollection('place_items').data ?? EMPTY
  const wishes = useCollection('wishlist_items').data ?? EMPTY
  const shop = useCollection('shop_items').data ?? EMPTY
  const navigate = useNavigate()
  const links = useCollection('entity_links').data ?? EMPTY
  const expenses = useCollection('fin_expenses').data ?? EMPTY
  const { goals, src } = useGoals()
  const openRef = useOpenRef()
  const future = ym >= currentYm

  const planned = useMemo(() => plannedPurchases(ym, currentYm, wishes, items, shop), [ym, currentYm, wishes, items, shop])
  const total = plannedTotal(planned)
  const noPrice = planned.filter((p) => p.price == null).length

  const placeRows: Row[] = useMemo(
    () =>
      places
        .filter((p) => !p.deletedAt && p.budget != null && p.budget > 0)
        .map((p) => {
          const m = placeMoney(
            p,
            items.filter((i) => i.placeId === p.id && !i.deletedAt),
            visitExpenses(p.id, expenses, links).spentOf,
          )
          const pct = Math.round((m.spent / m.budget!) * 100)
          return { key: `p:${p.id}`, title: p.name, sub: 'Explorar · orçamento do lugar', pct, over: m.balance! < 0, value: `${fmtBRL(m.spent)} de ${fmtBRL(m.budget!)}`, note: m.balance! < 0 ? `passou ${fmtBRL(-m.balance!)}` : `sobram ${fmtBRL(m.balance!)}`, onOpen: () => openRef({ type: 'lugar', id: p.id }) }
        })
        .sort((a, b) => b.pct - a.pct),
    [places, items, expenses, links], // eslint-disable-line react-hooks/exhaustive-deps
  )

  const goalRows: Row[] = goals
    .filter((g) => !g.deletedAt && isActive(g) && (['reserva', 'investimento'].includes(measureOf(g).kind) || /^r\$$/i.test(g.unit ?? '')) && (g.target ?? 0) > 0)
    .map((g) => {
      const p = goalProgress(g, src)
      return { key: `g:${g.id}`, title: g.title, sub: measureOf(g).kind === 'reserva' ? 'Meta · mede pela reserva' : measureOf(g).kind === 'investimento' ? 'Meta · mede pelo investimento' : 'Meta de dinheiro', pct: p.pct, value: `${fmtBRL(p.current ?? 0)} de ${fmtBRL(p.target ?? 0)}`, note: g.targetDate ? `até ${brDate(g.targetDate)}` : undefined, to: '/metas-e-projetos' }
    })

  const nothing = !placeRows.length && !planned.length && !goalRows.length

  return (
    <section className="card fplan" aria-label={`Planejamentos de ${monthLabel(ym)}`}>
      <div className="mb-2 flex flex-wrap items-baseline gap-2">
        <h2 className="m-0 font-display text-xl font-semibold">Planejamentos de {monthLabel(ym)}</h2>
        <span className="text-sm text-muted">planejado × realizado</span>
      </div>
      {nothing ? (
        <p className="m-0 text-sm text-muted">
          Aparece aqui o orçamento que você der a um lugar (Explorar), os desejos da Wishlist com “Quero comprar em”, os itens de lugar com “Planejar compra” e as metas de dinheiro.
        </p>
      ) : (
        <ul className="fplan-list">
          {planned.length > 0 && (
            <li className="fplan-row">
              <div className="fplan-name">
                <b>Compras planejadas</b>
                <small>Wishlist e itens de lugar · {planned.some((p) => p.late) ? 'inclui as que ficaram para trás' : 'este mês'}</small>
              </div>
              <div className="fplan-bar is-plan" aria-hidden>
                <i style={{ width: '100%' }} />
              </div>
              <div className="fplan-val">
                {fmtBRL(total)} previstos
                <small>
                  {planned.length} {planned.length === 1 ? 'item' : 'itens'}
                  {noPrice ? ` · ${noPrice} sem preço` : ''}
                </small>
              </div>
              <ul className="fplan-buys" aria-label="Compras planejadas">
                {planned.map((p) => (
                  <li key={p.key}>
                    <button type="button" className="fplan-buy" onClick={() => (p.kind === 'compra' ? void navigate({ to: '/pilares/financas/compras/gerais' as never }) : openRef(p.kind === 'desejo' ? { type: 'desejo', id: p.id } : { type: 'lugar', id: p.placeId ?? '' }))}>
                      <span>{p.title}</span>
                      <small>
                        {p.kind === 'desejo' ? 'Wishlist' : p.kind === 'compra' ? 'Compras' : (places.find((x) => x.id === p.placeId)?.name ?? 'Item de lugar')}
                        {p.late ? ` · era para ${monthLabel(p.plannedFor.slice(0, 7) as YM)}` : ''}
                      </small>
                      <b>{p.price != null ? fmtBRL(p.price) : 'sem preço'}</b>
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          )}
          {[...placeRows, ...goalRows].map((r) => (
            <li key={r.key} className="fplan-row">
              <div className="fplan-name">
                {r.to ? (
                  <Link to={r.to as never} className="fplan-open">
                    {r.title}
                  </Link>
                ) : (
                  <button type="button" className="fplan-open" onClick={r.onOpen}>
                    {r.title}
                  </button>
                )}
                <small>{r.sub}</small>
              </div>
              <div className={`fplan-bar${r.over ? ' is-over' : ''}`} role="img" aria-label={`${Math.min(r.pct, 999)}%`}>
                <i style={{ width: `${Math.max(2, Math.min(100, r.pct))}%` }} />
              </div>
              <div className="fplan-val">
                {r.value}
                {r.note && <small className={r.over ? 'is-bad' : undefined}>{r.note}</small>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {future && planned.length > 0 && (
        <p className="fplan-left" role="status">
          Sobra prevista depois das compras planejadas: <b className={available - total < 0 ? 'is-bad' : undefined}>{fmtBRL(available - total)}</b>
          <small> (saldo disponível {fmtBRL(available)} − {fmtBRL(total)} previstos)</small>
        </p>
      )}
    </section>
  )
}
