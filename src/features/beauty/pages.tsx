import { useState, type CSSProperties } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { toast } from '@/design-system/components/Toaster'
import { usePreference } from '../prefs/usePreference'
import { Photo } from '../explore/PhotoField'
import { TodayLook } from '../wardrobe/DayLook'
import { useAnswerMap } from '../visual/useVisual'
import { journeyTotals } from '../visual/journeyState'
import { Link } from '@tanstack/react-router'
import { Check, Plus, ShoppingBag, ShoppingBasket } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, EmptyState } from '@/design-system/components'
import { BEAUTY_PRODUCT_STATUS_LABELS, type BeautyProduct, type BeautyProductStatus, type BeautyTask } from '@/domain/entities'
import { areaLabel, durationLabel, isNearEnd, type ProductStats } from '@/domain/beauty'
import { houseItemsOn, weekRange } from '@/domain/house'
import { addDaysISO, dateShort, dateWithWeekday, relativeDay, todayISO } from '@/lib/format'
import { fold, matchesItem } from '@/lib/search'
import { cn } from '@/lib/cn'
import { useLateShown } from '../common/LateToggle'
import { PageHeader } from '../common/PageHeader'
import { NotionTable, textCol, type NCol } from '../common/NotionTable'
import { AreaRoutine } from '../dashboard/widgets/RoutineWidget'
import { PagePending, PendingLink, usePagePending } from '../common/PageBlocks'
import { HomeFrame, type FindGroup } from '../common/PageFind'
import { VisualPeek } from '../visual/VisualPeek'
import { SubpageHub } from '../common/SubpageHub'
import { HubPanel, PanelBars, PanelEmpty } from '../common/HubPanel'
import { SearchBox } from '../common/SearchBox'
import { CountChips, PillSelect, ToolbarRow, ToolbarTop, useOwnViews } from '../common/Toolbar'
import { GroupList } from '../catalog/GroupList'
import { LevelBar, Shelf, ShelfItem, ShelfRow, Vessel, type VesselShape } from '../common/Shelf'
import { useOpenItem } from '../item/useOpenItem'
import { SpaceCatalog } from '../house/CatalogPage'
import { SpaceRoutine } from '../house/HouseRoutinePage'
import { RoomDialog } from '../house/RoomDialog'
import { useBeautySpace, useSpaceViewData } from '../house/space'
import { BeautyTaskDialog, PackDialog, ProductDialog, UseDialog } from './dialogs'
import { areaOf, BEAUTY_COLOR, beautyDay, nearEnd, productTail, toBuy } from './parts'
import type { Beauty } from './useBeauty'

