import { FlowAnother, useCreateFlow } from '../common/createFlow'
import { useMemo, useState } from 'react'
import { useNavigate, useRouterState, useSearch } from '@tanstack/react-router'
import { CalendarDays, CalendarPlus, Columns3, ExternalLink, Gift, Heart, Image as ImageIcon, LayoutList, Link2, ListPlus, Minus, Pencil, Plus, ShoppingBasket, Store, Table2, Wallet } from 'lucide-react'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import { SHOP_STATUSES, SHOP_STATUS_LABELS, WISH_STATUS_LABELS, type BeautyProduct, type ShopItem, type ShopStatus, type WishlistItem } from '@/domain/entities'
import { fmtMoney, round } from '@/domain/food'
import { addDaysISO, todayISO } from '@/lib/format'
import { useCalendarData } from '@/domain/calendar-hooks'
import { calendarItemsOn } from '@/domain/calendar'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { NotionTable, textCol, type NCol } from '../common/NotionTable'
import { Photo, PhotoField } from '../explore/PhotoField'
import { longDate } from '../reading/BookArea'
import { useBeauty } from '../beauty/useBeauty'
import { toBuy as beautyToBuy } from '../beauty/parts'
import { Cap, num, numIn } from './parts'
import { BuyDialog, ListDialog, MarketView } from './Market'
import { StockView } from './FoodPages'
import type { FoodSearch } from './search'
import { FoodItemPage } from './ItemPage'
import { useFood, type Food } from './useFood'


const STATUS_COLORS: Record<ShopStatus, string> = { desejado: '#8a8399', pendente: '#b0703a', selecionado: '#4f6fb0', comprado: '#4e8a6a', cancelado: '#a33a2e' }
const PRIO_LABEL = { baixa: 'Baixa', media: 'Média', alta: 'Alta' } as const
const PRIO_COLOR = { baixa: '#4e8a6a', media: '#b8901e', alta: '#b4533f' } as const
const ORIGIN_LABEL: Record<string, string> = { wishlist: 'Wishlist', beleza: 'Beleza', lavanderia: 'Lavanderia', aniversario: 'Aniversário', avulso: 'Avulso' }
const ORIGIN_COLOR: Record<string, string> = { wishlist: '#c2577f', beleza: '#b0507a', lavanderia: '#3f8f8f', aniversario: '#d0679d', avulso: '#8a8399' }

