import { useState, type CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { Plus, ShoppingBag } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, EmptyState, Segmented, SelectField } from '@/design-system/components'
import { BEAUTY_PRODUCT_STATUS_LABELS, BEAUTY_PRODUCT_STATUSES, type BeautyProduct, type BeautyProductStatus, type BeautyTask } from '@/domain/entities'
import { areaLabel } from '@/domain/beauty'
import { houseItemsOn, weekRange } from '@/domain/house'
import { addDaysISO, dateShort, dateWithWeekday, relativeDay, todayISO } from '@/lib/format'
import { matchesItem } from '@/lib/search'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { StatStrip } from '../common/StatStrip'
import { HubPanel, PanelBars, PanelEmpty } from '../common/HubPanel'
import { SearchBox } from '../common/SearchBox'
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

type ProdSort = 'acabando' | 'nome' | 'usos'
type ProdFilter = BeautyProductStatus | 'todos' | 'comprar'

export function BeautyProductsPage() {
  const page = pageByKey('beleza-produtos')!
  const space = useBeautySpace()
  const beauty = space.beauty
  const openItem = useOpenItem()
  const startArea = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('area') : null
  const [status, setStatus] = useState<ProdFilter>('em_uso')
  const [areaId, setAreaId] = useState(startArea ?? 'todas')
  const [sort, setSort] = useState<ProdSort>('acabando')
  const [group, setGroup] = useState<'lista' | 'area'>('lista')
  const [find, setFind] = useState('')
  const [creating, setCreating] = useState(false)
  const [newArea, setNewArea] = useState(false)
  const buy = toBuy(beauty)
  const counts = Object.fromEntries(BEAUTY_PRODUCT_STATUSES.map((k) => [k, beauty.products.filter((p) => p.status === k).length])) as Record<BeautyProductStatus, number>
  const list = (status === 'comprar' ? buy : beauty.products)
    .filter((p) => (status === 'todos' || status === 'comprar' || p.status === status) && (areaId === 'todas' || (areaId === 'sem' ? !areaOf(beauty, p.areaId) : p.areaId === areaId)) && matchesItem(p, find))
    .sort((a, b) => {
      const sa = beauty.stats.get(a.id)!
      const sb = beauty.stats.get(b.id)!
      if (sort === 'nome') return a.name.localeCompare(b.name, 'pt-BR')
      if (sort === 'usos') return sb.uses - sa.uses
      return (sa.daysLeft ?? 9999) - (sb.daysLeft ?? 9999) || a.position - b.position
    })
  const groups =
    group === 'area'
      ? [...beauty.areas.map((a) => ({ key: a.id, label: areaLabel(a), color: a.color, items: list.filter((p) => p.areaId === a.id) })), { key: 'sem', label: 'Sem área', color: null as string | null | undefined, items: list.filter((p) => !areaOf(beauty, p.areaId)) }].filter((g) => g.items.length)
      : []
  const cards = (items: BeautyProduct[]) => (
    <div className="beauty-prods">
      {items.map((p) => (
        <ProductCard key={p.id} product={p} stats={beauty.stats.get(p.id)} area={areaOf(beauty, p.areaId)} onOpen={() => openItem('produto', p.id)} />
      ))}
    </div>
  )
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Status dos produtos">
          {(['em_uso', 'quero', 'pausado', 'finalizado', 'descartado'] as const).map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={status === k} onClick={() => setStatus(k)}>
              {BEAUTY_PRODUCT_STATUS_LABELS[k]} {counts[k]}
            </button>
          ))}
          <button type="button" className="chip" aria-pressed={status === 'comprar'} onClick={() => setStatus('comprar')}>
            Para comprar {buy.length}
          </button>
          <button type="button" className="chip" aria-pressed={status === 'todos'} onClick={() => setStatus('todos')}>
            Todos {beauty.products.length}
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Áreas dos produtos">
          <button type="button" className="chip" aria-pressed={areaId === 'todas'} onClick={() => setAreaId('todas')}>
            Todas as áreas
          </button>
          {beauty.areas.map((a) => (
            <button key={a.id} type="button" className="chip" aria-pressed={areaId === a.id} onClick={() => setAreaId(a.id)}>
              {a.color && <i className="room-dot" style={{ background: a.color }} aria-hidden />}
              {areaLabel(a)} · {beauty.products.filter((p) => p.areaId === a.id).length}
            </button>
          ))}
          <button type="button" className="chip chip-dashed" onClick={() => setNewArea(true)}>
            + Área
          </button>
        </div>
        <div className="filter-bar flex flex-wrap items-end gap-2">
          <Segmented
            label="Mostrar"
            value={group}
            onChange={setGroup}
            options={[
              { value: 'lista', label: 'Lista' },
              { value: 'area', label: 'Por área' },
            ]}
          />
          <SearchBox label="Buscar produtos" value={find} onChange={setFind} />
          <div className="w-40">
            <SelectField
              label="Ordem"
              value={sort}
              onChange={(e) => setSort(e.target.value as ProdSort)}
              options={[
                { value: 'acabando', label: 'Acaba antes' },
                { value: 'nome', label: 'Nome' },
                { value: 'usos', label: 'Mais usados' },
              ]}
            />
          </div>
          <Button size="sm" className="ml-auto" onClick={() => setCreating(true)}>
            <Plus /> Produto
          </Button>
        </div>
        {status === 'comprar' && <p className="m-0 text-sm text-muted">Os que estão perto de acabar e os “Quero comprar”. Os “Quero comprar” também aparecem na Wishlist; quando a página Mercado existir, esta lista vai para lá.</p>}
        {!list.length ? (
          <section className="card">
            <EmptyState title={beauty.products.length ? 'Nenhum produto aqui' : 'Nenhum produto ainda'}>
              <p className="m-0">{status === 'quero' ? 'Os produtos “Quero comprar” aparecem também na Wishlist (Beleza).' : 'Cadastre cada produto uma vez, com onde comprar, o valor e o link. Os cuidados escolhem daqui, e cada uso e embalagem fica guardado.'}</p>
            </EmptyState>
          </section>
        ) : group === 'area' ? (
          groups.map((g) => (
            <section key={g.key} className="flex flex-col gap-2" aria-label={g.label}>
              <h2 className="group-label m-0 flex items-center gap-2">
                <i className="room-dot" style={{ background: g.color ?? BEAUTY_COLOR }} aria-hidden /> {g.label} <span className="text-xs font-normal text-muted">{g.items.length}</span>
              </h2>
              {cards(g.items)}
            </section>
          ))
        ) : (
          cards(list)
        )}
        {status === 'em_uso' && list.some((p) => productTail(p, beauty.stats.get(p.id)) === 'sem previsão ainda') && <p className="m-0 text-xs text-muted">“Sem previsão ainda”: os usos vêm dos checks dos cuidados; quando uma embalagem acabar, a conta aparece (ou diga quanto ela rende).</p>}
      </div>
      <ProductDialog beauty={beauty} product={null} draft={creating ? { areaId: areaId !== 'todas' && areaId !== 'sem' ? areaId : null, status: status === 'todos' || status === 'comprar' ? 'em_uso' : status } : null} onOpenChange={(o) => !o && setCreating(false)} />
      <RoomDialog space={space} room={null} creating={newArea} taskCount={0} onCreated={(id) => setAreaId(id)} onOpenChange={(o) => !o && setNewArea(false)} />
    </>
  )
}
