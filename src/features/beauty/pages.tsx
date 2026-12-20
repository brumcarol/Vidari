import { useState, type CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { Plus, ShoppingBag } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, EmptyState } from '@/design-system/components'
import { BEAUTY_PRODUCT_STATUS_LABELS, BEAUTY_PRODUCT_STATUSES, type BeautyProduct, type BeautyProductStatus, type BeautyTask } from '@/domain/entities'
import { areaLabel, durationLabel, isNearEnd, type ProductStats } from '@/domain/beauty'
import { houseItemsOn, weekRange } from '@/domain/house'
import { addDaysISO, dateShort, dateWithWeekday, relativeDay, todayISO } from '@/lib/format'
import { matchesItem } from '@/lib/search'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { GroupByMenu, GroupedBodies, useTableGroups } from '../common/TableGroups'
import { SubpageHub } from '../common/SubpageHub'
import { StatStrip } from '../common/StatStrip'
import { HubPanel, PanelBars, PanelEmpty } from '../common/HubPanel'
import { SearchBox } from '../common/SearchBox'
import { CountChips, PillSelect, ToolbarRow, ToolbarTop, useOwnViews, type CountOption } from '../common/Toolbar'
import { PeekPencil } from '../calendar/ItemPencil'
import { Photo } from '../explore/PhotoField'
import { useOpenItem } from '../item/useOpenItem'
import { SpaceCatalog } from '../house/CatalogPage'
import { SpaceRoutine } from '../house/HouseRoutinePage'
import { RoomDialog } from '../house/RoomDialog'
import { useBeautySpace } from '../house/space'
import { BeautyTaskDialog, PackDialog, ProductDialog } from './dialogs'
import { areaOf, BEAUTY_COLOR, BeautyDayList, beautyDay, NearEndRow, nearEnd, ProductCard, productTail, toBuy } from './parts'
import type { Beauty } from './useBeauty'

const WRAP = 'mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36'

/** Quantas vezes os cuidados pediam e quantas foram feitas, de `from` até `to`. */
function countRange(beauty: Beauty, from: string, to: string, areaId?: string | null) {
  let total = 0
  let done = 0
  for (let d = from; d <= to; d = addDaysISO(d, 1))
    for (const it of houseItemsOn(beauty.tasks, beauty.blocks, beauty.logs, d, false, 'beautyTaskId')) {
      if (areaId !== undefined && (it.task.roomId ?? null) !== areaId) continue
      total++
      if (it.done) done++
    }
  return { total, done }
}

/* ================= Beleza (visão geral) ================= */