const NONE: never[] = []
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
  const [showLate] = useLateShown('beleza')
  const week = weekRange(today)
  const totals = journeyTotals(useAnswerMap(useCollection('visual_answers').data ?? NONE))
  const journey = { done: totals.stagesDone, all: totals.stages }
  const pieces = (useCollection('wardrobe_items').data ?? []).filter((i) => !i.archived && !i.deletedAt).length
  const near = nearEnd(beauty)
  const openTask = (t: BeautyTask) => openItem('beleza', t.id)

  // próximos 7 dias: cuidados com dia marcado (os atrasados primeiro)
  const next: { key: string; title: string; date: string; late?: boolean; open: () => void }[] = []
  for (const l of showLate ? day.late : []) next.push({ key: `l-${l.block.id}`, title: l.task.title, date: l.date, late: true, open: () => openTask(l.task) })
  for (let i = 1; i <= 7; i++) {
    const d = addDaysISO(today, i)
    for (const it of houseItemsOn(beauty.tasks, beauty.blocks, beauty.logs, d, false, 'beautyTaskId')) if (it.task.frequency !== 'diario' && !next.some((n) => n.key === `t-${it.task.id}`)) next.push({ key: `t-${it.task.id}`, title: it.task.title, date: d, open: () => openTask(it.task) })
  }

  const areaRows = beauty.areas.map((a) => ({ a, c: countRange(beauty, week.from, week.to, a.id) }))
  const recent = [...beauty.uses]
    .filter((u) => u.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8)

  const viewData = useSpaceViewData('beleza')
  const palettes = useCollection('visual_palettes').data ?? NONE
  const refs = useCollection('visual_refs').data ?? NONE
  const clothes = useCollection('wardrobe_items').data ?? NONE
  const looks = useCollection('wardrobe_looks').data ?? NONE
  const pend = usePagePending('beleza')
  const groups: FindGroup[] = [
    { title: 'Cuidados', items: beauty.tasks.map((t) => ({ id: t.id, label: t.title, sub: areaOf(beauty, t.roomId)?.name, open: () => openTask(t) })) },
    { title: 'Produtos', items: beauty.products.map((x) => ({ id: x.id, label: x.name, sub: x.brand, open: () => openItem('produto', x.id) })) },
    { title: 'Pendências', items: pend.map((t) => ({ id: t.id, label: t.title, open: () => openItem('tarefa', t.id) })) },
    { title: 'Guarda-roupa', items: [...clothes.filter((x) => !x.archived).map((x) => ({ id: x.id, label: x.name, sub: 'peça', open: () => openItem('peca', x.id) })), ...looks.map((x) => ({ id: x.id, label: x.name, sub: 'look', open: () => openItem('look', x.id) }))] },
    { title: 'Identidade Visual', items: [...palettes.filter((x) => !x.archived).map((x) => ({ id: x.id, label: x.name, sub: 'paleta', open: () => openItem('paleta', x.id) })), ...refs.filter((x) => !x.archived).map((x) => ({ id: x.id, label: x.title, sub: 'referência', open: () => openItem('referencia', x.id) }))] },
  ]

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
            'identidade-visual': `${journey.done} de ${journey.all} etapas`,
            'guarda-roupa': `${pieces} ${pieces === 1 ? 'peça' : 'peças'}`,
          }}
        />
        <HomeFrame pageKey="beleza-inicio" label="Beleza" data={viewData} groups={groups}>
          {(tools) => (
        <HubPanel
          pageKey="beleza"
          slot={tools}
          pageLabel="Beleza"
          blocks={[
            {
              id: 'hoje',
              title: 'Rotina de beleza',
              label: 'Hoje na beleza',
              w: 1,
              fit: true,
              action: (
                <Link to={'/pilares/beleza/rotina' as never} className="text-brand">
                  Ver tudo
                </Link>
              ),
              body: <AreaRoutine bare area="beleza" title="Rotina de beleza" icon="sparkles" to="/pilares/beleza/rotina" empty="Nenhum cuidado para hoje" emptyWeek="Nenhum cuidado nesta semana" emptyMonth="Nenhum cuidado neste mês" ornament="blossom" />,
            },
            { id: 'pendencias', title: 'Pendências', w: 1, fit: true, action: <PendingLink area="beleza" />, body: <PagePending area="beleza" /> },
            {
              id: 'acabando',
              title: 'Perto de acabar',
              w: 1,
              fit: true,
              action: (
                <Link to={'/pilares/beleza/produtos' as never} className="text-brand">
                  Ver tudo
                </Link>
              ),
              body: near.length ? (
                <ul className="bh-near" aria-label="Produtos perto de acabar">
                  {near.slice(0, 8).map((p) => {
                    const look = beautyLook(p, beauty.stats.get(p.id))
                    return (
                      <li key={p.id}>
                        <button type="button" className="bh-near-main" onClick={() => openItem('produto', p.id)}>
                          <span className="shf-pic">{p.photo ? <Photo src={p.photo} alt="" className="shf-photo" fallback={look.pic} /> : look.pic}</span>
                          <b>{p.name}</b>
                        </button>
                        <LevelBar level={look.level} color={look.color} low />
                        <small>{endsLabel(p, beauty.stats.get(p.id))}</small>
                        <span className="flex flex-wrap gap-1.5">
                          <BuyButton p={p} />
                          <Button size="sm" variant="ghost" onClick={() => setBuying(p)}>
                            Já comprei
                          </Button>
                        </span>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <PanelEmpty>Nada perto de acabar. A previsão vem dos seus usos.</PanelEmpty>
              ),
            },
            {
              id: 'look',
              title: 'Look de hoje',
              w: 1,
              fit: true,
              action: (
                <Link to={'/pilares/beleza/guarda-roupa' as never} className="text-brand">
                  Guarda-roupa
                </Link>
              ),
              body: <TodayLook />,
            },
            {
              id: 'visual',
              title: 'Identidade Visual',
              w: 2,
              fit: true,
              action: (
                <Link to={'/pilares/beleza/identidade-visual' as never} className="text-brand">
                  Ver tudo
                </Link>
              ),
              body: <VisualPeek />,
            },
            {
              id: 'proximos',
              title: 'Próximos',
              hidden: true,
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
              id: 'areas',
              title: 'Áreas',
              hidden: true,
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
                    Criar no Catálogo de beleza
                  </Link>
                </PanelEmpty>
              ),
            },
            {
              id: 'recentes',
              title: 'Últimos usos',
              hidden: true,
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
          )}
        </HomeFrame>
      </div>
      <PackDialog beauty={beauty} product={buying} onOpenChange={(o) => !o && setBuying(null)} />
    </>
  )
}

/** Põe o produto nas Compras gerais (o mesmo registro, ligado à Beleza); se já está lá, leva até ele. */
function BuyButton({ p }: { p: BeautyProduct }) {
  const shop = useCollection('shop_items').data ?? NONE
  const insert = useInsert('shop_items')
  const update = useUpdate('shop_items')
  const old = shop.find((s) => !s.deletedAt && s.origin === 'beleza' && s.originId === p.id && s.status !== 'comprado')
  if (old && old.status !== 'cancelado')
    return (
      <Link to={'/pilares/financas/compras/gerais' as never} className="btn btn-secondary btn-sm no-underline">
        <Check aria-hidden /> Nas Compras
      </Link>
    )
  return (
    <Button
      size="sm"
      variant="secondary"
      aria-label={`Comprar ${p.name}`}
      onClick={() => {
        if (old) update.mutate({ id: old.id, patch: { status: 'pendente' } })
        else insert.mutate({ kind: 'geral', name: p.name, category: 'Beleza', image: p.photo ?? null, priceEst: p.price ?? null, url: p.url ?? null, store: p.store ?? null, priority: null, dueDate: null, origin: 'beleza', originId: p.id, sources: [], status: 'pendente', position: Date.now() } as never)
        toast({ message: `${p.name} está nas Compras gerais.` })
      }}
    >
      <ShoppingBasket aria-hidden /> Comprar
    </Button>
  )
}

/* ================= Catálogo de beleza ================= */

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
type ProdFilter = BeautyProductStatus | 'acabando' | 'guardado' | 'todos'
type ProdGroup = 'area' | 'category' | 'brand' | 'nada'
const PROD_VIEWS = ['gallery', 'cards', 'list', 'table'] as const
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
  const [using, setUsing] = useState<BeautyProduct | null>(null)
  const by = usePreference('beleza-produtos:agrupar', { by: 'area' as ProdGroup })
  const v = useOwnViews('beleza-penteadeira', 'Produtos', PROD_VIEWS, { labels: { gallery: 'Penteadeira', cards: 'Cartões' } })
  const isNear = (p: BeautyProduct) => { const s = beauty.stats.get(p.id); return !!s && isNearEnd(p, s) }
  const spareIds = new Set(beauty.packs.filter((k) => !k.finishedOn && !k.openedOn).map((k) => k.productId))
  const inStatus = (p: BeautyProduct, k: ProdFilter) => (k === 'todos' ? true : k === 'acabando' ? isNear(p) : k === 'guardado' ? spareIds.has(p.id) : p.status === k)
  const list = beauty.products
    .filter((p) => inStatus(p, status) && (areaId === 'todas' || (areaId === 'sem' ? !areaOf(beauty, p.areaId) : p.areaId === areaId)) && matchesItem(p, find))
    .sort((a, b) => {
      const sa = beauty.stats.get(a.id)!
      const sb = beauty.stats.get(b.id)!
      if (sort === 'nome') return a.name.localeCompare(b.name, 'pt-BR')
      if (sort === 'usos') return sb.uses - sa.uses
      if (sort === 'preco') return (b.price ?? -1) - (a.price ?? -1)
      return (sa.daysLeft ?? 9999) - (sb.daysLeft ?? 9999) || a.position - b.position
    })
  const group = by.value.by
  const groups =
    group === 'area'
      ? [...beauty.areas.map((a) => ({ key: a.id, label: areaLabel(a), items: list.filter((p) => p.areaId === a.id) })), { key: 'sem', label: 'Sem área', items: list.filter((p) => !areaOf(beauty, p.areaId)) }].filter((g) => g.items.length)
      : group === 'nada'
        ? [{ key: 'todos', label: 'Todos', items: list }]
        : [...new Set(list.map((p) => p[group] || ''))].sort((a, b) => (a ? (b ? a.localeCompare(b, 'pt-BR') : -1) : 1)).map((k) => ({ key: k || 'sem', label: k || (group === 'brand' ? 'Sem marca' : 'Sem categoria'), items: list.filter((p) => (p[group] || '') === k) }))
  const open = (p: BeautyProduct) => openItem('produto', p.id)
  const lookOf = (p: BeautyProduct) => ({ name: p.name, photo: p.photo, ...beautyLook(p, beauty.stats.get(p.id)), sub: endsLabel(p, beauty.stats.get(p.id)), low: isNear(p), onOpen: () => open(p) })
  const chips = ([['em_uso', 'Em uso'], ['acabando', 'Acabando'], ['quero', 'Quero comprar'], ['finalizado', 'Finalizados'], ['guardado', 'Guardados'], ['pausado', 'Pausados'], ['descartado', 'Descartados'], ['todos', 'Todos']] as [ProdFilter, string][])
    .map(([value, label]) => ({ value, label, n: beauty.products.filter((p) => inStatus(p, value)).length }))
    .filter((o, i) => i < 4 || o.n > 0)
  const act = (p: BeautyProduct) => (
    <span className="flex flex-wrap justify-center gap-1.5">
      {p.status === 'em_uso' && (
        <Button size="sm" variant="secondary" aria-label={`Usei ${p.name}`} onClick={() => setUsing(p)}>
          Usei
        </Button>
      )}
      {(isNear(p) || p.status === 'quero') && <BuyButton p={p} />}
    </span>
  )
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <ToolbarTop tabs={v.tabs}>
          <SearchBox className="tb-search" label="Buscar produtos" value={find} onChange={setFind} />
          {v.menu}
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus /> Produto
          </Button>
        </ToolbarTop>
        <ToolbarRow>
          <CountChips label="Status dos produtos" value={status} onChange={setStatus} options={chips} />
          <span className="flex flex-wrap items-center gap-2">
            {v.view !== 'table' && v.view !== 'list' && <PillSelect label="Agrupar" value={group} onChange={(x) => by.save({ by: x })} options={[{ value: 'area', label: 'área' }, { value: 'category', label: 'categoria' }, { value: 'brand', label: 'marca' }, { value: 'nada', label: 'sem agrupar' }]} />}
            {beauty.areas.length > 0 && <PillSelect label="Área" neutral="todas" value={areaId} onChange={setAreaId} options={[{ value: 'todas', label: 'todas' }, ...beauty.areas.map((a) => ({ value: a.id, label: areaLabel(a) })), { value: 'sem', label: 'Sem área' }]} />}
            <PillSelect label="Ordem" value={sort} onChange={setSort} options={[{ value: 'acabando', label: 'acaba antes' }, { value: 'nome', label: 'nome' }, { value: 'usos', label: 'mais usados' }, { value: 'preco', label: 'preço' }]} />
            <button type="button" className="chip" onClick={() => setNewArea(true)}>
              + Área
            </button>
          </span>
        </ToolbarRow>
        {!list.length ? (
          <section className="card">
            <EmptyState title={beauty.products.length ? 'Nenhum produto aqui' : 'Nenhum produto ainda'}>
              <p className="m-0">{status === 'quero' ? 'O “Quero comprar” é o mesmo registro da Wishlist: aparece aqui, lá e nas Compras gerais.' : 'Cadastre cada produto uma vez, com onde comprar, o valor e o link. Os cuidados da rotina escolhem daqui, e cada check conta um uso.'}</p>
            </EmptyState>
          </section>
        ) : v.view === 'table' ? (
          <ProductTable items={list} beauty={beauty} onOpen={open} />
        ) : v.view === 'gallery' ? (
          <div className={cn('shfs', groups.length === 1 && 'is-one')}>
            {groups.map((g) => (
              <Shelf key={g.key} title={g.label} count={g.items.length} open={group === 'area' && areaId === g.key} onOpen={() => (by.save({ by: 'area' }), group === 'area' && setAreaId(areaId === g.key ? 'todas' : g.key))}>
                {g.items.map((p) => (
                  <ShelfItem key={p.id} {...lookOf(p)} />
                ))}
              </Shelf>
            ))}
          </div>
        ) : v.view === 'list' ? (
          <GroupList id="beleza-lista" items={list} name={(p) => p.name} rowKey={(p) => p.id} count={['produto', 'produtos']} group="Área" facts={[{ label: 'Área', of: (p) => areaLabel(areaOf(beauty, p.areaId)) }, { label: 'Categoria', of: (p) => p.category }, { label: 'Marca', of: (p) => p.brand }, { label: 'Status', of: (p) => BEAUTY_PRODUCT_STATUS_LABELS[p.status] }]}>
            {(rows) => (
              <ul className="shf-list" aria-label="Lista de produtos">
                {rows.map((p) => (
                  <ShelfRow key={p.id} {...lookOf(p)} place={[p.brand, areaLabel(areaOf(beauty, p.areaId))].filter(Boolean).join(' · ')}>
                    {act(p)}
                  </ShelfRow>
                ))}
              </ul>
            )}
          </GroupList>
        ) : (
          groups.map((g) => (
            <section key={g.key} className="flex flex-col gap-3" aria-label={g.label}>
              {group !== 'nada' && (
                <h2 className="bp-group">
                  {g.label} <small>{g.items.length}</small>
                </h2>
              )}
                <ul className="bp-cards" aria-label="Produtos">
                  {g.items.map((p) => (
                    <ShelfItem key={p.id} {...lookOf(p)}>
                      {act(p)}
                    </ShelfItem>
                  ))}
                </ul>
            </section>
          ))
        )}
      </div>
      <ProductDialog beauty={beauty} product={null} draft={creating ? { areaId: areaId !== 'todas' && areaId !== 'sem' ? areaId : null, status: status === 'quero' || status === 'pausado' || status === 'finalizado' || status === 'descartado' ? status : 'em_uso' } : null} onOpenChange={(o) => !o && setCreating(false)} />
      <UseDialog beauty={beauty} product={using} onOpenChange={(o) => !o && setUsing(null)} />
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

/** A embalagem de um produto de beleza: a forma pelo nome e categoria, uma cor por produto e o nível pelo que resta da embalagem aberta. */
const BEAUTY_SHAPES: [RegExp, VesselShape][] = [
  [/esmalte|base de unha|top coat/, 'esmalte'],
  [/protetor|pasta|bisnaga|creme de maos|creme para as maos|esfoliante|gloss|base\b|primer/, 'bisnaga'],
  [/sabonete em barra|lenco|algodao|cotonete|sabonete$|paleta|lamina/, 'caixa'],
  [/mascara|pote|manteiga|balm|hidratante de rosto|creme facial|po\b/, 'pote'],
  [/sabonete|hidratante|pentear|leave|locao|gel/, 'bomba'],
]
const TINTS = ['#a8335f', '#3f6799', '#6b4c9a', '#b7603c', '#1f6d73', '#805a43', '#2f7a55']
function beautyLook(p: BeautyProduct, s: ProductStats | undefined) {
  const n = fold(`${p.name} ${p.category ?? ''}`.trim())
  const shape = BEAUTY_SHAPES.find(([r]) => r.test(n))?.[1] ?? 'frasco'
  const color = TINTS[[...p.name].reduce((t, c) => t + c.charCodeAt(0), 0) % TINTS.length]!
  // sem previsão ainda: a embalagem aparece cheia, sem barra marcada
  const level = p.status !== 'em_uso' || !s?.perPack || !s.current ? null : Math.round(100 - Math.min(100, (s.usesInCurrent / s.perPack) * 100))
  return { color, level, pic: <Vessel shape={shape} color={color} level={level ?? 85} /> }
}

/** A visão Tabela dos produtos. */
function ProductTable({ items, beauty, onOpen }: { items: BeautyProduct[]; beauty: Beauty; onOpen: (p: BeautyProduct) => void }) {
  const store = (p: BeautyProduct) => p.store || (p.url ? hostOf(p.url) : null)
  const columns: NCol<BeautyProduct>[] = [
    { key: 'nome', label: 'Produto', fixed: true, sort: (p) => p.name.toLocaleLowerCase('pt-BR'), cell: (p) => <button type="button" className="pend-title" onClick={() => onOpen(p)}>{p.name}</button> },
    { ...textCol<BeautyProduct>('area', 'Área', (p) => areaLabel(areaOf(beauty, p.areaId))) },
    { ...textCol<BeautyProduct>('status', 'Status', (p) => BEAUTY_PRODUCT_STATUS_LABELS[p.status]) },
    { key: 'preco', label: 'Preço', sort: (p) => p.price ?? 0, cell: (p) => (p.price != null ? brl.format(p.price) : '—') },
    { ...textCol<BeautyProduct>('onde', 'Onde', store) },
    { key: 'usos', label: 'Usos', sort: (p) => beauty.stats.get(p.id)?.uses ?? 0, cell: (p) => beauty.stats.get(p.id)?.uses ?? 0 },
    { key: 'acaba', label: 'Acaba', sort: (p) => beauty.stats.get(p.id)?.endsOn ?? '9', cell: (p) => { const s = beauty.stats.get(p.id); return p.status === 'em_uso' && s?.endsOn ? dateShort(s.endsOn) : '—' } },
  ]
  return <NotionTable label="Produtos de beleza" rows={items} columns={columns} rowKey={(p) => p.id} defaults={{ group: 'area' }} icon={(p) => <span className="stk-thumb"><Photo src={p.photo} alt="" fallback={beautyLook(p, beauty.stats.get(p.id)).pic} /></span>} searchText={(p) => `${p.name} ${store(p) ?? ''}`} countLabel={(n) => (n === 1 ? '1 produto' : `${n} produtos`)} />
}