/** Finanças › Compras (a antiga página Mercado) e as subpáginas. */
export function ShopPage() {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const key = path.endsWith('/gerais') ? 'compras-gerais' : path.endsWith('/compras/mercado') ? 'compras-mercado' : path.endsWith('/listas') ? 'compras-listas' : 'mercado'
  const page = pageByKey(key)!
  const search = useSearch({ strict: false }) as FoodSearch
  const navigate = useNavigate()
  const food = useFood()
  const general = useGeneral(food)
  const open = (id: string) => void navigate({ to: path as never, search: { item: id } as never })
  const onList = (id: string | null) => void navigate({ to: path as never, search: (id ? { lista: id } : {}) as never })
  const item = search.item ? food.byId.get(search.item) : undefined
  return (
    <>
      <PageHeader page={item ? { ...page, label: item.name } : page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        {item ? (
          <FoodItemPage food={food} it={item} onOpen={open} onBack={() => void navigate({ to: path as never, search: {} as never })} />
        ) : key === 'compras-gerais' ? (
          <GeneralView food={food} g={general} />
        ) : key === 'compras-mercado' ? (
          <MarketTabs food={food} listId={search.lista} onList={onList} onOpen={open} />
        ) : key === 'compras-listas' ? (
          search.lista ? <MarketView food={food} scope="tudo" listId={search.lista} onList={onList} onOpen={open} /> : <ListsView food={food} onList={onList} />
        ) : (
          <ShopHome food={food} g={general} />
        )}
      </div>
    </>
  )
}

function MarketTabs({ food, listId, onList, onOpen }: { food: Food; listId?: string; onList: (id: string | null) => void; onOpen: (id: string) => void }) {
  const [tab, setTab] = useState<'lista' | 'casa' | 'comida'>('lista')
  return (
    <>
      <div className="fd-seg" role="group" aria-label="Parte do Mercado">
        <button type="button" aria-pressed={tab === 'lista'} onClick={() => setTab('lista')}>
          Listas e itens
        </button>
        <button type="button" aria-pressed={tab === 'casa'} onClick={() => setTab('casa')}>
          Estoque da casa
        </button>
        <button type="button" aria-pressed={tab === 'comida'} onClick={() => setTab('comida')}>
          Estoque da comida
        </button>
      </div>
      {tab === 'lista' ? <MarketView food={food} scope="tudo" listId={listId} onList={onList} onOpen={onOpen} /> : <StockView food={food} scope={tab === 'casa' ? 'casa' : 'alimentacao'} onOpen={onOpen} />}
    </>
  )
}

/* ───────────────────── Compras gerais: registros de outras páginas sem copiar ───────────────────── */

export interface GRow {
  key: string
  name: string
  category: string | null
  origin: string
  status: ShopStatus
  priority: 'baixa' | 'media' | 'alta' | null
  price: number | null
  due: string | null
  listId: string | null
  image: string | null
  url: string | null
  store: string | null
  notes: string | null
  shop?: ShopItem
  wish?: WishlistItem
  beauty?: BeautyProduct
}

function useGeneral(food: Food) {
  const wishQ = useCollection('wishlist_items')
  const updateWish = useUpdate('wishlist_items')
  const updateBeauty = useUpdate('beauty_products')
  const beauty = useBeauty()
  const rows = useMemo<GRow[]>(() => {
    const refs = new Set(food.shop.filter((s) => s.originId).map((s) => `${s.origin}:${s.originId}`))
    const wishes = wishQ.data ?? []
    const out: GRow[] = food.shop
      .filter((s) => s.kind === 'geral')
      .map((s) => {
        const wish = s.origin === 'wishlist' ? wishes.find((w) => w.id === s.originId) : undefined
        const bp = s.origin === 'beleza' ? beauty.products.find((p) => p.id === s.originId) : undefined
        return { key: s.id, name: wish?.title ?? bp?.name ?? s.name, category: s.category ?? null, origin: s.origin ?? 'avulso', status: s.status, priority: s.priority ?? null, price: s.priceEst ?? wish?.price ?? bp?.price ?? null, due: s.dueDate ?? null, listId: s.listId ?? null, image: s.image ?? wish?.image ?? bp?.photo ?? null, url: s.url ?? wish?.url ?? bp?.url ?? null, store: s.store ?? wish?.store ?? bp?.store ?? null, notes: s.notes ?? null, shop: s, wish, beauty: bp }
      })
    for (const w of wishes) {
      if (w.status === 'comprado' || refs.has(`wishlist:${w.id}`)) continue
      out.push({ key: `w:${w.id}`, name: w.title, category: w.area ?? null, origin: 'wishlist', status: 'desejado', priority: w.priority === 'alta' ? 'alta' : w.priority === 'baixa' ? 'baixa' : w.priority ? 'media' : null, price: w.price ?? null, due: w.plannedFor ?? null, listId: null, image: w.image ?? null, url: w.url ?? null, store: w.store ?? null, notes: w.notes ?? null, wish: w })
    }
    for (const p of beautyToBuy(beauty)) {
      if (refs.has(`beleza:${p.id}`)) continue
      out.push({ key: `b:${p.id}`, name: p.name, category: 'Beleza', origin: 'beleza', status: 'pendente', priority: null, price: p.price ?? null, due: null, listId: null, image: p.photo ?? null, url: p.url ?? null, store: p.store ?? null, notes: p.status === 'quero' ? 'Quero comprar' : 'Acabando', beauty: p })
    }
    return out
  }, [food.shop, wishQ.data, beauty])
  /** O registro da Compra (cria a referência na primeira vez que ela mexe num item da Wishlist ou da Beleza). */
  const ensure = (r: GRow): string => {
    if (r.shop) return r.shop.id
    return food.insertShop.mutate({ kind: 'geral', name: r.name, category: r.category, image: r.image, priceEst: r.price, url: r.url, store: r.store, priority: r.priority, dueDate: r.due, origin: r.origin, originId: r.wish?.id ?? r.beauty?.id ?? null, sources: [], status: r.status, position: Date.now() })
  }
  const patch = (r: GRow, p: Partial<ShopItem>) => {
    const id = ensure(r)
    if (r.shop) food.updateShop.mutate({ id, patch: p })
    else window.setTimeout(() => food.updateShop.mutate({ id, patch: p }), 0)
  }
  /** Ao comprar: atualizar o registro de origem (com a confirmação dela, no quadro de compra). */
  const originUpdate = (r: GRow) =>
    r.wish ? { label: `Marcar “${r.wish.title}” como comprado na Wishlist`, run: () => updateWish.mutate({ id: r.wish!.id, patch: { status: 'comprado' } }) } : r.beauty ? { label: `Marcar “${r.beauty.name}” como em uso na Beleza`, run: () => updateBeauty.mutate({ id: r.beauty!.id, patch: { status: 'em_uso' } }) } : undefined
  return { rows, ensure, patch, originUpdate, wishStatus: (w: WishlistItem) => WISH_STATUS_LABELS[w.status] }
}
type General = ReturnType<typeof useGeneral>

type GView = 'table' | 'list' | 'kanban' | 'gallery' | 'calendar'
const VIEWS: { id: GView; label: string; icon: typeof Table2 }[] = [
  { id: 'table', label: 'Tabela', icon: Table2 },
  { id: 'list', label: 'Lista', icon: LayoutList },
  { id: 'kanban', label: 'Kanban', icon: Columns3 },
  { id: 'gallery', label: 'Galeria', icon: ImageIcon },
  { id: 'calendar', label: 'Calendário', icon: CalendarDays },
]

function GeneralView({ food, g }: { food: Food; g: General }) {
  const [view, setView] = useState<GView>('table')
  const [edit, setEdit] = useState<GRow | 'new' | null>(null)
  const [openKey, setOpenKey] = useState<string | null>(null)
  const setOpen = (r: GRow) => setOpenKey(r.key)
  const opened = openKey ? g.rows.find((r) => r.key === openKey || (r.shop && (r.shop.originId ? `${r.origin === 'wishlist' ? 'w' : 'b'}:${r.shop.originId}` : '') === openKey)) : undefined
  const [buy, setBuy] = useState<GRow | null>(null)
  const [origin, setOrigin] = useState<string | null>(null)
  const [status, setStatus] = useState<ShopStatus | null>(null)
  const [q, setQ] = useState('')
  const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const rows = g.rows.filter((r) => (!origin || r.origin === origin) && (!status || r.status === status) && (!q || fold(`${r.name} ${r.notes ?? ''} ${r.shop?.description ?? ''}`).includes(fold(q))))
  const setSt = (r: GRow, s: ShopStatus) => (s === 'comprado' ? setBuy(r) : g.patch(r, { status: s }))
  const lists = food.lists.filter((l) => l.status === 'aberta')
  const columns: NCol<GRow>[] = [
    { key: 'name', label: 'Item', fixed: true, cell: (r) => <button type="button" className="fd-link font-semibold" onClick={() => setEdit(r)}>{r.name}</button>, sort: (r) => r.name.toLowerCase() },
    textCol('cat', 'Categoria', (r) => r.category, { pick: { options: () => [{ value: null, label: '—' }, ...food.shopCats.map((c) => ({ value: c, label: c }))], value: (r) => r.category, onPick: (r, v) => g.patch(r, { category: v }) } }),
    textCol('origin', 'Origem', (r) => ORIGIN_LABEL[r.origin] ?? r.origin, { chipColor: (r) => ORIGIN_COLOR[r.origin] }),
    textCol('status', 'Status', (r) => SHOP_STATUS_LABELS[r.status], { chipColor: (r) => STATUS_COLORS[r.status], pick: { options: () => SHOP_STATUSES.map((s) => ({ value: s, label: SHOP_STATUS_LABELS[s] })), value: (r) => r.status, onPick: (r, v) => v && setSt(r, v as ShopStatus) } }),
    textCol('prio', 'Prioridade', (r) => (r.priority ? PRIO_LABEL[r.priority] : null), { chipColor: (r) => (r.priority ? PRIO_COLOR[r.priority] : null), pick: { options: () => [{ value: null, label: '—' }, { value: 'baixa', label: 'Baixa' }, { value: 'media', label: 'Média' }, { value: 'alta', label: 'Alta' }], value: (r) => r.priority, onPick: (r, v) => g.patch(r, { priority: (v as GRow['priority']) ?? null }) } }),
    { key: 'qty', label: 'Qtd.', cell: (r) => <span className="tabular-nums">{r.shop?.qty ?? 1}</span>, sort: (r) => r.shop?.qty ?? 1 },
    { key: 'price', label: 'Preço', cell: (r) => <span className="tabular-nums">{r.shop?.paid != null ? `${fmtMoney(r.shop.paid)} pago` : r.price != null ? fmtMoney(r.price) : '—'}</span>, sort: (r) => r.price ?? 0, footer: (rs) => `estimado ${fmtMoney(round(rs.filter((r) => r.status !== 'comprado' && r.status !== 'cancelado').reduce((t, r) => t + (r.price ?? 0) * (r.shop?.qty ?? 1), 0)))}` },
    textCol('due', 'Data planejada', (r) => (r.due ? longDate(r.due) : null)),
    textCol('list', 'Lista', (r) => food.lists.find((l) => l.id === r.listId)?.name ?? null, { pick: { options: () => [{ value: null, label: '—' }, ...lists.map((l) => ({ value: l.id, label: l.name }))], value: (r) => r.listId, onPick: (r, v) => g.patch(r, { listId: v }) } }),
  ]
  const card = (r: GRow) => (
    <article key={r.key} className="fd-gcard">
      <button type="button" className="fd-gcard-ph" onClick={() => setOpen(r)} aria-label={`Abrir ${r.name}`}>
        <Photo src={r.image} alt="" className="fd-gimg" fallback={<span className="fd-gimg is-empty">🛍</span>} />
      </button>
      <button type="button" className="fd-heart is-sm" aria-pressed={r.priority === 'alta'} aria-label={r.priority === 'alta' ? `Tirar ${r.name} dos favoritos` : `Favoritar ${r.name} (prioridade alta)`} onClick={() => g.patch(r, { priority: r.priority === 'alta' ? null : 'alta' })}>
        <Heart aria-hidden className="h-4 w-4" fill={r.priority === 'alta' ? 'currentColor' : 'none'} />
      </button>
      <div className="fd-gcard-b">
        <small className="text-muted">{r.category ?? ORIGIN_LABEL[r.origin] ?? ''}</small>
        <b className="block truncate">{r.name}</b>
        <div className="flex items-center gap-1">
          <b className="fd-gprice">{r.price != null ? fmtMoney(r.price) : '—'}</b>
          <Cap text={SHOP_STATUS_LABELS[r.status]} color={STATUS_COLORS[r.status]} />
          {r.status !== 'selecionado' && r.status !== 'comprado' && (
            <button type="button" className="fd-plus" aria-label={`Selecionar ${r.name} para o mês`} title="Selecionar para o mês" onClick={() => g.patch(r, { status: 'selecionado' })}>
              <Plus aria-hidden className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </article>
  )
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="fd-seg" role="group" aria-label="Visualização">
          {VIEWS.map((v) => (
            <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}>
              <v.icon aria-hidden className="h-4 w-4" /> {v.label}
            </button>
          ))}
        </div>
        <Button className="ml-auto" onClick={() => setEdit('new')}>
          <Plus aria-hidden className="h-4 w-4" /> Item
        </Button>
      </div>
      {view !== 'table' && view !== 'list' && (
        <div className="flex flex-wrap items-center gap-1">
          <label className="fd-search">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome ou descrição" aria-label="Buscar nas compras" />
          </label>
          {Object.keys(ORIGIN_LABEL).map((o) => (
            <Cap key={o} text={ORIGIN_LABEL[o]} color={ORIGIN_COLOR[o]} className={origin === o ? 'is-on' : undefined} onClick={() => setOrigin(origin === o ? null : o)} />
          ))}
          {view !== 'kanban' &&
            SHOP_STATUSES.map((s) => <Cap key={s} text={SHOP_STATUS_LABELS[s]} color={STATUS_COLORS[s]} className={status === s ? 'is-on' : undefined} onClick={() => setStatus(status === s ? null : s)} />)}
        </div>
      )}
      {view === 'table' || view === 'list' ? (
        <NotionTable layout={view} label="Compras gerais" rows={g.rows} columns={columns} rowKey={(r) => r.key} searchText={(r) => `${r.name} ${r.notes ?? ''} ${r.shop?.description ?? ''}`} countLabel={(n) => `${n} itens`} defaults={{ filters: { status: ['Desejado', 'Pendente', 'Selecionado'] } }} />
      ) : view === 'kanban' ? (
        <div className="fd-kan">
          {SHOP_STATUSES.map((s) => (
            <section key={s} aria-label={SHOP_STATUS_LABELS[s]}>
              <h3>
                <Cap text={SHOP_STATUS_LABELS[s]} color={STATUS_COLORS[s]} /> <span className="text-muted">{rows.filter((r) => r.status === s).length}</span>
              </h3>
              {rows.filter((r) => r.status === s).map((r) => (
                <div key={r.key} className="fd-kcard">
                  {card(r)}
                  <select className="fd-sel" aria-label={`Mover ${r.name}`} value={r.status} onChange={(e) => setSt(r, e.target.value as ShopStatus)}>
                    {SHOP_STATUSES.map((x) => (
                      <option key={x} value={x}>
                        {SHOP_STATUS_LABELS[x]}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </section>
          ))}
        </div>
      ) : view === 'gallery' ? (
        <div className="fd-ggal">{rows.map(card)}</div>
      ) : (
        <CalendarList rows={rows} onOpen={setOpen} />
      )}
      {opened && <ProductSheet food={food} g={g} row={opened} onClose={() => setOpenKey(null)} onEdit={(r) => (setOpenKey(null), setEdit(r))} onBuy={(r) => (setOpenKey(null), setBuy(r))} />}
      {edit && <GeneralItemDialog food={food} g={g} row={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onBuy={(r) => (setEdit(null), setBuy(r))} />}
      {buy && <BuyGeneral food={food} g={g} row={buy} onClose={() => setBuy(null)} />}
    </>
  )
}

type PTab = 'detalhes' | 'uso' | 'preco' | 'ligacoes'
const PTABS: { id: PTab; label: string }[] = [
  { id: 'detalhes', label: 'Detalhes' },
  { id: 'uso', label: 'Como usar' },
  { id: 'preco', label: 'Histórico de preço' },
  { id: 'ligacoes', label: 'Ligações' },
]

/** Página do produto (prévia aprovada em 23/12): foto grande, fatos com ícone, − 1 +, Selecionar para o mês e Comprei. */
function ProductSheet({ food, g, row, onClose, onEdit, onBuy }: { food: Food; g: General; row: GRow; onClose: () => void; onEdit: (r: GRow) => void; onBuy: (r: GRow) => void }) {
  const [tab, setTab] = useState<PTab>('detalhes')
  const qty = row.shop?.qty ?? 1
  const fold = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
  const history = food.shop.filter((x) => x.kind === 'geral' && x.status === 'comprado' && x.paid != null && fold(x.name) === fold(row.name)).sort((a, b) => (b.boughtOn ?? '').localeCompare(a.boughtOn ?? ''))
  const facts = [
    { I: Wallet, v: row.price != null ? fmtMoney(row.price) : '—', l: 'preço estimado' },
    { I: Store, v: row.store ?? '—', l: 'loja' },
    { I: CalendarPlus, v: row.due ? longDate(row.due) : '—', l: 'quando' },
    { I: Heart, v: row.priority ? PRIO_LABEL[row.priority] : '—', l: 'prioridade' },
  ]
  const usage = row.beauty?.notes ?? row.notes
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={row.name} wide>
      <div className="fd-prod is-sheet" style={{ '--c': ORIGIN_COLOR[row.origin] } as React.CSSProperties}>
        <div className="fd-prod-pic is-contain">
          <Photo src={row.image} alt="" className="fd-prod-img" fallback={<span className="fd-prod-img is-empty">🛍</span>} />
          <button type="button" className="fd-heart" aria-pressed={row.priority === 'alta'} aria-label={row.priority === 'alta' ? 'Tirar dos favoritos' : 'Favoritar (prioridade alta)'} onClick={() => g.patch(row, { priority: row.priority === 'alta' ? null : 'alta' })}>
            <Heart aria-hidden className="h-4 w-4" fill={row.priority === 'alta' ? 'currentColor' : 'none'} />
          </button>
        </div>
        <div className="fd-prod-inf">
          <p className="fd-kind">
            {[row.category, ORIGIN_LABEL[row.origin]].filter(Boolean).join(' · ')}
          </p>
          <div className="flex flex-wrap gap-1">
            <Cap text={SHOP_STATUS_LABELS[row.status]} color={STATUS_COLORS[row.status]} />
          </div>
          <div className="fd-facts">
            {facts.map((f) => (
              <div key={f.l}>
                <i aria-hidden>
                  <f.I className="h-4 w-4" />
                </i>
                <b>{f.v}</b>
                <small>{f.l}</small>
              </div>
            ))}
          </div>
          <div className="fd-tabs" role="tablist" aria-label="Partes do produto">
            {PTABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="text-sm" role="tabpanel">
            {tab === 'detalhes' ? (
              <p className="m-0 whitespace-pre-line">{row.shop?.description || row.wish?.notes || 'Sem descrição. Toque em Editar para pôr.'}</p>
            ) : tab === 'uso' ? (
              <p className="m-0 whitespace-pre-line">{usage || 'Sem instruções anotadas.'}</p>
            ) : tab === 'preco' ? (
              history.length ? (
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {history.map((h) => (
                    <li key={h.id} className="flex gap-2">
                      <span className="text-muted">{h.boughtOn ? longDate(h.boughtOn) : '—'}</span> <b>{fmtMoney(h.paid)}</b> <span className="text-muted">{h.boughtStore ?? ''}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="m-0 text-muted">Ainda sem compras registradas deste produto.</p>
              )
            ) : (
              <div className="flex flex-col gap-1">
                <span>
                  Origem: <b>{ORIGIN_LABEL[row.origin] ?? row.origin}</b>
                  {row.wish ? ` (status lá: ${g.wishStatus(row.wish)})` : ''}
                </span>
                {row.listId && <span>Lista: <b>{food.lists.find((l) => l.id === row.listId)?.name}</b></span>}
                {row.url && (
                  <a className="fd-link inline-flex items-center gap-1" href={row.url} target="_blank" rel="noopener noreferrer">
                    <Link2 aria-hidden className="h-4 w-4" /> Abrir o link <ExternalLink aria-hidden className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>
          <div className="fd-prod-act">
            <div className="fd-step" role="group" aria-label="Quantidade">
              <button type="button" aria-label="Menos um" disabled={qty <= 1} onClick={() => g.patch(row, { qty: Math.max(1, qty - 1) })}>
                <Minus aria-hidden className="h-4 w-4" />
              </button>
              <b>{qty}</b>
              <button type="button" aria-label="Mais um" onClick={() => g.patch(row, { qty: qty + 1 })}>
                <Plus aria-hidden className="h-4 w-4" />
              </button>
            </div>
            {row.status !== 'selecionado' && row.status !== 'comprado' && (
              <Button variant="secondary" onClick={() => g.patch(row, { status: 'selecionado' })}>
                Selecionar para o mês
              </Button>
            )}
            {row.status !== 'comprado' && (
              <Button onClick={() => onBuy(row)}>
                <ShoppingBasket aria-hidden className="h-4 w-4" /> Comprei
              </Button>
            )}
            <Button variant="ghost" onClick={() => onEdit(row)}>
              <Pencil aria-hidden className="h-4 w-4" /> Editar
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  )
}

function CalendarList({ rows, onOpen }: { rows: GRow[]; onOpen: (r: GRow) => void }) {
  const dated = rows.filter((r) => r.due).sort((a, b) => a.due!.localeCompare(b.due!))
  const byMonth = new Map<string, GRow[]>()
  for (const r of dated) byMonth.set(r.due!.slice(0, 7), [...(byMonth.get(r.due!.slice(0, 7)) ?? []), r])
  return dated.length ? (
    <div className="flex flex-col gap-3">
      {[...byMonth.entries()].map(([ym, rs]) => (
        <section key={ym} className="fd-sec">
          <h3>{new Date(`${ym}-01T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h3>
          {rs.map((r) => (
            <button key={r.key} type="button" className="fd-cal-row" onClick={() => onOpen(r)}>
              <b>{Number(r.due!.slice(8, 10))}</b> <span className="truncate">{r.name}</span> <Cap text={SHOP_STATUS_LABELS[r.status]} color={STATUS_COLORS[r.status]} />
              {r.price != null && <span className="ml-auto text-sm">{fmtMoney(r.price)}</span>}
            </button>
          ))}
        </section>
      ))}
    </div>
  ) : (
    <p className="text-sm text-muted">Nenhum item com data planejada.</p>
  )
}

function BuyGeneral({ food, g, row, onClose }: { food: Food; g: General; row: GRow; onClose: () => void }) {
  const [id] = useState(() => g.ensure(row))
  const s = food.shop.find((x) => x.id === id) ?? ({ id, kind: 'geral', name: row.name, category: row.category, priceEst: row.price, qty: 1, sources: [], status: row.status, position: 0, createdAt: '', updatedAt: '', origin: row.origin, listId: row.listId } as ShopItem)
  return <BuyDialog food={food} s={s} onClose={onClose} extra={g.originUpdate(row)} />
}

function GeneralItemDialog(props: { food: Food; g: General; row: GRow | null; onClose: () => void; onBuy: (r: GRow) => void }) {
  const { row, onClose } = props
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={row ? row.name : 'Novo item de compra'} wide>
      <GeneralItemDialogBody {...props} />
    </Dialog>
  )
}

function GeneralItemDialogBody({ food, g, row, onClose, onBuy }: Parameters<typeof GeneralItemDialog>[0]) {
  const s = row?.shop
  const [f, setF] = useState({ name: row?.name ?? '', category: row?.category ?? '', description: s?.description ?? '', qty: numIn(s?.qty ?? 1), price: numIn(row?.price), url: row?.url ?? '', store: row?.store ?? '', priority: row?.priority ?? '', due: row?.due ?? '', notes: row?.notes ?? '', status: row?.status ?? 'desejado', listId: row?.listId ?? '' })
  const [image, setImage] = useState<string[]>(row?.image ? [row.image] : [])
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))
  const fromOther = !!row && row.origin !== 'avulso'
  const flow = useCreateFlow()
  const save = () => {
    const data: Partial<ShopItem> = { name: f.name.trim().slice(0, 200), category: f.category || null, description: f.description.trim() || null, qty: num(f.qty), priceEst: num(f.price), url: f.url.trim() || null, store: f.store.trim() || null, priority: (f.priority || null) as ShopItem['priority'], dueDate: f.due || null, notes: f.notes.trim() || null, status: f.status as ShopStatus, listId: f.listId || null, image: fromOther ? (row?.image ?? null) : (image[0] ?? null) }
    if (row) g.patch(row, data)
    else return flow.after(food.insertShop.mutate({ ...data, kind: 'geral', origin: f.category === 'Lavanderia' ? 'lavanderia' : 'avulso', sources: [], position: Date.now() } as never), onClose)
    onClose()
  }
  return (
    <>
      <form className="flex flex-col gap-3" onSubmit={(e) => (e.preventDefault(), f.name.trim() && save())}>
        {fromOther && (
          <p className="m-0 text-sm text-muted">
            Este item é da {ORIGIN_LABEL[row!.origin]} (o mesmo registro, não uma cópia). {row!.wish ? `Status lá: ${g.wishStatus(row!.wish)}.` : ''}
          </p>
        )}
        <TextField label="Nome" value={f.name} onChange={set('name')} disabled={fromOther} autoFocus={!row} />
        <div className="grid gap-3 tablet:grid-cols-3">
          <SelectField label="Categoria" value={f.category} onChange={set('category')} options={[{ value: '', label: '—' }, ...[...new Set([...food.shopCats, ...(f.category ? [f.category] : [])])].map((c) => ({ value: c, label: c }))]} />
          <SelectField label="Status" value={f.status} onChange={set('status')} options={SHOP_STATUSES.filter((x) => x !== 'comprado').map((x) => ({ value: x, label: SHOP_STATUS_LABELS[x] }))} />
          <SelectField label="Prioridade" value={f.priority} onChange={set('priority')} options={[{ value: '', label: '—' }, { value: 'baixa', label: 'Baixa' }, { value: 'media', label: 'Média' }, { value: 'alta', label: 'Alta' }]} />
          <TextField label="Quantidade" value={f.qty} onChange={set('qty')} inputMode="decimal" />
          <TextField label="Preço estimado (R$)" value={f.price} onChange={set('price')} inputMode="decimal" />
          <TextField label="Prazo desejado" type="date" value={f.due} onChange={set('due')} />
          <TextField label="Loja" value={f.store} onChange={set('store')} />
          <TextField label="Link" value={f.url} onChange={set('url')} />
          <SelectField label="Lista" value={f.listId} onChange={set('listId')} options={[{ value: '', label: '—' }, ...food.lists.filter((l) => l.status === 'aberta').map((l) => ({ value: l.id, label: l.name }))]} />
        </div>
        {!fromOther && <PhotoField label="Imagem" value={image} onChange={setImage} folder="compras" max={1} />}
        <TextArea label="Descrição" value={f.description} onChange={set('description')} rows={2} />
        <TextArea label="Observações" value={f.notes} onChange={set('notes')} rows={2} />
        <div className="flex flex-wrap items-center justify-end gap-2">
          {!row && (
            <>
              <FlowAnother flow={flow} />
              <Button variant="secondary" onClick={onClose}>
                Cancelar
              </Button>
            </>
          )}
          <span className={row ? 'mr-auto flex gap-2' : 'hidden'}>
            {row && row.status !== 'comprado' && (
              <Button variant="secondary" onClick={() => onBuy(row)}>
                <ShoppingBasket aria-hidden className="h-4 w-4" /> Marcar comprado
              </Button>
            )}
            {s && (
              <Button variant="ghost" onClick={() => (food.removeShop.mutate(s, 'Item tirado das Compras'), onClose())}>
                {fromOther ? 'Tirar das Compras' : 'Excluir'}
              </Button>
            )}
          </span>
          <Button type="submit" disabled={!f.name.trim()}>
            {row ? 'Salvar' : 'Criar'}
          </Button>
        </div>
      </form>
    </>
  )
}

/* ─────────────────────────────── Listas ─────────────────────────────── */

function ListsView({ food, onList }: { food: Food; onList: (id: string) => void }) {
  const [add, setAdd] = useState(false)
  type LRow = (typeof food.lists)[number]
  const columns: NCol<LRow>[] = [
    { key: 'name', label: 'Lista', fixed: true, cell: (l) => <button type="button" className="fd-link font-semibold" onClick={() => onList(l.id)}>{l.name}</button>, sort: (l) => l.name.toLowerCase() },
    textCol('created', 'Criada', (l) => longDate(l.createdAt.slice(0, 10))),
    textCol('planned', 'Planejada', (l) => (l.plannedFor ? longDate(l.plannedFor) : null)),
    textCol('cat', 'Categoria', (l) => l.category ?? null),
    textCol('store', 'Estabelecimento', (l) => l.store ?? null),
    { key: 'n', label: 'Itens', cell: (l) => { const t = food.listTotals(l.id); return <span className="tabular-nums">{t.done}/{t.rows.length}</span> } },
    { key: 'est', label: 'Estimado', cell: (l) => <span className="tabular-nums">{fmtMoney(food.listTotals(l.id).est)}</span>, footer: (ls) => `estimado ${fmtMoney(round(ls.filter((l) => l.status === 'aberta').reduce((t, l) => t + food.listTotals(l.id).est, 0)))}` },
    { key: 'paid', label: 'Pago', cell: (l) => <span className="tabular-nums">{fmtMoney(food.listTotals(l.id).paid)}</span>, footer: (ls) => `pago ${fmtMoney(round(ls.reduce((t, l) => t + food.listTotals(l.id).paid, 0)))}` },
    textCol('status', 'Status', (l) => (l.status === 'aberta' ? 'Aberta' : 'Concluída'), { chipColor: (l) => (l.status === 'aberta' ? '#4f6fb0' : '#4e8a6a') }),
    textCol('fin', 'Finanças', (l) => (l.expenseId ? 'Lançada' : null), { chipColor: () => '#4e8a6a' }),
  ]
  return (
    <>
      <div>
        <Button onClick={() => setAdd(true)}>
          <ListPlus aria-hidden className="h-4 w-4" /> Nova lista
        </Button>
      </div>
      <NotionTable label="Listas de compras" rows={food.lists} columns={columns} rowKey={(l) => l.id} searchText={(l) => `${l.name} ${l.notes ?? ''}`} countLabel={(n) => `${n} listas`} empty="Nenhuma lista ainda." />
      {add && <ListDialog food={food} list={null} onClose={() => setAdd(false)} onCreated={onList} />}
    </>
  )
}

/* ─────────────────────────────── Início ─────────────────────────────── */

/** Presentes ↔ aniversários (23/12): os aniversários dos próximos 30 dias, com “+ presente” (vira um item de Compras com a data). */
function GiftsAhead({ food }: { food: Food }) {
  const { data } = useCalendarData()
  const today = todayISO()
  const out: { id: string; title: string; day: string }[] = []
  for (let i = 0; i <= 30; i++) {
    const d = addDaysISO(today, i)
    for (const it of calendarItemsOn(data, d, null)) if (it.kind === 'event' && it.eventKind === 'aniversario' && !out.some((o) => o.id === it.id)) out.push({ id: it.id, title: it.title, day: d })
  }
  if (!out.length) return null
  const giftOf = (o: { id: string; day: string }) => food.shop.find((x) => x.origin === 'aniversario' && x.originId === o.id && x.dueDate === o.day)
  return (
    <section className="fd-sec" aria-label="Aniversários chegando">
      <h3>Aniversários chegando</h3>
      <div className="flex flex-col gap-1">
        {out.map((o) => {
          const gift = giftOf(o)
          return (
            <div key={o.id + o.day} className="flex flex-wrap items-center gap-2 text-sm">
              <Gift aria-hidden className="h-4 w-4 text-muted" />
              <b>{o.title}</b>
              <span className="text-muted">{longDate(o.day)}</span>
              {gift ? (
                <Cap text={`presente: ${SHOP_STATUS_LABELS[gift.status].toLowerCase()}`} color={STATUS_COLORS[gift.status]} />
              ) : (
                <Button size="sm" variant="secondary" className="ml-auto" onClick={() => food.insertShop.mutate({ kind: 'geral', name: `Presente: ${o.title}`.slice(0, 200), category: 'Presentes', dueDate: o.day, origin: 'aniversario', originId: o.id, sources: [], status: 'desejado', position: Date.now() } as never)}>
                  <Plus aria-hidden className="h-4 w-4" /> presente
                </Button>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function ShopHome({ food, g }: { food: Food; g: General }) {
  const navigate = useNavigate()
  const [list, setList] = useState(false)
  const ym = todayISO().slice(0, 7)
  const pend = g.rows.filter((r) => r.status === 'desejado' || r.status === 'pendente')
  const sel = g.rows.filter((r) => r.status === 'selecionado')
  const market = food.shop.filter((s) => s.kind === 'mercado' && s.status !== 'comprado' && s.status !== 'cancelado')
  const open = food.lists.filter((l) => l.status === 'aberta')
  const boughtMonth = round(food.shop.filter((s) => s.status === 'comprado' && s.boughtOn?.startsWith(ym)).reduce((t, s) => t + (s.paid ?? 0), 0), 2)
  return (
    <>
      <SubpageHub parent="mercado" label="Partes de Compras" info={{ 'compras-gerais': `${pend.length} pendentes`, 'compras-mercado': `${market.length} para comprar`, 'compras-listas': `${open.length} abertas` }} />
      <div className="fd-stats">
        <div className="fd-stat"><small>Quero comprar</small><b>{pend.length}</b></div>
        <div className="fd-stat"><small>Selecionados</small><b>{sel.length}{sel.length ? ` · ${fmtMoney(round(sel.reduce((t, r) => t + (r.price ?? 0), 0)))}` : ''}</b></div>
        <div className="fd-stat"><small>Mercado (listas abertas)</small><b>{fmtMoney(round(open.reduce((t, l) => t + food.listTotals(l.id).est, 0)))}</b></div>
        <div className="fd-stat"><small>Comprado neste mês</small><b>{fmtMoney(boughtMonth)}</b><small>valores pagos registrados</small></div>
      </div>
      <GiftsAhead food={food} />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void navigate({ to: '/pilares/financas/compras/gerais' as never })}>
          <Plus aria-hidden className="h-4 w-4" /> Item
        </Button>
        <Button variant="secondary" onClick={() => setList(true)}>
          <ListPlus aria-hidden className="h-4 w-4" /> Lista
        </Button>
        <Button variant="secondary" onClick={() => void navigate({ to: '/pilares/financas/compras/mercado' as never })}>
          <ShoppingBasket aria-hidden className="h-4 w-4" /> Mercado
        </Button>
      </div>
      <section className="fd-sec">
        <h3>Listas abertas</h3>
        {open.length ? (
          <div className="fd-lists">
            {open.map((l) => {
              const t = food.listTotals(l.id)
              return (
                <button key={l.id} type="button" className="fd-listcard" onClick={() => void navigate({ to: '/pilares/financas/compras/listas' as never, search: { lista: l.id } as never })}>
                  <b>{l.name}</b>
                  <span className="text-sm text-muted">{[l.plannedFor ? longDate(l.plannedFor) : null, l.store].filter(Boolean).join(' · ') || 'sem data'}</span>
                  <span className="fd-bar" aria-hidden><b style={{ width: `${t.rows.length ? (t.done / t.rows.length) * 100 : 0}%` }} /></span>
                  <span className="text-sm">{t.done}/{t.rows.length} · estimado {fmtMoney(t.est)}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <p className="m-0 text-sm text-muted">Nenhuma lista aberta.</p>
        )}
      </section>
      <section className="fd-sec">
        <h3>Selecionados para comprar</h3>
        {sel.length ? (
          <div className="flex flex-wrap gap-1">
            {sel.map((r) => <Cap key={r.key} text={`${r.name}${r.price != null ? ` · ${fmtMoney(r.price)}` : ''}`} color={ORIGIN_COLOR[r.origin]} />)}
          </div>
        ) : (
          <p className="m-0 text-sm text-muted">Nada selecionado. Em Compras gerais, mude o status para “Selecionado”.</p>
        )}
      </section>
      {list && <ListDialog food={food} list={null} onClose={() => setList(false)} onCreated={(id) => void navigate({ to: '/pilares/financas/compras/listas' as never, search: { lista: id } as never })} />}
    </>
  )
}