export function BeautyHome() {
  const page = pageByKey('beleza')!
  const { beauty } = useBeautySpace()
  const openItem = useOpenItem()
  const today = todayISO()
  const [buying, setBuying] = useState<BeautyProduct | null>(null)
  const day = beautyDay(beauty, today)
  const week = weekRange(today)
  const weekCount = countRange(beauty, week.from, week.to)
  const near = nearEnd(beauty)
  const openTask = (t: BeautyTask) => openItem('beleza', t.id)

  // próximos 7 dias: cuidados com dia marcado (os atrasados primeiro)
  const next: { key: string; title: string; date: string; late?: boolean; open: () => void }[] = []
  for (const l of day.late) next.push({ key: `l-${l.block.id}`, title: l.task.title, date: l.date, late: true, open: () => openTask(l.task) })
  for (let i = 1; i <= 7; i++) {
    const d = addDaysISO(today, i)
    for (const it of houseItemsOn(beauty.tasks, beauty.blocks, beauty.logs, d, false, 'beautyTaskId')) if (it.task.frequency !== 'diario' && !next.some((n) => n.key === `t-${it.task.id}`)) next.push({ key: `t-${it.task.id}`, title: it.task.title, date: d, open: () => openTask(it.task) })
  }

  const areaRows = beauty.areas.map((a) => ({ a, c: countRange(beauty, week.from, week.to, a.id) }))
  const recent = [...beauty.uses]
    .filter((u) => u.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8)

  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <SubpageHub
          parent="beleza"
          label="Partes da Beleza"
          info={{
            'beleza-catalogo': `${beauty.areas.length} ${beauty.areas.length === 1 ? 'área' : 'áreas'} · ${beauty.tasks.length} ${beauty.tasks.length === 1 ? 'cuidado' : 'cuidados'}`,
            'beleza-rotina': `hoje ${day.done} de ${day.total}`,
            'beleza-produtos': `${beauty.products.filter((p) => p.status === 'em_uso').length} em uso${near.length ? ` · ${near.length} acabando` : ''}`,
          }}
        />
        <StatStrip
          label="Resumo da beleza"
          items={[
            { label: 'Feitos hoje', value: `${day.done} de ${day.total}`, pct: day.total ? (day.done / day.total) * 100 : 0 },
            { label: 'Feitos na semana', value: `${weekCount.done} de ${weekCount.total}`, pct: weekCount.total ? (weekCount.done / weekCount.total) * 100 : 0 },
            { label: day.late.length === 1 ? 'Atrasado' : 'Atrasados', value: day.late.length, tone: 'late', pct: day.late.length ? 100 : 0 },
            { label: 'Produtos acabando', value: near.length, to: '/pilares/beleza/produtos' },
          ]}
        />
        <HubPanel
          pageKey="beleza"
          pageLabel="Beleza"
          blocks={[
            {
              id: 'hoje',
              title: 'Hoje',
              label: 'Hoje na beleza',
              size: 'p',
              body: (
                <BeautyDayList
                  beauty={beauty}
                  iso={today}
                  openTask={openTask}
                  empty={
                    <PanelEmpty>
                      Nada de beleza para hoje.{' '}
                      {!beauty.tasks.length ? (
                        <Link to={'/pilares/beleza/catalogo' as never} className="font-semibold text-brand">
                          Crie o primeiro cuidado.
                        </Link>
                      ) : null}
                    </PanelEmpty>
                  }
                />
              ),
            },
            {
              id: 'proximos',
              title: 'Próximos',
              size: 'p',
              body: next.length ? (
                <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label="Próximos cuidados">
                  {next.slice(0, 8).map((n) => (
                    <li key={n.key} className={cn('pend-row', n.late && 'is-late')} style={{ '--p': n.late ? 'var(--v-status-atrasado)' : BEAUTY_COLOR } as CSSProperties}>
                      <button type="button" className="pend-title flex-1 text-left" onClick={n.open}>
                        {n.title}
                      </button>
                      <span className={cn('text-xs', n.late ? 'font-semibold text-[color:var(--v-status-atrasado)]' : 'text-muted')}>{n.late ? `atrasado · ${relativeDay(n.date, today) ?? dateShort(n.date)}` : (relativeDay(n.date, today) ?? dateWithWeekday(n.date))}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <PanelEmpty>Nada marcado para os próximos dias.</PanelEmpty>
              ),
            },
            {
              id: 'acabando',
              title: 'Perto de acabar',
              size: 'p',
              action: (
                <Link to={'/pilares/beleza/produtos' as never} className="text-brand">
                  produtos ›
                </Link>
              ),
              body: near.length ? (
                <div className="flex flex-col gap-1.5">
                  {near.slice(0, 6).map((p) => (
                    <NearEndRow
                      key={p.id}
                      product={p}
                      stats={beauty.stats.get(p.id)!}
                      onOpen={() => openItem('produto', p.id)}
                      action={
                        <Button size="sm" variant="secondary" onClick={() => setBuying(p)}>
                          Comprei
                        </Button>
                      }
                    />
                  ))}
                </div>
              ) : (
                <PanelEmpty>A previsão vem dos usos (cada check de um cuidado conta) e das embalagens que já terminaram. Sem dados, o app não chuta.</PanelEmpty>
              ),
            },
            {
              id: 'areas',
              title: 'Áreas',
              size: 'm',
              action: (
                <Link to={'/pilares/beleza/catalogo' as never} className="text-brand">
                  catálogo ›
                </Link>
              ),
              body: areaRows.length ? (
                <PanelBars label="A semana por área" rows={areaRows.map(({ a, c }) => ({ key: a.id, label: areaLabel(a), n: c.done, max: c.total, color: a.color ?? undefined, tail: c.total ? `${c.done}/${c.total}` : '—' }))} />
              ) : (
                <PanelEmpty>
                  Nenhuma área ainda.{' '}
                  <Link to={'/pilares/beleza/catalogo' as never} className="font-semibold text-brand">
                    Criar no Catálogo de áreas
                  </Link>
                </PanelEmpty>
              ),
            },
            {
              id: 'recentes',
              title: 'Últimos usos',
              size: 'm',
              body: recent.length ? (
                <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label="Últimos usos">
                  {recent.map((u) => {
                    const p = beauty.products.find((x) => x.id === u.productId)
                    return (
                      <li key={u.id} className="pend-row" style={{ '--p': areaOf(beauty, p?.areaId)?.color ?? BEAUTY_COLOR } as CSSProperties}>
                        <button type="button" className="pend-title flex-1 text-left" onClick={() => p && openItem('produto', p.id)}>
                          {p?.name ?? 'Produto'}
                        </button>
                        <span className="text-xs text-muted">{relativeDay(u.date, today) ?? dateShort(u.date)}</span>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <PanelEmpty>Os usos aparecem aqui quando você marca um cuidado que tem produtos.</PanelEmpty>
              ),
            },
          ]}
        />
      </div>
      <PackDialog beauty={beauty} product={buying} onOpenChange={(o) => !o && setBuying(null)} />
    </>
  )
}

/* ================= Catálogo de áreas ================= */

export function BeautyCatalogPage() {
  const space = useBeautySpace()
  const beauty = space.beauty
  const openItem = useOpenItem()
  return (
    <SpaceCatalog
      space={space}
      renderDialog={(p) => <BeautyTaskDialog beauty={beauty} task={p.task as BeautyTask | null} draft={p.draft} onOpenChange={p.onOpenChange} />}
      roomExtra={(areaId, label) => {
        const items = toBuy(beauty).filter((p) => p.areaId === areaId)
        const inUse = beauty.products.filter((p) => p.areaId === areaId && p.status === 'em_uso').length
        return (
          <div className="room-wish" role="group" aria-label={`Produtos: ${label}`}>
            <span className="room-wish-h">
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden /> {items.length ? 'Comprar ou repor' : `${inUse} ${inUse === 1 ? 'produto' : 'produtos'} em uso`}
            </span>
            {items.map((p) => (
              <button key={p.id} type="button" className="room-wish-it" onClick={() => openItem('produto', p.id)}>
                {p.name}
                <small>{p.status === 'quero' ? 'quero comprar' : productTail(p, beauty.stats.get(p.id))}</small>
              </button>
            ))}
            <Link to={'/pilares/beleza/produtos' as never} search={{ area: areaId } as never} className="room-wish-add">
              produtos ›
            </Link>
          </div>
        )
      }}
    />
  )
}

/* ================= Rotina de beleza ================= */

export function BeautyRoutinePage() {
  return <SpaceRoutine space={useBeautySpace()} />
}

/* ================= Produtos ================= */

type ProdSort = 'acabando' | 'nome' | 'usos' | 'preco'
type ProdFilter = BeautyProductStatus | 'todos' | 'comprar'
const PROD_VIEWS = ['cards', 'list', 'byarea', 'table'] as const
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return 'link'
  }
}

export function BeautyProductsPage() {
  const page = pageByKey('beleza-produtos')!
  const space = useBeautySpace()
  const beauty = space.beauty
  const openItem = useOpenItem()
  const startArea = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('area') : null
  const [status, setStatus] = useState<ProdFilter>('em_uso')
  const [areaId, setAreaId] = useState(startArea ?? 'todas')
  const [sort, setSort] = useState<ProdSort>('acabando')
  const [find, setFind] = useState('')
  const [creating, setCreating] = useState(false)
  const [newArea, setNewArea] = useState(false)
  const v = useOwnViews('beleza-produtos', 'Produtos', PROD_VIEWS, { labels: { cards: 'Cartões' } })
  const buy = toBuy(beauty)
  const counts = Object.fromEntries(BEAUTY_PRODUCT_STATUSES.map((k) => [k, beauty.products.filter((p) => p.status === k).length])) as Record<BeautyProductStatus, number>
  const list = (status === 'comprar' ? buy : beauty.products)
    .filter((p) => (status === 'todos' || status === 'comprar' || p.status === status) && (areaId === 'todas' || (areaId === 'sem' ? !areaOf(beauty, p.areaId) : p.areaId === areaId)) && matchesItem(p, find))
    .sort((a, b) => {
      const sa = beauty.stats.get(a.id)!
      const sb = beauty.stats.get(b.id)!
      if (sort === 'nome') return a.name.localeCompare(b.name, 'pt-BR')
      if (sort === 'usos') return sb.uses - sa.uses
      if (sort === 'preco') return (b.price ?? -1) - (a.price ?? -1)
      return (sa.daysLeft ?? 9999) - (sb.daysLeft ?? 9999) || a.position - b.position
    })
  const groups = [...beauty.areas.map((a) => ({ key: a.id, label: areaLabel(a), color: a.color, items: list.filter((p) => p.areaId === a.id) })), { key: 'sem', label: 'Sem área', color: null as string | null | undefined, items: list.filter((p) => !areaOf(beauty, p.areaId)) }].filter((g) => g.items.length)
  const open = (p: BeautyProduct) => openItem('produto', p.id)
  const bigCards = (items: BeautyProduct[]) => (
    <div className="prod-cards">
      {items.map((p) => (
        <ProductBigCard key={p.id} product={p} beauty={beauty} onOpen={() => open(p)} />
      ))}
    </div>
  )
  const statusChips: CountOption<ProdFilter>[] = [
    { value: 'em_uso', label: 'Em uso', n: counts.em_uso },
    { value: 'comprar', label: 'Para comprar', n: buy.length },
    { value: 'quero', label: 'Quero comprar', n: counts.quero },
    { value: 'pausado', label: 'Pausados', n: counts.pausado },
    { value: 'finalizado', label: 'Finalizados', n: counts.finalizado },
    ...(counts.descartado ? [{ value: 'descartado' as const, label: 'Descartados', n: counts.descartado }] : []),
    { value: 'todos', label: 'Todos', n: beauty.products.length },
  ]
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <ToolbarTop tabs={v.tabs}>
          {v.menu}
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus /> Produto
          </Button>
        </ToolbarTop>
        <ToolbarRow>
          <CountChips label="Status dos produtos" value={status} onChange={setStatus} options={statusChips} />
          <SearchBox label="Buscar produtos" value={find} onChange={setFind} />
        </ToolbarRow>
        <ToolbarRow>
          <PillSelect label="Área" value={areaId} onChange={setAreaId} neutral="todas" options={[{ value: 'todas', label: 'todas' }, ...beauty.areas.map((a) => ({ value: a.id, label: areaLabel(a) })), { value: 'sem', label: 'Sem área' }]} />
          <PillSelect
            label="Ordem"
            value={sort}
            onChange={setSort}
            options={[
              { value: 'acabando', label: 'acaba antes' },
              { value: 'nome', label: 'nome' },
              { value: 'usos', label: 'mais usados' },
              { value: 'preco', label: 'preço' },
            ]}
          />
          <button type="button" className="chip chip-dashed" onClick={() => setNewArea(true)}>
            + Área
          </button>
        </ToolbarRow>
        {status === 'comprar' && <p className="m-0 text-sm text-muted">Os que estão perto de acabar e os “Quero comprar”. Os “Quero comprar” também aparecem na Wishlist; quando a página Mercado existir, esta lista vai para lá.</p>}
        {!list.length ? (
          <section className="card">
            <EmptyState title={beauty.products.length ? 'Nenhum produto aqui' : 'Nenhum produto ainda'}>
              <p className="m-0">{status === 'quero' ? 'Os produtos “Quero comprar” aparecem também na Wishlist (Beleza).' : 'Cadastre cada produto uma vez, com onde comprar, o valor e o link. Os cuidados escolhem daqui, e cada uso e embalagem fica guardado.'}</p>
            </EmptyState>
          </section>
        ) : v.view === 'byarea' ? (
          groups.map((g) => (
            <section key={g.key} className="flex flex-col gap-2" aria-label={g.label}>
              <h2 className="group-label m-0 flex items-center gap-2">
                <i className="room-dot" style={{ background: g.color ?? BEAUTY_COLOR }} aria-hidden /> {g.label} <span className="text-xs font-normal text-muted">{g.items.length}</span>
              </h2>
              {bigCards(g.items)}
            </section>
          ))
        ) : v.view === 'list' ? (
          <div className="beauty-prods">
            {list.map((p) => (
              <ProductCard key={p.id} product={p} stats={beauty.stats.get(p.id)} area={areaOf(beauty, p.areaId)} onOpen={() => open(p)} />
            ))}
          </div>
        ) : v.view === 'table' ? (
          <ProductTable items={list} beauty={beauty} onOpen={open} />
        ) : (
          bigCards(list)
        )}
        {status === 'em_uso' && list.some((p) => productTail(p, beauty.stats.get(p.id)) === 'sem previsão ainda') && <p className="m-0 text-xs text-muted">“Sem previsão ainda”: os usos vêm dos checks dos cuidados; quando uma embalagem acabar, a conta aparece (ou diga quanto ela rende).</p>}
      </div>
      <ProductDialog beauty={beauty} product={null} draft={creating ? { areaId: areaId !== 'todas' && areaId !== 'sem' ? areaId : null, status: status === 'todos' || status === 'comprar' ? 'em_uso' : status } : null} onOpenChange={(o) => !o && setCreating(false)} />
      <RoomDialog space={space} room={null} creating={newArea} taskCount={0} onCreated={(id) => setAreaId(id)} onOpenChange={(o) => !o && setNewArea(false)} />
    </>
  )
}

/** "acaba ~ 2 semanas" (ou o status, fora de uso). */
function endsLabel(p: BeautyProduct, s: ProductStats | undefined) {
  if (p.status !== 'em_uso') return BEAUTY_PRODUCT_STATUS_LABELS[p.status]
  if (s?.daysLeft != null) return s.daysLeft <= 0 ? 'deve ter acabado' : `acaba ~ ${durationLabel(s.daysLeft)}`
  return s?.perPack == null ? 'sem previsão ainda' : 'em uso'
}

/** O cartão grande (visão Cartões): foto, nome, área, preço e loja, usos e quando acaba, com a barra da embalagem. */
function ProductBigCard({ product: p, beauty, onOpen }: { product: BeautyProduct; beauty: Beauty; onOpen: () => void }) {
  const s = beauty.stats.get(p.id)
  const area = areaOf(beauty, p.areaId)
  const near = !!s && isNearEnd(p, s)
  const pct = s?.perPack ? Math.min(100, Math.round((s.usesInCurrent / s.perPack) * 100)) : null
  return (
    <article className={cn('prod-card', near && 'is-near', `is-${p.status}`)} style={{ '--c': area?.color ?? BEAUTY_COLOR } as CSSProperties}>
      <button type="button" className="prod-card-main" onClick={onOpen}>
        <span className="beauty-prod-photo" aria-hidden>
          <Photo src={p.photo} alt="" fallback={<span>{area?.icon ?? '🧴'}</span>} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <b className="truncate">{p.name}</b>
          <small className="truncate text-muted">{[p.brand, p.category].filter(Boolean).join(' · ') || areaLabel(area)}</small>
        </span>
      </button>
      <PeekPencil tipo="produto" id={p.id} title={p.name} className="pencil-over" />
      <div className="prod-card-info">
        {p.price != null && <span className="prod-price">{brl.format(p.price)}</span>}
        {p.url ? (
          <a href={p.url} target="_blank" rel="noreferrer" className="prod-store">
            {p.store || hostOf(p.url)} ↗
          </a>
        ) : (
          p.store && <span className="prod-store">{p.store}</span>
        )}
      </div>
      <div className="prod-card-foot">
        <span>{s?.uses ?? 0} {(s?.uses ?? 0) === 1 ? 'uso' : 'usos'}</span>
        <span className={cn('prod-ends', near && 'is-near')}>{endsLabel(p, s)}</span>
      </div>
      {pct !== null && p.status === 'em_uso' && (
        <span className="prod-bar" role="img" aria-label={`Embalagem atual: ${pct}% usada`}>
          <i style={{ width: `${pct}%` }} />
        </span>
      )}
    </article>
  )
}

/** A visão Tabela dos produtos. */
function ProductTable({ items, beauty, onOpen }: { items: BeautyProduct[]; beauty: Beauty; onOpen: (p: BeautyProduct) => void }) {
  const tg = useTableGroups('beleza-produtos', items, [
    { key: 'area', label: 'Área', get: (p) => areaLabel(areaOf(beauty, p.areaId)) },
    { key: 'status', label: 'Status', get: (p) => BEAUTY_PRODUCT_STATUS_LABELS[p.status] },
    { key: 'onde', label: 'Onde', get: (p) => p.store || (p.url ? hostOf(p.url) : null) },
  ])
  return (
    <div className="card std-table-wrap">
      <div className="tg-bar">
        <GroupByMenu g={tg} />
      </div>
      <table className="std-table">
        <thead>
          <tr>
            <th>Produto</th>
            <th>Área</th>
            <th>Status</th>
            <th>Preço</th>
            <th>Onde</th>
            <th>Usos</th>
            <th>Acaba</th>
          </tr>
        </thead>
        <GroupedBodies
          g={tg}
          span={7}
          render={(p) => {
            const s = beauty.stats.get(p.id)
            return (
              <tr key={p.id}>
                <td>
                  <button type="button" className="pend-title" onClick={() => onOpen(p)}>
                    {p.name}
                  </button>
                </td>
                <td>{areaLabel(areaOf(beauty, p.areaId))}</td>
                <td>{BEAUTY_PRODUCT_STATUS_LABELS[p.status]}</td>
                <td>{p.price != null ? brl.format(p.price) : '—'}</td>
                <td>{p.store || (p.url ? hostOf(p.url) : '—')}</td>
                <td>{s?.uses ?? 0}</td>
                <td>{p.status === 'em_uso' && s?.endsOn ? dateShort(s.endsOn) : '—'}</td>
              </tr>
            )
          }}
        />
      </table>
    </div>
  )
}
