import { useMemo, useState } from 'react'
import { addDaysISO, dateShort, todayISO } from '@/lib/format'
import { countBy, insights, itemTitle, looksPerItem, recurringPairs, usageByItem, usageByLook, optName } from '@/domain/wardrobe'
import { PanelBars } from '../common/HubPanel'
import { StatStrip } from '../common/StatStrip'
import { PillSelect } from '../common/Toolbar'
import { VHead } from '../visual/parts'
import { Empty, ItemPhoto } from './parts'
import type { Wardrobe } from './useWardrobe'
import { useWardrobeUI } from './ui'

type Period = 'tudo' | '30' | '90' | '365'
const PERIODS: { value: Period; label: string }[] = [
  { value: 'tudo', label: 'Desde o começo' },
  { value: '30', label: 'Últimos 30 dias' },
  { value: '90', label: 'Últimos 3 meses' },
  { value: '365', label: 'Último ano' },
]

/** Estatísticas: totais, distribuição, o que mais e menos se usa e frases sem cobrança. */
export function StatsPart({ w }: { w: Wardrobe }) {
  const ui = useWardrobeUI()
  const [period, setPeriod] = useState<Period>('tudo')
  const today = todayISO()
  const from = period === 'tudo' ? '0000-00-00' : addDaysISO(today, -Number(period))
  const alive = useMemo(() => w.items.filter((i) => !i.archived), [w.items])
  const wears = useMemo(() => w.wears.filter((x) => x.date >= from && x.date <= today), [w.wears, from, today])
  const plans = useMemo(() => w.plans.filter((p) => p.date >= from && p.date <= today), [w.plans, from, today])
  const usage = useMemo(() => usageByItem(wears), [wears])
  const lookUse = useMemo(() => usageByLook(plans, wears), [plans, wears])
  const inLooks = useMemo(() => looksPerItem(w.looks), [w.looks])
  const pairs = useMemo(() => recurringPairs(plans, w.looks), [plans, w.looks])
  const tips = useMemo(() => insights({ items: w.items, usage, inLooks, pairs, o: w.o }), [w.items, usage, inLooks, pairs, w.o])

  if (!alive.length) return <Empty>As estatísticas aparecem quando houver peças no acervo.</Empty>

  const n = (id: string) => usage.get(id)?.count ?? 0
  const used = alive.filter((i) => n(i.id) > 0)
  const never = alive.filter((i) => n(i.id) === 0)
  const most = [...used].sort((a, b) => n(b.id) - n(a.id)).slice(0, 8)
  const least = [...used].sort((a, b) => n(a.id) - n(b.id)).slice(0, 8)
  const totalUses = [...usage.values()].reduce((s, u) => s + u.count, 0)
  const bars = (m: Map<string, number>, kind: 'categoria' | 'cor' | 'estado', withColor = true) => {
    const rows = [...m].sort((a, b) => b[1] - a[1])
    const max = rows[0]?.[1] ?? 0
    return rows.map(([k, c]) => {
      const o = w.o.byKey.get(`${kind}:${k}`)
      return { key: k, label: o?.name ?? 'Sem nome', n: c, max, ...(withColor && o?.color ? { color: o.color } : {}) }
    })
  }
  const byCat = bars(countBy(alive, (i) => [i.category]), 'categoria')
  const byColor = bars(countBy(alive, (i) => i.colors), 'cor')
  const byState = bars(countBy(alive, (i) => [i.status]), 'estado')
  const noCat = alive.filter((i) => !i.category).length
  const topLooks = w.looks
    .filter((l) => lookUse.get(l.id))
    .sort((a, b) => lookUse.get(b.id)!.count - lookUse.get(a.id)!.count)
    .slice(0, 6)
  const versatile = [...inLooks]
    .filter(([id]) => w.itemById.get(id) && !w.itemById.get(id)!.archived)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)

  const List = ({ list, tail }: { list: typeof alive; tail: (id: string) => string }) => (
    <ul className="gr-rank">
      {list.map((it) => (
        <li key={it.id}>
          <button type="button" className="gr-mini-open" onClick={() => ui.openItem(it.id)}>
            <ItemPhoto item={it} o={w.o} className="gr-mini-pic" />
            <span className="truncate">{itemTitle(it, w.o)}</span>
          </button>
          <small>{tail(it.id)}</small>
        </li>
      ))}
    </ul>
  )

  return (
    <div className="gr-stats">
      <div className="page-toolbar">
        <PillSelect label="Período dos usos" value={period} onChange={setPeriod} options={PERIODS} neutral="tudo" />
      </div>
      <StatStrip
        label="Totais"
        items={[
          { label: 'Peças', value: alive.length, icon: 'shirt' },
          { label: 'Looks', value: w.looks.length, sub: `${w.looks.filter((l) => l.favorite).length} favoritos` },
          { label: 'Usos no período', value: totalUses, sub: 'peça × dia' },
          { label: 'Peças usadas', value: used.length, pct: (used.length / alive.length) * 100, sub: `${Math.round((used.length / alive.length) * 100)}% do acervo` },
        ]}
      />
      <div className="gr-stats-grid">
        <section className="vi-card">
          <VHead title="Por categoria" level={3} />
          <PanelBars label="Peças por categoria" rows={byCat} />
          {noCat > 0 && <small className="text-muted">{noCat} sem categoria</small>}
        </section>
        <section className="vi-card">
          <VHead title="Por cor" level={3} text="Uma peça com várias cores conta em cada uma." />
          {byColor.length ? <PanelBars label="Peças por cor" rows={byColor.slice(0, 12)} /> : <small className="text-muted">Nenhuma peça com cor na ficha.</small>}
        </section>
        <section className="vi-card">
          <VHead title="Por estado" level={3} />
          <PanelBars label="Peças por estado" rows={byState} />
        </section>
      </div>
      <div className="gr-stats-grid">
        <section className="vi-card">
          <VHead title="Mais usadas" level={3} />
          {most.length ? <List list={most} tail={(id) => `${n(id)}×`} /> : <small className="text-muted">Nenhum uso no período.</small>}
        </section>
        <section className="vi-card">
          <VHead title="Menos usadas" level={3} text="Entre as que foram usadas no período." />
          {least.length ? <List list={least} tail={(id) => `${n(id)}× · ${dateShort(usage.get(id)!.last!)}`} /> : <small className="text-muted">Nenhum uso no período.</small>}
        </section>
        <section className="vi-card">
          <VHead title={`Não usadas (${never.length})`} level={3} text="Sem cobrança: às vezes é a estação, às vezes é hora de reinventar." />
          {never.length ? <List list={never.slice(0, 10)} tail={(id) => (w.usage.get(id)?.last ? `última: ${dateShort(w.usage.get(id)!.last!)}` : 'nunca')} /> : <small className="text-muted">Todas foram usadas no período.</small>}
        </section>
      </div>
      <div className="gr-stats-grid is-two">
        <section className="vi-card">
          <VHead title="Looks mais usados" level={3} />
          {topLooks.length ? (
            <ul className="gr-rank">
              {topLooks.map((l) => (
                <li key={l.id}>
                  <button type="button" className="gr-mini-open" onClick={() => ui.openLook(l.id)}>
                    <span className="truncate">{l.name}</span>
                  </button>
                  <small>
                    {lookUse.get(l.id)!.count}× {l.occasions[0] ? `· ${optName(w.o, 'ocasiao', l.occasions[0])}` : ''}
                  </small>
                </li>
              ))}
            </ul>
          ) : (
            <small className="text-muted">Nenhum look usado no período.</small>
          )}
        </section>
        <section className="vi-card">
          <VHead title="Peças em mais combinações" level={3} text="Em quantos looks salvos cada peça aparece." />
          {versatile.length ? <List list={versatile.map(([id]) => w.itemById.get(id)!)} tail={(id) => `${inLooks.get(id)} ${inLooks.get(id) === 1 ? 'look' : 'looks'}`} /> : <small className="text-muted">Monte looks para ver.</small>}
        </section>
      </div>
      {tips.length > 0 && (
        <section className="vi-card">
          <VHead title="Observações" level={3} />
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
