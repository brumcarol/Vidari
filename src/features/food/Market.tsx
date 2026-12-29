import type { FoodItem } from '@/domain/entities'
import { useCollection } from '@/data/hooks'
import { ReviewWriter, type WriterTarget } from '../watch/ReviewWriter'
import { purchaseTarget } from '../reviews/ReviewsHub'
import { StockShape } from './Shapes'
import { UnitField, UnitSelect } from './UnitSelect'
import { fold } from '@/lib/search'
import { FlowAnother, useCreateFlow } from '../common/createFlow'
import { Fragment, useMemo, useRef, useState, type PointerEvent } from 'react'
import { CalendarCheck, CalendarDays, CalendarRange, Check, ChefHat, ChevronLeft, ChevronRight, GripVertical, Heart, NotebookPen, PackageOpen, Pencil, Plus, Repeat, ShoppingBasket, Sparkles, SprayCan, Flame, StickyNote, Sun, Trash2, type LucideIcon } from 'lucide-react'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import { PickOrNew } from '../common/PickOrNew'
import { wishOpen, type FoodMeal, type MealSlot, type ShopItem, type ShopList, type WishlistItem } from '@/domain/entities'
import { addDays, avgUnitPrice, consolidate, isProduct, convertQty, daysBetween, fmtMoney, fmtQty, intoStock, MEAL_SLOT_LABELS, needsOf, needsOfMeals, PLAN_SLOTS, purchasesOf, restockQty, round, toBuy, weekStart, type Consolidated } from '@/domain/food'
import { catsOf } from '@/domain/finance'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useFinSettings } from '../finance/useFinance'
import { longDate } from '../reading/BookArea'
import { CountChips } from '../common/Toolbar'
import { SearchBox } from '../common/SearchBox'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { ForeignView } from '../catalog/ForeignView'
import { NO_DATES } from '../catalog/adapters'
import { allViewOptions, type AnyView } from '../catalog/options'
import type { GItem } from '../catalog/ItemViews'
import { PartsHub } from '../common/SubpageHub'
import { Photo } from '../explore/PhotoField'
import { toast } from '@/design-system/components/Toaster'
import { TripDialog } from './TripDialog'
import { usePurchase } from './purchase'
import { Cap, ItemPicker, num, numIn } from './parts'
import type { Food } from './useFood'

const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
const PRESET_ICONS: Record<string, LucideIcon> = { 'Compra do mês': CalendarDays, 'Compra da semana': CalendarRange, 'Reposição de casa': PackageOpen, Alimentação: ChefHat, Limpeza: SprayCan, Beleza: Sparkles, Espiritualidade: Flame, 'Compras específicas': StickyNote, 'Compra rápida': ShoppingBasket }
export const LIST_PRESETS = ['Compra do mês', 'Compra da semana', 'Reposição de casa', 'Alimentação', 'Limpeza', 'Beleza', 'Espiritualidade', 'Compras específicas', 'Compra rápida']

/** No carrinho: pegou, mas a compra ainda não terminou (só então entra no estoque). */
export const inCart = (s: ShopItem) => s.status === 'selecionado' && s.boughtQty != null
/** g e ml são contados por embalagem (1 pacote de 500 g); o resto, pela própria quantidade. */
const packOf = (s: ShopItem) => (/^(g|ml|mg)$/i.test(s.unit ?? '') ? s.qty || 1 : 1)
const countOf = (s: ShopItem) => round((s.boughtQty ?? 0) / packOf(s), 3)

/** Quanto costuma custar uma unidade (ou embalagem): a média das últimas compras do estoque ou, sem cadastro, das vezes que comprou com esse nome. */
export function usualPrice(food: Food, s: ShopItem): number | null {
  const it = s.itemId ? food.byId.get(s.itemId) : undefined
  const avg = it ? avgUnitPrice(food.moves, it.id) : null
  if (it && avg != null) return round(avg * (convertQty(packOf(s), s.unit, it.unit) ?? packOf(s)), 2)
  const same = food.shop
    .filter((x) => x.status === 'comprado' && x.paid != null && x.boughtQty && fold(x.name) === fold(s.name))
    .sort((a, b) => (b.boughtOn ?? '').localeCompare(a.boughtOn ?? ''))
    .slice(0, 3)
  return same.length ? round(same.reduce((t, x) => t + x.paid! / (countOf(x) || 1), 0) / same.length, 2) : null
}

/** Quanto deve custar o que está na lista: o de costume vezes a quantidade ou, sem compra ainda, o preço que ela escreveu. */
export function estimate(food: Food, s: ShopItem): number | null {
  const u = usualPrice(food, s)
  return u != null ? round(u * ((s.qty || 1) / packOf(s)), 2) : (s.priceEst ?? null)
}

/** Há quanto tempo comprou: pelo estoque ou pela última compra com o mesmo nome. */
export function boughtAgo(food: Food, s: ShopItem, today: string): string {
  const days = [s.itemId ? purchasesOf(food.moves, s.itemId)[0]?.day : null, ...food.shop.filter((x) => x.id !== s.id && x.status === 'comprado' && fold(x.name) === fold(s.name)).map((x) => x.boughtOn)].filter((d): d is string => !!d).sort()
  const last = days.at(-1)
  if (!last) return 'primeira vez'
  const n = Math.max(0, Math.round((Date.parse(today) - Date.parse(last)) / 86400000))
  return n === 0 ? 'comprou hoje' : n === 1 ? 'comprou ontem' : n < 60 ? `comprou há ${n} dias` : `comprou há ${Math.round(n / 30)} meses`
}

/** Peguei ou devolvi: o preço já vem com o que costuma custar; ela troca pelo de lá. */
export function toggleCart(food: Food, s: ShopItem) {
  const patch = (p: Partial<ShopItem>) => food.updateShop.mutate({ id: s.id, patch: p })
  if (inCart(s) || s.status === 'comprado') return patch({ status: 'pendente', boughtQty: null, paid: null })
  const boughtQty = /^(g|ml|mg)$/i.test(s.unit ?? '') ? packOf(s) : s.qty || 1
  const u = usualPrice(food, s)
  patch({ status: 'selecionado', boughtQty, paid: u != null ? round(u * (boughtQty / packOf(s)), 2) : null })
}

/** A foto do produto (do item ou do cadastro) ou, sem foto, o desenho dele. */
export function ShopPic({ food, s }: { food: Food; s: Pick<ShopItem, 'name' | 'itemId' | 'category' | 'image'> }) {
  const it = s.itemId ? food.byId.get(s.itemId) : undefined
  const src = s.image ?? it?.photo
  const shape = <StockShape it={{ ...it, name: s.name, marketCat: it?.marketCat ?? s.category, stock: 6, stockIdeal: 6 } as Parameters<typeof StockShape>[0]['it']} />
  return <span className="mk-pic" aria-hidden>{src ? <Photo src={src} alt="" fallback={shape} /> : shape}</span>
}

/** O preço de lá (de uma unidade ou embalagem); o total da linha é ele vezes quantas pegou. */
function PriceInput({ s, onSave }: { s: ShopItem; onSave: (unit: number | null) => void }) {
  const n = countOf(s) || 1
  const [txt, setTxt] = useState(s.paid != null ? round(s.paid / n, 2).toFixed(2).replace('.', ',') : '')
  return (
    <label className="mk-price">
      <span>R$</span>
      <input aria-label={`Preço de ${s.name}`} value={txt} inputMode="decimal" placeholder="0,00" onChange={(e) => setTxt(e.target.value)} onBlur={() => { const v = num(txt); if (v !== (s.paid != null ? round(s.paid / n, 2) : null)) onSave(v) }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
    </label>
  )
}

type LView = 'cards' | AnyView
const LIST_VIEWS = allViewOptions<'cards'>(['cards'], { cards: 'cada lista num cartão, com os desenhos dos itens' }, { cards: 'Cartões' }, { things: true })
const LIST_DEFAULTS: LView[] = ['cards', 'sheet']

const listItem = (food: Food, l: ShopList, onOpen: () => void): GItem => {
  const t = food.listTotals(l.id)
  const open = l.status === 'aberta'
  const color = open ? '#4f6fb0' : '#4e8a6a'
  return {
    key: l.id,
    title: l.name,
    color,
    status: { label: open ? 'Aberta' : 'Comprada', color },
    facts: [
      { label: 'Itens', value: open ? `${t.done} de ${t.rows.length}` : String(t.rows.length) },
      { label: 'Previsto', value: fmtMoney(t.est) },
      ...(t.paid ? [{ label: 'Pago', value: fmtMoney(t.paid) }] : []),
      ...(l.store ? [{ label: 'Onde', value: l.store }] : []),
      ...(l.category ? [{ label: 'Categoria', value: l.category }] : []),
      ...(l.expenseId ? [{ label: 'Finanças', value: 'lançada' }] : []),
    ],
    when: l.doneOn ? longDate(l.doneOn) : l.plannedFor ? longDate(l.plannedFor) : null,
    note: t.rows.slice(0, 8).map((x) => x.name).join(', ') || null,
    group: { key: l.category ?? '', label: l.category ?? 'Sem categoria', color },
    done: !open,
    onOpen,
  }
}

/** As listas em qualquer visualização (Mercado e Listas): a régua à esquerda; busca, olho e botões à direita (27/12). */
export function useListViews(pageKey: string, label: string) {
  const views = usePageViews(pageKey, 'food', LIST_VIEWS, LIST_DEFAULTS)
  const [picked, setPicked] = useState<LView | null>(null)
  const [q, setQ] = useState('')
  const view: LView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'cards')
  const match = (food: Food) => (l: ShopList) => !q || fold(`${l.name} ${l.store ?? ''} ${l.category ?? ''} ${l.notes ?? ''} ${food.shop.filter((x) => x.listId === l.id).map((x) => x.name).join(' ')}`).includes(fold(q))
  return {
    view,
    match,
    q,
    tabs: <ViewTabs label={`Visualização: ${label}`} options={LIST_VIEWS} enabled={views.enabled} value={view} onChange={setPicked} />,
    tools: (
      <>
        <SearchBox className="tb-search" label="Buscar nas listas" value={q} onChange={setQ} />
        <ViewsMenu pageLabel={label} options={LIST_VIEWS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
      </>
    ),
    body: (food: Food, lists: ShopList[], onList: (id: string) => void) => (
      <ForeignView key={view} id={view as AnyView} data={NO_DATES} today={todayISO()} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} items={lists.map((l) => listItem(food, l, () => onList(l.id)))} />
    ),
  }
}

/** Segurar um item sem lista e soltar em cima de uma lista (mouse e dedo). Quem usa teclado troca a lista tocando no item. */
function useDropOnList(onDrop: (id: string, listId: string) => void) {
  const [drag, setDrag] = useState<{ id: string; name: string; x: number; y: number; over: string | null } | null>(null)
  const start = useRef<{ x: number; y: number } | null>(null)
  const listAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop-list]')?.dataset.dropList ?? null
  const grip = (s: ShopItem) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      start.current = { x: e.clientX, y: e.clientY }
      setDrag({ id: s.id, name: s.name, x: e.clientX, y: e.clientY, over: null })
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (!start.current) return
      // perto da borda da tela, a página acompanha o dedo
      if (e.clientY < 90) window.scrollBy(0, -14)
      else if (e.clientY > window.innerHeight - 90) window.scrollBy(0, 14)
      setDrag({ id: s.id, name: s.name, x: e.clientX, y: e.clientY, over: listAt(e.clientX, e.clientY) })
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      if (!start.current) return
      start.current = null
      const to = listAt(e.clientX, e.clientY)
      setDrag(null)
      if (to) onDrop(s.id, to)
    },
    onPointerCancel: () => ((start.current = null), setDrag(null)),
  })
  return { drag, grip }
}

/**
 * O Mercado (um só): Alimentação mostra só a comida; Compras mostra tudo (casa, limpeza, lavanderia…) e também os itens
 * das Compras gerais que estão numa lista. As listas, os itens e o histórico são os mesmos nas duas portas.
 * 23/12: em nota, com o que pegou × o preço de lá, somando ao lado do previsto.
 */
export function MarketView({ food, scope, listId, onList, onOpen }: { food: Food; scope: 'alimentacao' | 'tudo'; listId?: string; onList: (id: string | null) => void; onOpen: (id: string) => void }) {
  const [gen, setGen] = useState(false)
  const [trip, setTrip] = useState(false)
  const [add, setAdd] = useState(false)
  const [editList, setEditList] = useState<ShopList | 'new' | null>(null)
  const [done, setDone] = useState(false)
  const [edit, setEdit] = useState<ShopItem | null>(null)
  const [hist, setHist] = useState(false)
  const lv = useListViews('mercado-listas', 'Mercado')
  const list = listId ? food.lists.find((l) => l.id === listId) : undefined
  const visible = (s: ShopItem) => (scope === 'tudo' ? s.kind === 'mercado' || !!s.listId : s.kind === 'mercado' && food.isFood(s))
  const open = food.lists.filter((l) => l.status === 'aberta')
  const rows = food.shop.filter((s) => s.status !== 'cancelado' && (list ? s.listId === list.id : visible(s) && !s.listId && s.status !== 'comprado'))
  const sum = (l: ShopItem[], k: 'priceEst' | 'paid') => round(l.reduce((t, s) => t + (s[k] ?? 0), 0), 2)
  const cart = rows.filter(inCart)
  const got = rows.filter((s) => inCart(s) || s.status === 'comprado')
  const closed = list?.status === 'concluida'
  const groups = useMemo(() => {
    const g = new Map<string, { label: string; order: number; rows: ShopItem[] }>()
    for (const s of rows) {
      const mc = food.marketCatOf(s.category)
      const key = mc?.id ?? (s.kind === 'geral' ? `g:${s.category ?? ''}` : '—')
      const label = mc ? mc.label : s.kind === 'geral' ? (s.category ?? 'Compras gerais') : 'Sem categoria'
      const cur = g.get(key) ?? { label, order: mc ? food.marketCats.indexOf(mc) : 900, rows: [] }
      cur.rows.push(s)
      g.set(key, cur)
    }
    return [...g.values()].sort((a, b) => a.order - b.order).map((x) => ({ ...x, rows: x.rows.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')) }))
  }, [rows, food])
  const patch = (s: ShopItem, p: Partial<ShopItem>) => food.updateShop.mutate({ id: s.id, patch: p })
  const toggle = (s: ShopItem) => toggleCart(food, s)
  const setCount = (s: ShopItem, n: number) => {
    const unit = s.paid != null && countOf(s) ? s.paid / countOf(s) : null
    patch(s, { boughtQty: round(n * packOf(s), 3), paid: unit != null ? round(unit * n, 2) : null })
  }
  // sem lista escolhida, a página mostra as listas; os itens soltos (sem lista) viram um cartão
  const [loose, setLoose] = useState(false)
  const looseRows = food.shop.filter((x) => visible(x) && !x.listId && x.status !== 'cancelado' && x.status !== 'comprado')
  const inside = !!list || loose
  const dnd = useDropOnList((id, listId) => {
    const s = food.shop.find((x) => x.id === id)
    const to = food.lists.find((l) => l.id === listId)
    if (!s || !to) return
    food.updateShop.mutate({ id, patch: { listId } })
    toast({ message: `${s.name} foi para ${to.name}` })
  })
  const openShown = open.filter(lv.match(food))
  const looseShown = looseRows.filter((x) => !lv.q || fold(x.name).includes(fold(lv.q)))
  const usual = (s: ShopItem) => usualPrice(food, s)
  const leave = () => (setLoose(false), onList(null))
  const created = (id: string, addNow = false) => {
    setHist(false)
    onList(id)
    if (addNow) setAdd(true)
  }
  return (
    <>
      <TripDialog open={trip} onOpenChange={setTrip} listId={list && !closed ? list.id : null} />
      {!inside && (
        <PartsHub
          label="Partes do Mercado"
          parts={[
            { key: 'abertas', label: 'Para comprar', icon: 'list-checks', color: '#3f6fa8', info: `${open.length} ${open.length === 1 ? 'lista' : 'listas'}`, onOpen: () => setHist(false) },
            { key: 'hist', label: 'Histórico', icon: 'repeat', color: '#6a4c93', info: `${food.lists.filter((l) => l.status === 'concluida').length} compras`, onOpen: () => setHist(true) },
          ]}
        />
      )}
      <div className="page-toolbar">
        {inside ? (
          <Button size="sm" variant="secondary" onClick={leave}>
            <ChevronLeft aria-hidden /> Listas
          </Button>
        ) : hist ? (
          <h2 className="mk-h">Histórico</h2>
        ) : (
          lv.tabs
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {!inside && !hist && lv.tools}
          <Button size="sm" variant="secondary" onClick={() => setTrip(true)}>
            <CalendarDays aria-hidden /> Agendar ida
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setEditList('new')}>
            <Pencil aria-hidden /> Escrever lista
          </Button>
          <Button size="sm" onClick={() => setGen(true)}>
            <Sparkles aria-hidden /> Gerar lista
          </Button>
        </div>
      </div>
      {!inside && hist ? (
        <MarketHistory food={food} scope={scope} onList={onList} onOpen={onOpen} onRepeat={(l) => created(repeatList(food, l))} />
      ) : !inside ? (
        <>
          {looseShown.length > 0 && (
            <section className="mk-loose" aria-label="Itens sem lista">
              <header>
                <h2>Itens sem lista</h2>
                {open.length > 0 && <small>segure e arraste para dentro de uma lista</small>}
                <button type="button" className="mk-more" onClick={() => setLoose(true)}>
                  comprar sem lista
                </button>
              </header>
              <ul>
                {looseShown.map((s) => (
                  <li key={s.id} className={cn(dnd.drag?.id === s.id && 'is-drag')}>
                    <span className="mk-grip" title="Segure e arraste" aria-hidden {...dnd.grip(s)}>
                      <GripVertical />
                      <ShopPic food={food} s={s} />
                    </span>
                    <button type="button" onClick={() => setEdit(s)} aria-label={`Editar ${s.name}`}>
                      {s.name}
                      {s.qty != null && <small>{fmtQty(s.qty, s.unit)}</small>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {openShown.length ? (
            lv.view === 'cards' ? (
              <ul className="mk-lists" aria-label="Listas para comprar">
                {openShown.map((l) => (
                  <ListCard key={l.id} id={l.id} over={dnd.drag?.over === l.id} food={food} name={l.name} sub={[l.plannedFor ? `para ${longDate(l.plannedFor)}` : null, l.store].filter(Boolean).join(' · ')} rows={food.shop.filter((x) => x.listId === l.id && x.status !== 'cancelado')} onOpen={() => onList(l.id)} />
                ))}
              </ul>
            ) : (
              lv.body(food, openShown, onList)
            )
          ) : (
            <div className="card fd-empty">{lv.q ? 'Nenhuma lista com esse nome.' : 'Nenhuma lista para comprar. Escreva uma ou monte pelo cardápio em Gerar lista.'}</div>
          )}
          {dnd.drag && (
            <span className="mk-ghost" style={{ left: dnd.drag.x, top: dnd.drag.y }} aria-hidden>
              {dnd.drag.name}
            </span>
          )}
        </>
      ) : (
        <div className="mk-note">
          <section aria-label={list ? `Lista ${list.name}` : 'Itens sem lista'}>
            <header>
              <h2>{list ? list.name : 'Itens sem lista'}</h2>
              <small>{rows.length ? `${got.length} de ${rows.length} ${closed ? 'comprados' : 'no carrinho'}` : ''}</small>
              {list && (
                <button type="button" className="icon-btn" aria-label="Editar lista" onClick={() => setEditList(list)}>
                  <Pencil aria-hidden className="h-4 w-4" />
                </button>
              )}
            </header>
            {list && (
              <p className="mk-sub">
                {[list.plannedFor ? `planejada para ${longDate(list.plannedFor)}` : null, list.store, list.category, closed ? `concluída${list.doneOn ? ` em ${longDate(list.doneOn)}` : ''}` : null, list.expenseId ? 'lançada em Finanças' : null, list.notes].filter(Boolean).join(' · ')}
              </p>
            )}
            {rows.length ? (
              <>
                <div className="mk-row is-head" aria-hidden>
                  <span />
                  <span />
                  <small>Item</small>
                  <small>Peguei</small>
                  <small>Preço de lá</small>
                  <small>Total</small>
                </div>
                {groups.map((g) => (
                  <Fragment key={g.label}>
                    {groups.length > 1 && <h3 className="mk-cat">{g.label}</h3>}
                    {g.rows.map((s) => {
                      const on = inCart(s) || s.status === 'comprado'
                      const why = s.sources.filter((x) => x.t !== 'avulso')
                      const pack = packOf(s)
                      const n = countOf(s)
                      const step = Number.isInteger(n) ? 1 : 0.5
                      return (
                        <div key={s.id} className={cn('mk-row', on && 'is-on')} role="group" aria-label={s.name}>
                          <button type="button" className="mk-ck" aria-pressed={on} disabled={closed} aria-label={`${on ? 'Desmarcar' : 'Peguei'}: ${s.name}`} onClick={() => toggle(s)}>
                            {on && <Check aria-hidden />}
                          </button>
                          <ShopPic food={food} s={s} />
                          <button type="button" className="mk-item" onClick={() => setEdit(s)} aria-label={`Editar ${s.name}`}>
                            <b>{s.name}</b>
                            <small>{[s.qty != null ? `precisa de ${fmtQty(s.qty, s.unit)}` : null, usual(s) != null ? `costuma custar ${fmtMoney(usual(s))}` : s.priceEst != null ? `previsto ${fmtMoney(s.priceEst)}` : null].filter(Boolean).join(', ')}</small>
                            {why.length > 0 && <small className="mk-why">para {[...new Set(why.map((x) => x.label))].slice(0, 2).join(', ')}{why.length > 2 ? '…' : ''}</small>}
                          </button>
                          {inCart(s) ? (
                            <>
                              <span className="mk-count" role="group" aria-label={`Quantos peguei de ${s.name}`}>
                                <button type="button" aria-label="Menos" disabled={n <= step} onClick={() => setCount(s, round(n - step, 3))}>
                                  −
                                </button>
                                <span title={pack > 1 ? `${n} de ${fmtQty(pack, s.unit)}` : undefined}>{fmtQty(n, pack > 1 ? null : s.unit)}</span>
                                <button type="button" aria-label="Mais" onClick={() => setCount(s, round(n + step, 3))}>
                                  +
                                </button>
                              </span>
                              <PriceInput key={`${s.id}-${s.paid}`} s={s} onSave={(u) => patch(s, { paid: u == null ? null : round(u * n, 2) })} />
                              <b className="mk-tot">{s.paid != null ? fmtMoney(s.paid) : '—'}</b>
                            </>
                          ) : on ? (
                            <>
                              <span className="mk-done">{s.boughtQty != null ? fmtQty(s.boughtQty, s.unit) : ''}</span>
                              <span />
                              <b className="mk-tot">{s.paid != null ? fmtMoney(s.paid) : '—'}</b>
                            </>
                          ) : (
                            <small className="mk-hint">{closed ? 'não comprei' : 'toque quando pegar'}</small>
                          )}
                        </div>
                      )
                    })}
                  </Fragment>
                ))}
              </>
            ) : (
              <p className="text-sm text-muted">Nada para comprar aqui. Use “Gerar lista” para trazer o que o cardápio, as receitas e o estoque pedem.</p>
            )}
            {!closed && (
              <button type="button" className="mk-plus" onClick={() => setAdd(true)}>
                <Plus aria-hidden /> Pôr mais alguma coisa na lista
              </button>
            )}
          </section>
          <aside aria-label="Total da compra">
            <p>
              <small>{closed ? 'Total pago' : 'No carrinho'}</small>
              <b className="mk-big">{fmtMoney(sum(got, 'paid'))}</b>
              {got.some((s) => s.paid == null) && <small>{got.filter((s) => s.paid == null).length} sem preço ainda</small>}
            </p>
            <p>
              <small>Estimado da lista</small>
              <b>{fmtMoney(round(rows.reduce((t, s) => t + (s.priceEst ?? (usual(s) ?? 0) * Math.max(1, (s.qty ?? 1) / packOf(s))), 0), 2))}</b>
            </p>
            <div className="mk-acts">
              {!closed && (
                <Button disabled={!cart.length && !(list && got.length)} onClick={() => setDone(true)}>
                  Comprar
                </Button>
              )}
              {closed && !list!.expenseId && <Button onClick={() => setDone(true)}>Lançar em Finanças</Button>}
              {closed && (
                <Button variant="secondary" onClick={() => created(repeatList(food, list!))}>
                  <Repeat aria-hidden /> Repetir
                </Button>
              )}
            </div>
          </aside>
        </div>
      )}
      <GenerateDialog food={food} open={gen} onClose={() => setGen(false)} initial={{ mode: 'semana', from: weekStart(todayISO()), to: addDays(weekStart(todayISO()), 6) }} listId={list?.status === 'aberta' ? list.id : undefined} onCreated={onList} />
      {add && <AddMarketItem food={food} scope={scope} listId={list?.status === 'aberta' ? list.id : null} onClose={() => setAdd(false)} />}
      {editList && <ListDialog food={food} list={editList === 'new' ? null : editList} onClose={() => setEditList(null)} onCreated={(id, empty) => created(id, empty)} onDeleted={leave} />}
      {done && <FinishDialog food={food} list={list ?? null} rows={rows} onClose={(ok) => (setDone(false), ok && (leave(), setHist(true)))} />}
      {edit && <EditMarketItem food={food} s={edit} onClose={() => setEdit(null)} onOpen={(id) => (setEdit(null), onOpen(id))} />}
    </>
  )
}

/** Mudar um item da lista: quantidade, previsto, categoria, em que lista está. */
function EditMarketItem({ food, s, onClose, onOpen }: { food: Food; s: ShopItem; onClose: () => void; onOpen: (id: string) => void }) {
  const [f, setF] = useState({ name: s.name, qty: numIn(s.qty), unit: s.unit ?? '', priceEst: numIn(s.priceEst), category: s.category ?? '', listId: s.listId ?? '' })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))
  return (
    <Dialog side open onOpenChange={(o) => !o && onClose()} title={s.name}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          food.updateShop.mutate({ id: s.id, patch: { name: f.name.trim().slice(0, 200) || s.name, qty: num(f.qty), unit: f.unit.trim() || null, priceEst: num(f.priceEst), category: f.category || null, listId: f.listId || null } })
          onClose()
        }}
      >
        {!s.itemId && <TextField label="Nome" value={f.name} onChange={set('name')} />}
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Quantidade" value={f.qty} onChange={set('qty')} inputMode="decimal" />
          <UnitField value={f.unit} onChange={(unit) => setF((x) => ({ ...x, unit }))} />
        </div>
        <TextField label="Quanto acho que vai custar (R$)" value={f.priceEst} onChange={set('priceEst')} inputMode="decimal" />
        {s.kind === 'mercado' && <SelectField label="Categoria" value={f.category} onChange={set('category')} options={[{ value: '', label: '—' }, ...food.marketCats.filter((c) => !c.gerais).map((c) => ({ value: c.id, label: `${c.emoji} ${c.label}` }))]} />}
        <SelectField label="Lista" value={f.listId} onChange={set('listId')} options={[{ value: '', label: 'Sem lista' }, ...food.lists.filter((l) => l.status === 'aberta' || l.id === s.listId).map((l) => ({ value: l.id, label: l.name }))]} />
        {s.sources.length > 0 && <p className="m-0 text-sm text-muted">Para: {s.sources.map((x) => x.label).join(', ')}</p>}
        <div className="flex flex-wrap gap-2">
          {s.itemId && (
            <Button size="sm" variant="secondary" onClick={() => onOpen(s.itemId!)}>
              Abrir a página
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => (food.removeShop.mutate(s, `${s.name} saiu da lista`), onClose())}>
            <Trash2 aria-hidden /> Tirar da lista
          </Button>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit">Salvar</Button>
        </div>
      </form>
    </Dialog>
  )
}

/** Terminar a compra: o que está no carrinho vira comprado, entra no estoque com o preço e (se ela quiser) vai para Finanças, uma vez só. */
/** Uma lista em cartão: o nome, os desenhos dos itens, o resumo e o total. */
export function ListCard({ food, id, over, name, sub, rows, paid, onOpen }: { food: Food; id?: string; over?: boolean; name: string; sub: string; rows: ShopItem[]; paid?: number; onOpen: () => void }) {
  const est = round(rows.reduce((t, r) => t + (r.priceEst ?? 0), 0), 2)
  const got = rows.filter((r) => inCart(r) || r.status === 'comprado').length
  return (
    <li data-drop-list={id} className={over ? 'is-over' : undefined}>
      <button type="button" className="mk-list" onClick={onOpen} aria-label={`Abrir a lista ${name}`}>
        <span className="mk-pics" aria-hidden>
          {rows.slice(0, 4).map((r) => (
            <ShopPic key={r.id} food={food} s={r} />
          ))}
          {!rows.length && <span><ShoppingBasket /></span>}
        </span>
        <b>{name}</b>
        {sub && <small>{sub}</small>}
        <span className="mk-sum">{rows.length ? rows.slice(0, 6).map((r) => r.name).join(', ') + (rows.length > 6 ? ` e mais ${rows.length - 6}` : '') : 'ainda sem itens'}</span>
        {paid == null && rows.length > 0 && <span className="fd-bar" aria-hidden><b style={{ width: `${(got / rows.length) * 100}%` }} /></span>}
        <span className="mk-foot">
          <small>{paid != null ? `${rows.length} ${rows.length === 1 ? 'item' : 'itens'}` : got ? `${got} de ${rows.length} no carrinho` : `${rows.length} ${rows.length === 1 ? 'item' : 'itens'}`}</small>
          <b>{paid != null ? fmtMoney(paid) : est ? `previsto ${fmtMoney(est)}` : ''}</b>
        </span>
      </button>
    </li>
  )
}

/** Repetir uma compra: a mesma lista de novo, aberta, com os itens por pegar. */
function repeatList(food: Food, l: ShopList): string {
  const id = food.insertList.mutate({ name: l.name, status: 'aberta', category: l.category ?? null, store: l.store ?? null, position: Date.now() })
  food.shop
    .filter((s) => s.listId === l.id && s.status !== 'cancelado')
    .forEach((s, i) => food.insertShop.mutate({ kind: s.kind, listId: id, itemId: s.itemId ?? null, name: s.name, category: s.category ?? null, image: s.image ?? null, qty: s.qty ?? 1, unit: s.unit ?? null, priceEst: s.paid ?? s.priceEst ?? null, origin: 'avulso', sources: [], status: 'pendente', position: Date.now() + i } as never))
  toast({ message: `${l.name}: lista nova com os mesmos itens` })
  return id
}

type Checked = { id: string; name: string; before: number; bought: number; unit: string | null; house: boolean; beauty?: boolean; s: ShopItem }

/** Conferir o estoque: o que tinha, o que veio e quanto ficou; dá para corrigir o número. */
function CheckStock({ food, rows, onClose }: { food: Food; rows: Checked[]; onClose: () => void }) {
  const [vals, setVals] = useState<Record<string, string>>({})
  const save = () => {
    for (const r of rows) {
      const v = vals[r.id] == null ? null : num(vals[r.id]!)
      const it = food.byId.get(r.id)
      const now = round(r.before + r.bought, 3)
      if (it && v != null && v !== now) food.moveStock({ ...it, stock: now }, round(v - now, 3), 'ajuste', { note: 'conferido depois da compra' })
    }
    onClose()
  }
  return (
    <Dialog side open onOpenChange={(o) => !o && save()} title="Conferir o estoque">
      <div className="mk-gen">
        <ul className="mk-check" aria-label="Estoque depois da compra">
          {rows.map((r) => (
            <li key={r.id}>
              <ShopPic food={food} s={r.s} />
              <span>
                <b>{r.name}</b>
                <small>{[r.before > 0 ? `tinha ${fmtQty(r.before, r.unit)}` : 'não tinha', `veio ${fmtQty(r.bought, r.unit)}`, r.house ? 'estoque da casa' : r.beauty ? 'Produtos de beleza' : null].filter(Boolean).join(', ')}</small>
              </span>
              <input readOnly={r.beauty} aria-label={`Ficou com ${r.name}`} inputMode="decimal" value={vals[r.id] ?? numIn(round(r.before + r.bought, 3))} onChange={(e) => setVals((x) => ({ ...x, [r.id]: e.target.value }))} />
              <small>{r.unit ?? 'un'}</small>
            </li>
          ))}
        </ul>
        <div className="flex justify-end">
          <Button onClick={save}>Está certo</Button>
        </div>
      </div>
    </Dialog>
  )
}

function FinishDialog({ food, list, rows, onClose }: { food: Food; list: ShopList | null; rows: ShopItem[]; onClose: (ok?: boolean) => void }) {
  const today = todayISO()
  const cart = rows.filter(inCart)
  const got = list ? rows.filter((r) => inCart(r) || r.status === 'comprado') : cart
  const left = list ? rows.filter((r) => !inCart(r) && r.status !== 'comprado') : []
  const paid = round(got.reduce((t, r) => t + (r.paid ?? 0), 0), 2)
  const est = round(got.reduce((t, r) => t + (r.priceEst ?? 0), 0), 2)
  const { settings } = useFinSettings()
  const cats = catsOf(settings, 'variavel')
  const [cat, setCat] = useState(cats.find((c) => c.id === 'alimentacao')?.id ?? cats[0]?.id ?? '')
  const [store, setStore] = useState(list?.store ?? '')
  const [day, setDay] = useState(list?.doneOn ?? today)
  const [amount, setAmount] = useState(numIn(paid || null))
  const [launch, setLaunch] = useState(!list?.expenseId && paid > 0)
  const [keep, setKeep] = useState(true)
  const [checking, setChecking] = useState<Checked[] | null>(null)
  const buy = usePurchase(food)
  const closed = list?.status === 'concluida'
  const go = () => {
    const where = store.trim() || null
    let target = list
    if (!target) {
      // compra sem lista: vira uma lista concluída, para ficar no histórico e lançar uma vez só
      const data = { name: `Compra de ${dm(day)}`, status: 'concluida' as const, doneOn: day, store: where, category: 'Mercado', position: Date.now() }
      const id = food.insertList.mutate(data)
      target = { ...data, id, createdAt: '', updatedAt: '' } as ShopList
    } else if (!closed) food.updateList.mutate({ id: target.id, patch: { status: 'concluida', doneOn: day, store: where } })
    // o mesmo produto em duas linhas soma as duas
    const seen = new Map<string, FoodItem>()
    const check = new Map<string, Checked>()
    for (const s of cart) {
      food.updateShop.mutate({ id: s.id, patch: { status: 'comprado', boughtOn: day, boughtStore: where, listId: target.id } })
      const to = buy.targetOf(s)
      if (to.startsWith('b:')) {
        // é um produto de beleza: entra lá como embalagem nova
        const n = Math.max(1, Math.round(countOf(s)))
        const id = buy.receiveBeauty(to, s, { qty: n, paid: s.paid ?? null, store: where, day })
        if (to !== 'b:novo') check.set(to, { id, name: buy.nameOf(to), before: buy.spare(id), bought: n, unit: null, house: false, beauty: true, s })
        continue
      }
      const key = s.itemId ?? fold(s.name.trim())
      const it = seen.get(key) ?? food.stockItemOf(s)
      const into = intoStock(s.boughtQty ?? 0, s.unit, it, countOf(s))
      const q = into.qty
      if (into.unit && q > 0) food.updateItem.mutate({ id: it.id, patch: { unit: into.unit } })
      if (q > 0) {
        food.moveStock(it, q, 'compra', { price: s.paid ?? null, store: where, day, ref: `shop:${s.id}` })
        const c = check.get(it.id)
        check.set(it.id, { id: it.id, name: it.name, before: c?.before ?? it.stock ?? 0, bought: round((c?.bought ?? 0) + q, 3), unit: into.unit ?? it.unit ?? null, house: ['casa', 'bruxaria'].includes(food.stockCatOf(it)?.group ?? ''), s })
      }
      seen.set(key, { ...it, unit: into.unit ?? it.unit, stock: (it.stock ?? 0) + q })
    }
    if (keep && !closed) for (const s of left) food.updateShop.mutate({ id: s.id, patch: { listId: null } })
    if (launch && !target.expenseId) food.launchExpense({ kind: 'list', list: { ...target, doneOn: day, store: where } }, num(amount) ?? 0, cat)
    if (check.size) setChecking([...check.values()])
    else onClose(true)
  }
  return (
    checking ? <CheckStock food={food} rows={checking} onClose={() => onClose(true)} /> :
    <Dialog side open onOpenChange={(o) => !o && onClose()} title={closed ? `Lançar: ${list.name}` : 'Comprar'}>
      <form className="flex flex-col gap-3 text-sm" onSubmit={(e) => (e.preventDefault(), go())}>
        <p className="m-0">
          {got.length} {got.length === 1 ? 'item' : 'itens'}, total {fmtMoney(paid)}
          {est > 0 ? ` (previsto ${fmtMoney(est)})` : ''}.{cart.some((s) => s.itemId) ? ' O que tem cadastro entra no estoque com o preço de hoje.' : ''}
        </p>
        {!closed && (
          <div className="grid gap-3 tablet:grid-cols-2">
            <TextField label="Estabelecimento" value={store} onChange={(e) => setStore(e.target.value)} />
            <TextField label="Data" type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
          </div>
        )}
        {!closed && left.length > 0 && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> Deixar {left.length === 1 ? 'o item que não peguei' : `os ${left.length} que não peguei`} para a próxima
          </label>
        )}
        {list?.expenseId ? (
          <Cap text="Esta lista já foi lançada em Finanças" color="#4e8a6a" />
        ) : (
          <>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={launch} onChange={(e) => setLaunch(e.target.checked)} /> Lançar em Finanças › Despesas variáveis
            </label>
            {launch && (
              <div className="grid gap-3 tablet:grid-cols-2">
                <TextField label="Valor (R$)" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
                <SelectField label="Categoria" value={cat} onChange={(e) => setCat(e.target.value)} options={cats.map((c) => ({ value: c.id, label: c.name }))} />
              </div>
            )}
          </>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onClose()}>
            Ainda não
          </Button>
          <Button type="submit">{closed ? 'Lançar' : 'Comprar'}</Button>
        </div>
      </form>
    </Dialog>
  )
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
function MarketHistory({ food, scope, onList, onOpen, onRepeat }: { food: Food; scope: 'alimentacao' | 'tudo'; onList: (id: string) => void; onOpen: (id: string) => void; onRepeat: (l: ShopList) => void }) {
  const done = food.lists.filter((l) => l.status === 'concluida')
  const buys = food.moves.filter((m) => m.reason === 'compra' && (scope === 'tudo' || !['casa', 'bruxaria'].includes(food.marketCatOf(food.byId.get(m.itemId)?.marketCat)?.group ?? ''))).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 200)
  const reviews = useCollection('reviews').data ?? []
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  return (
    <>
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
      {done.length ? (
        <ul className="mk-hist" aria-label="Listas concluídas">
          {[...done].sort((x, y) => (y.doneOn ?? '').localeCompare(x.doneOn ?? '')).map((l) => {
            const t = food.listTotals(l.id)
            return (
              <li key={l.id}>
                <button type="button" onClick={() => onList(l.id)} aria-label={`Abrir a lista ${l.name}`}>
                  <span className="mk-day" aria-hidden>
                    <b>{l.doneOn ? Number(l.doneOn.slice(8, 10)) : '—'}</b>
                    <small>{l.doneOn ? MONTHS[Number(l.doneOn.slice(5, 7)) - 1] : ''}</small>
                  </span>
                  <span className="mk-hist-t">
                    <b>{l.name}</b>
                    <small>{[`${t.rows.length} ${t.rows.length === 1 ? 'item' : 'itens'}`, l.store, l.expenseId ? 'em Finanças' : 'fora de Finanças'].filter(Boolean).join(' · ')}</small>
                  </span>
                  <span className="mk-pics is-sm" aria-hidden>
                    {t.rows.slice(0, 4).map((r) => (
                      <ShopPic key={r.id} food={food} s={r} />
                    ))}
                  </span>
                  <b className="mk-hist-v">{fmtMoney(t.paid)}</b>
                </button>
                <Button size="sm" variant="secondary" onClick={() => onRepeat(l)} aria-label={`Repetir ${l.name}`}>
                  Repetir
                </Button>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="card fd-empty">Nenhuma compra terminada ainda.</div>
      )}
      <section className="card min-w-0 flex flex-col gap-2">
      <h3 className="fd-h3">Compras registradas (preços)</h3>
      {buys.length ? (
        <div className="nt-scroll">
          <table className="nt-table" aria-label="Compras registradas">
            <thead><tr><th>Data</th><th>Produto</th><th>Quantidade</th><th>Pago</th><th>Preço por unidade</th><th>Onde</th><th>Avaliação</th></tr></thead>
            <tbody>
              {buys.map((m) => {
                const it = food.byId.get(m.itemId)
                const s = m.ref?.startsWith('shop:') ? food.shop.find((x) => x.id === m.ref!.slice(5)) : undefined
                return (
                  <tr key={m.id}>
                    <td>{dm(m.day)}</td>
                    <td><button type="button" className="fd-link" onClick={() => onOpen(m.itemId)}>{it?.name ?? '—'}</button></td>
                    <td>{fmtQty(m.delta, it?.unit)}</td>
                    <td>{m.price != null ? fmtMoney(m.price) : '—'}</td>
                    <td>{m.price != null && m.delta > 0 ? `${fmtMoney(round(m.price / m.delta, 4))}/${it?.unit ?? 'un'}` : '—'}</td>
                    <td>{m.store ? <Cap text={m.store} color="#8a8399" /> : '—'}</td>
                    <td>
                      {s ? (
                        <button type="button" className="chip chip-sm" aria-label={`Avaliar ${s.name}`} onClick={() => setWriter(purchaseTarget(s))}>
                          <NotebookPen aria-hidden /> {reviews.some((r) => r.targetType === 'compra' && r.targetId === s.id && r.status === 'feita') ? 'Ver' : 'Avaliar'}
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="m-0 text-sm text-muted">Ainda sem compras com preço. Ao marcar um item como comprado, o preço entra aqui.</p>
      )}
      </section>
    </>
  )
}

/** Marcar comprado: quanto veio, quanto pagou, onde e quando; somar ao estoque e atualizar a origem (com a confirmação dela). */
export function BuyDialog({ food, s, onClose, extra, fresh, launchFirst }: { food: Food; s: ShopItem; onClose: () => void; extra?: { label: string; run: () => void }; /** ainda não está nas Compras: entra já como comprado */ fresh?: boolean; /** já vem marcado para lançar em Finanças */ launchFirst?: boolean }) {
  const list = s.listId ? food.lists.find((l) => l.id === s.listId) : undefined
  const buy = usePurchase(food)
  const [target, setTarget] = useState(() => buy.targetOf(s))
  const it = target.startsWith('s:') ? food.byId.get(target.slice(2)) : undefined
  const beauty = target.startsWith('b:')
  const old = beauty && target !== 'b:novo'
  const [start, setStart] = useState(false)
  const [qty, setQty] = useState(numIn(s.qty ?? 1))
  const [paid, setPaid] = useState(numIn(s.priceEst))
  const [unit, setUnit] = useState(s.unit ?? it?.unit ?? '')
  const into = (item: FoodItem, n: number) => intoStock(n, unit, item, countOf({ ...s, unit, qty: s.qty, boughtQty: n }))
  const [store, setStore] = useState(list?.store ?? s.store ?? '')
  const [day, setDay] = useState(todayISO())
  const [origin, setOrigin] = useState(!!extra)
  const { settings } = useFinSettings()
  const cats = catsOf(settings, 'variavel')
  const [launch, setLaunch] = useState(launchFirst || s.kind === 'geral')
  const [cat, setCat] = useState((target.startsWith('b:') ? cats.find((c) => c.id === 'beleza')?.id : undefined) ?? cats.find((c) => c.id === 'casa' || c.id === 'compras')?.id ?? cats[0]?.id ?? '')
  const stock = food.items.filter((x) => x.kind === 'ingrediente' || x.kind === 'produto')
  return (
    <Dialog side open onOpenChange={(o) => !o && onClose()} title={`Comprado: ${s.name}`}>
      <div className="grid gap-3 tablet:grid-cols-2">
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Quantidade que veio" value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" autoFocus />
          {!beauty && <UnitField value={unit} onChange={setUnit} />}
        </div>
        <TextField label="Preço pago (R$)" value={paid} onChange={(e) => setPaid(e.target.value)} inputMode="decimal" />
        <TextField label="Estabelecimento" value={store} onChange={(e) => setStore(e.target.value)} />
        <TextField label="Data" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
      </div>
      <div className="mt-3 flex flex-col gap-2 text-sm">
        <label className="mk-where">
          Onde guardar
          <select className="fd-sel" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">só registrar a compra</option>
            <option value="s:novo">+ cadastrar no estoque da casa</option>
            <option value="b:novo">+ cadastrar em Produtos de beleza</option>
            {stock.length > 0 && (
              <optgroup label="Estoque">
                {stock.map((x) => (
                  <option key={x.id} value={`s:${x.id}`}>
                    {x.name}
                  </option>
                ))}
              </optgroup>
            )}
            {buy.products.length > 0 && (
              <optgroup label="Produtos de beleza">
                {buy.products.map((x) => (
                  <option key={x.id} value={`b:${x.id}`}>
                    {x.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <small>{it ? `tem ${fmtQty(it.stock, it.unit)}; entra ${fmtQty(into(it, num(qty) ?? 0).qty, into(it, 0).unit ?? it.unit ?? 'un')}` : old ? 'entra uma embalagem nova nesse produto' : target ? 'vira um produto novo, já com esta compra' : 'não entra em nenhum estoque'}</small>
        </label>
        {old && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={start} onChange={(e) => setStart(e.target.checked)} /> Já comecei a usar (termina o anterior)
          </label>
        )}
        {extra && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={origin} onChange={(e) => setOrigin(e.target.checked)} /> {extra.label}
          </label>
        )}
        {!s.listId && !s.expenseId && (
          <label className="flex flex-wrap items-center gap-2">
            <input type="checkbox" checked={launch} onChange={(e) => setLaunch(e.target.checked)} /> Lançar em Despesas variáveis, em
            <select className="fd-sel" aria-label="Categoria da despesa" value={cat} onChange={(e) => setCat(e.target.value)}>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {s.listId && <p className="m-0 text-xs text-muted">Está na lista {list?.name}: o lançamento em Finanças é feito ao concluir a lista (uma vez só).</p>}
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          onClick={() => {
            const q = num(qty)
            const p = num(paid)
            const patch = { status: 'comprado' as const, boughtQty: q, unit: unit || null, paid: p, boughtOn: day, boughtStore: store.trim() || null }
            if (fresh) food.insertShop.mutate({ ...s, ...patch })
            else food.updateShop.mutate({ id: s.id, patch })
            const where = store.trim() || null
            const expenseId = launch && p && p > 0 ? food.launchExpense({ kind: 'item', item: { ...s, ...patch } }, p, cat) : null
            if (beauty) buy.receiveBeauty(target, s, { qty: q || 1, paid: p, store: where, day, expenseId, start })
            else if (target && q && q > 0) {
              const stockIt = it ?? food.stockItemOf({ ...s, unit: unit || null, itemId: null, category: s.category ?? 'casa' })
              const n = into(stockIt, q)
              if (n.unit) food.updateItem.mutate({ id: stockIt.id, patch: { unit: n.unit } })
              food.moveStock(stockIt, n.qty, 'compra', { price: p, store: where, day, ref: `shop:${s.id}` })
            }
            if (extra && origin) extra.run()
            onClose()
          }}
        >
          <Check aria-hidden className="h-4 w-4" /> Marcar comprado
        </Button>
      </div>
    </Dialog>
  )
}

export function ListDialog(props: { food: Food; list: ShopList | null; onClose: () => void; onCreated?: (id: string, empty: boolean) => void; onDeleted?: () => void }) {
  const { list, onClose } = props
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={list ? `Editar ${list.name}` : 'Escrever lista'} side={!list}>
      <ListDialogBody {...props} />
    </Dialog>
  )
}

const NO_WISHES: WishlistItem[] = []
function ListDialogBody({ food, list, onClose, onCreated, onDeleted }: Parameters<typeof ListDialog>[0]) {
  const [f, setF] = useState({ name: list?.name ?? '', plannedFor: list?.plannedFor ?? '', category: list?.category ?? '', store: list?.store ?? '', notes: list?.notes ?? '' })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))
  const flow = useCreateFlow()
  const [items, setItems] = useState<{ name: string; qty: number; unit?: string; /** veio da Wishlist: o mesmo registro, sem copiar */ wish?: WishlistItem }[]>([])
  const [from, setFrom] = useState<null | 'estoque' | 'wishlist'>(null)
  const [find, setFind] = useState('')
  const [group, setGroup] = useState('')
  const allWishes = useCollection('wishlist_items').data ?? NO_WISHES
  const wishes = allWishes.filter((w) => wishOpen(w))
  const [item, setItem] = useState('')
  const stockOf = (name: string) => food.items.find((x) => isProduct(x) && fold(x.name) === fold(name))
  const addNames = (txt: string) => {
    const names = txt.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean)
    if (names.length) setItems((l) => [...l, ...names.filter((n) => !l.some((x) => fold(x.name) === fold(n))).map((n) => { const it = stockOf(n); return { name: it?.name ?? n, qty: (it && restockQty(it)) || 1 } })])
    setItem('')
  }
  const addItem = () => addNames(item)
  const stockAll = food.items.filter((x) => isProduct(x))
  const catName = (x: FoodItem) => food.stockCatOf(x)?.label ?? 'Outros'
  const groups = [...new Set(stockAll.map(catName))]
  const stockPool = stockAll.filter((x) => (!group || catName(x) === group) && fold(x.name).includes(fold(find))).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  const wishPool = wishes.filter((w) => fold(w.title).includes(fold(find)))
  const low = food.items.filter((x) => (x.kind === 'ingrediente' || x.kind === 'produto') && restockQty(x) > 0 && !items.some((i) => fold(i.name) === fold(x.name))).slice(0, 12)
  const save = () => {
    const data = { name: f.name.trim().slice(0, 120), plannedFor: f.plannedFor || null, category: f.category.trim() || null, store: f.store.trim() || null, notes: f.notes.trim() || null }
    if (list) food.updateList.mutate({ id: list.id, patch: data })
    else {
      const id = food.insertList.mutate({ ...data, status: 'aberta', position: Date.now() })
      const all = item.trim() ? [...items, { name: item.trim(), qty: 1, unit: undefined, wish: undefined }] : items
      all.forEach(({ name, qty, unit, wish }, i) => {
        if (wish) {
          const old = food.shop.find((s) => s.origin === 'wishlist' && s.originId === wish.id && s.status !== 'comprado')
          if (old) food.updateShop.mutate({ id: old.id, patch: { status: 'pendente', listId: id, qty } })
          else food.insertShop.mutate({ kind: 'geral', listId: id, name: wish.title, category: null, image: wish.image ?? null, qty, unit: unit ?? null, priceEst: wish.price ?? null, url: wish.url ?? null, store: wish.store ?? null, priority: wish.priority === 'alta' || wish.priority === 'baixa' ? wish.priority : wish.priority ? 'media' : null, dueDate: wish.plannedFor ?? null, origin: 'wishlist', originId: wish.id, sources: [], status: 'pendente', position: Date.now() + i } as never)
          return
        }
        // o que já existe no estoque vem com o cadastro; o resto entra só pelo nome
        const it = stockOf(name)
        if (it) food.addToMarket([{ itemId: it.id, unit: unit ?? it.unit ?? null, need: 0, buy: qty, sources: [{ t: 'avulso', id: null, label: 'escolhido' }] }], id)
        else food.insertShop.mutate({ kind: 'mercado', listId: id, itemId: null, name: name.slice(0, 200), category: null, qty, unit: unit ?? null, priceEst: null, origin: 'avulso', sources: [], status: 'pendente', position: Date.now() + i } as never)
      })
      setItems([])
      setItem('')
      return flow.after(id, () => (onCreated?.(id, !all.length), onClose()), 'Lista criada')
    }
    onClose()
  }
  return (
    <>
      <form className={list ? 'flex flex-col gap-3' : 'mk-gen'} onSubmit={(e) => (e.preventDefault(), f.name.trim() && save())}>
        {!list && (
          <>
            <h3>Para quê?</h3>
            <div className="mk-tiles" role="group" aria-label="Tipo de lista">
              {LIST_PRESETS.map((p) => {
                const I = PRESET_ICONS[p] ?? ShoppingBasket
                return (
                  <button key={p} type="button" aria-pressed={f.name === p} onClick={() => setF((s) => ({ ...s, name: p }))}>
                    <I aria-hidden /> {p}
                  </button>
                )
              })}
            </div>
          </>
        )}
        <TextField label="Nome" value={f.name} onChange={set('name')} autoFocus={!!list} />
        {!list && (
          <section className="mk-box">
            <h4>O que vai entrar</h4>
            <div className="mk-new">
              <label className="pill-f">
                Itens
                <span className="mk-add">
                  <input list="mk-itens" value={item} onChange={(e) => setItem(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && item.trim() && (e.preventDefault(), addItem())} placeholder="ex.: arroz, leite, detergente" />
                  <button type="button" aria-label="Pôr" title="Pôr na lista" onClick={addItem} disabled={!item.trim()}>
                    <Plus aria-hidden />
                  </button>
                </span>
              </label>
              <datalist id="mk-itens">
                {food.items.filter((x) => x.kind === 'ingrediente' || x.kind === 'produto').map((x) => (
                  <option key={x.id} value={x.name} />
                ))}
              </datalist>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Escolher o que já tenho cadastrado">
              <Button variant={from === 'estoque' ? 'primary' : 'secondary'} size="sm" aria-expanded={from === 'estoque'} onClick={() => (setFrom(from === 'estoque' ? null : 'estoque'), setFind(''), setGroup(''))}>
                <PackageOpen aria-hidden /> Escolher do estoque
              </Button>
              <Button variant={from === 'wishlist' ? 'primary' : 'secondary'} size="sm" aria-expanded={from === 'wishlist'} onClick={() => (setFrom(from === 'wishlist' ? null : 'wishlist'), setFind(''), setGroup(''))}>
                <Heart aria-hidden /> Escolher da Wishlist
              </Button>
            </div>
            {from && (
              <div className="mk-from">
                <SearchBox className="tb-search" label={from === 'estoque' ? 'Buscar no estoque' : 'Buscar na Wishlist'} value={find} onChange={setFind} />
                {from === 'estoque' && groups.length > 1 && <CountChips label="Categorias do estoque" value={group} onChange={setGroup} options={[{ value: '', label: 'Todas' }, ...groups.map((g) => ({ value: g, label: g }))]} />}
                <ul aria-label={from === 'estoque' ? 'Do estoque' : 'Da Wishlist'}>
                  {(from === 'estoque' ? stockPool.map((x) => ({ id: x.id, name: x.name, image: x.photo, itemId: x.id, sub: x.stock == null ? x.unit : `tem ${fmtQty(x.stock, x.unit)}`, wish: undefined, qty: restockQty(x) || 1 })) : wishPool.map((w) => ({ id: w.id, name: w.title, image: w.image, itemId: undefined, sub: w.price != null ? fmtMoney(w.price) : w.store, wish: w, qty: 1 }))).map((x) => {
                    const on = items.some((i) => (x.wish ? i.wish?.id === x.id : !i.wish && fold(i.name) === fold(x.name)))
                    return (
                      <li key={x.id}>
                        <button type="button" aria-pressed={on} onClick={() => setItems((l) => (on ? l.filter((i) => (x.wish ? i.wish?.id !== x.id : i.wish || fold(i.name) !== fold(x.name))) : [...l, { name: x.name, qty: x.qty, wish: x.wish }]))}>
                          <ShopPic food={food} s={{ name: x.name, itemId: x.itemId, category: null, image: x.image ?? null }} />
                          <span>
                            <b>{x.name}</b>
                            {x.sub && <small>{x.sub}</small>}
                          </span>
                          {on && <Check aria-hidden />}
                        </button>
                      </li>
                    )
                  })}
                </ul>
                {!(from === 'estoque' ? stockPool : wishPool).length && <p className="m-0 text-sm text-muted">{find ? 'Nada com esse nome.' : from === 'estoque' ? 'Nada cadastrado no estoque ainda.' : 'Nada em aberto na Wishlist.'}</p>}
              </div>
            )}
            {items.length > 0 && (
              <ul className="mk-check" aria-label="Itens da lista nova">
                {items.map((x) => {
                  const it = x.wish ? undefined : stockOf(x.name)
                  return (
                    <li key={x.wish?.id ?? x.name}>
                      <ShopPic food={food} s={{ name: x.name, itemId: it?.id, category: null, image: x.wish?.image ?? null }} />
                      <span>
                        <b>{x.name}</b>
                        {x.wish && <small>da Wishlist</small>}
                        {it && <small>{it.stock == null ? 'está no seu estoque' : `tem ${fmtQty(it.stock, it.unit)} em casa`}</small>}
                      </span>
                      <input aria-label={`Quantidade de ${x.name}`} inputMode="decimal" defaultValue={numIn(x.qty)} onBlur={(e) => { const v = num(e.target.value); setItems((l) => l.map((y) => (y.name === x.name ? { ...y, qty: v && v > 0 ? v : 1 } : y))) }} />
                      <UnitSelect label={`Medida de ${x.name}`} value={x.unit ?? it?.unit} onChange={(unit) => setItems((l) => l.map((y) => (y.name === x.name ? { ...y, unit } : y)))} />
                      <button type="button" className="icon-btn-sm" aria-label={`Tirar ${x.name}`} onClick={() => setItems((l) => l.filter((y) => y.name !== x.name))}>
                        ×
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            {low.length > 0 && (
              <>
                <small className="text-muted">Acabando em casa: toque para pôr</small>
                <div className="flex flex-wrap gap-1.5">
                  {low.map((x) => (
                    <button key={x.id} type="button" className="chip chip-sm" onClick={() => addNames(x.name.replace(/[,;]/g, ' '))}>
                      + {x.name}
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>
        )}
        <div className="grid gap-3 tablet:grid-cols-2">
          <TextField label="Data planejada" type="date" value={f.plannedFor} onChange={set('plannedFor')} />
          <PickOrNew label="Categoria" value={f.category} onChange={(category) => setF((s) => ({ ...s, category }))} options={['Mercado', ...food.shopCats, ...food.lists.map((l) => l.category ?? '')]} newLabel="Outra categoria" />
          <PickOrNew label="Estabelecimento" value={f.store} onChange={(store) => setF((s) => ({ ...s, store }))} options={[...food.lists.map((l) => l.store ?? ''), ...food.shop.flatMap((s) => [s.store ?? '', s.boughtStore ?? '']), ...food.moves.map((m) => m.store ?? '')]} newLabel="Outro estabelecimento" />
        </div>
        <TextArea label="Observações" value={f.notes} onChange={set('notes')} rows={2} />
        <div className="flex flex-wrap items-center justify-end gap-2">
          {list ? (
            <Button variant="ghost" className="mr-auto" onClick={() => (food.removeList.mutate(list, 'Lista excluída'), onDeleted?.(), onClose())}>
              <Trash2 aria-hidden className="h-4 w-4" /> Excluir lista
            </Button>
          ) : (
            <>
              <FlowAnother flow={flow} />
              <Button variant="secondary" onClick={onClose}>
                Cancelar
              </Button>
            </>
          )}
          <Button type="submit" disabled={!f.name.trim()}>
            {list ? 'Salvar' : 'Criar lista'}
          </Button>
        </div>
      </form>
    </>
  )
}

/** Um item no Mercado: da Biblioteca (ingrediente ou produto, com estoque) ou avulso (só o nome). */
function AddMarketItem(props: { food: Food; scope: 'alimentacao' | 'tudo'; listId: string | null; onClose: () => void }) {
  const { onClose } = props
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Pôr no Mercado">
      <AddMarketItemBody {...props} />
    </Dialog>
  )
}

function AddMarketItemBody({ food, scope, listId, onClose }: Parameters<typeof AddMarketItem>[0]) {
  const [pick, setPick] = useState(false)
  const [name, setName] = useState('')
  const [qty, setQty] = useState('1')
  const [unit, setUnit] = useState('')
  const [cat, setCat] = useState(scope === 'alimentacao' ? 'mercearia' : 'limpeza')
  const [price, setPrice] = useState('')
  const [keep, setKeep] = useState(true)
  const cats = food.marketCats.filter((c) => scope === 'tudo' || c.group === 'alimentacao')
  const flow = useCreateFlow()
  const save = () => {
    const group = food.marketCatOf(cat)?.group
    const itemId = keep ? food.insertItem.mutate({ kind: group && group !== 'alimentacao' ? 'produto' : 'ingrediente', name: name.trim(), marketCat: cat, unit: unit.trim() || null, priceEst: num(price), ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false, position: Date.now() } as never) : null
    const id = food.insertShop.mutate({ kind: 'mercado', listId, itemId, name: name.trim().slice(0, 200), category: cat, qty: num(qty), unit: unit.trim() || null, priceEst: num(price), origin: 'avulso', sources: [], status: 'pendente', position: Date.now() })
    flow.after(id, onClose, 'Item adicionado')
  }
  return (
    <>
      <form className="flex flex-col gap-3" onSubmit={(e) => (e.preventDefault(), name.trim() && save())}>
        <Button variant="secondary" onClick={() => setPick(true)}>
          Escolher da Biblioteca / estoque
        </Button>
        <p className="m-0 text-center text-xs text-muted">ou um item novo</p>
        <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} placeholder="ex.: Detergente, Papel higiênico, Leite" />
        <div className="grid gap-3 tablet:grid-cols-2">
          <TextField label="Quantidade" value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" />
          <UnitField value={unit} onChange={setUnit} />
          <SelectField label="Categoria" value={cat} onChange={(e) => setCat(e.target.value)} options={cats.map((c) => ({ value: c.id, label: `${c.emoji} ${c.label}` }))} />
          <TextField label="Preço estimado (R$)" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> Cadastrar também no estoque (para controlar quantidade e preço)
        </label>
        <div className="flex justify-end gap-2">
          <FlowAnother flow={flow} />
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!name.trim()}>
            Adicionar
          </Button>
        </div>
      </form>
      <ItemPicker
        food={food}
        open={pick}
        onClose={() => setPick(false)}
        title="Da Biblioteca"
        filter={(i) => (i.kind === 'ingrediente' || i.kind === 'produto') && (scope === 'tudo' || !['casa', 'bruxaria'].includes(food.marketCatOf(i.marketCat)?.group ?? ''))}
        onPick={(ids) => {
          food.addToMarket(ids.map((id) => { const it = food.byId.get(id)!; return { itemId: id, unit: it.unit ?? null, need: 0, buy: restockQty(it) || 1, sources: [{ t: 'avulso', id: null, label: 'escolhido' }] } }), listId)
          onClose()
        }}
      />
    </>
  )
}

const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const dayMonth = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })
const monthEnd = (iso: string) => `${iso.slice(0, 7)}-${String(new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)), 0).getDate()).padStart(2, '0')}`
type GenMode = 'receita' | 'dia' | 'dias' | 'escolhidos' | 'semana' | 'mes' | 'reposicao'
const GEN_LABELS: Record<GenMode, string> = { receita: 'Receita ou bebida', dia: 'Um dia', dias: 'Período', escolhidos: 'Dias escolhidos', semana: 'Semana', mes: 'Mês', reposicao: 'Só reposição' }

const GEN_ICONS: Record<GenMode, LucideIcon> = { dia: Sun, dias: CalendarRange, escolhidos: CalendarCheck, semana: CalendarDays, mes: StickyNote, receita: ChefHat, reposicao: PackageOpen }

/**
 * Gerar lista: junta os ingredientes das refeições (ou das receitas escolhidas), soma os repetidos, desconta o estoque,
 * completa o mínimo e mostra tudo para ajustar antes de criar. Um ingrediente aparece uma vez, com todas as origens.
 */
export function GenerateDialog({ food, open, onClose, initial, listId, onCreated }: { food: Food; open: boolean; onClose: () => void; initial: { mode: GenMode; from?: string; to?: string }; listId?: string; onCreated?: (id: string) => void }) {
  return open ? <GenerateForm food={food} onClose={onClose} initial={initial} listId={listId} onCreated={onCreated} /> : null
}

function GenerateForm({ food, onClose, initial, listId, onCreated }: { food: Food; onClose: () => void; initial: { mode: GenMode; from?: string; to?: string }; listId?: string; onCreated?: (id: string) => void }) {
  const today = todayISO()
  const [mode, setMode] = useState<GenMode>(initial.mode)
  const [from, setFrom] = useState(initial.from ?? today)
  const [to, setTo] = useState(initial.to ?? addDays(today, 6))
  const [days, setDays] = useState<string[]>([])
  // dias escolhidos: de uma semana (qual) ou de um mês (qual)
  const [by, setBy] = useState<'semana' | 'mes'>('semana')
  const [cursor, setCursor] = useState(today)
  const [withHouse, setWithHouse] = useState(true)
  const [recipes, setRecipes] = useState<{ id: string; servings: number }[]>([])
  const [picking, setPicking] = useState(false)
  const [slots, setSlots] = useState<MealSlot[]>([...PLAN_SLOTS, 'extra'])
  const [restock, setRestock] = useState(true)
  const [edits, setEdits] = useState<Record<string, { on: boolean; qty: string }>>({})
  const [target, setTarget] = useState<string>(listId ?? 'nova')
  const [newName, setNewName] = useState(mode === 'mes' ? 'Compra do mês' : 'Compra da semana')
  const range = useMemo(() => {
    if (mode === 'dia') return [from]
    if (mode === 'semana') return daysBetween(from, addDays(from, 6))
    if (mode === 'dias' || mode === 'mes') return daysBetween(from, to)
    if (mode === 'escolhidos') return days
    return []
  }, [mode, from, to, days])
  const lines = useMemo(() => {
    const meals: FoodMeal[] = mode === 'receita' || mode === 'reposicao' ? [] : food.meals.filter((m) => range.includes(m.day) && slots.includes(m.slot) && !m.done)
    const needs = mode === 'receita' ? recipes.flatMap((r) => { const it = food.byId.get(r.id); return it ? needsOf(it, r.servings, food.byId, { t: it.kind === 'montagem' ? 'montagem' : 'receita', id: it.id, label: it.name }) : [] }) : needsOfMeals(meals, food.byId)
    const cons: Consolidated[] = consolidate(needs)
    if (restock || mode === 'reposicao')
      for (const it of food.items) {
        if ((it.kind === 'ingrediente' || it.kind === 'produto') && restockQty(it) > 0 && !cons.some((c) => c.itemId === it.id) && (mode === 'reposicao' ? withHouse || (food.stockCatOf(it)?.group ?? (it.kind === 'produto' ? 'casa' : 'alimentacao')) === 'alimentacao' : !['casa', 'bruxaria'].includes(food.marketCatOf(it.marketCat)?.group ?? ''))) cons.push({ itemId: it.id, unit: it.unit ?? null, need: 0, sources: [{ t: 'estoque', id: it.id, label: 'reposição do mínimo' }] })
      }
    return cons.map((c) => {
      const it = food.byId.get(c.itemId)!
      return { c, it, buy: toBuy(c.need, it.stock, restock || mode === 'reposicao' ? it.stockMin : 0) }
    }).filter((l) => l.it)
  }, [food, mode, range, slots, recipes, restock, withHouse])
  const pickMode = (m: GenMode) => {
    setMode(m)
    if (m === 'semana') setFrom(weekStart(today))
    if (m === 'mes') {
      setFrom(today)
      setTo(monthEnd(today))
    }
    if (m === 'dias') setTo(addDays(from, 6))
    if (newName.startsWith('Compra d') || newName === 'Reposição') setNewName(m === 'mes' ? 'Compra do mês' : m === 'semana' ? 'Compra da semana' : m === 'reposicao' ? 'Reposição' : m === 'dia' ? 'Compra do dia' : 'Compra de mercado')
  }
  const moveCursor = (d: number) => setCursor((c) => (by === 'semana' ? addDays(weekStart(c), 7 * d) : addDays(d > 0 ? monthEnd(c) : `${c.slice(0, 7)}-01`, d)))
  const gridDays = by === 'semana' ? daysBetween(weekStart(cursor), addDays(weekStart(cursor), 6)) : daysBetween(`${cursor.slice(0, 7)}-01`, monthEnd(cursor))
  const key = (c: Consolidated) => `${c.itemId}|${c.unit ?? ''}`
  const state = (l: (typeof lines)[number]) => edits[key(l.c)] ?? { on: l.buy > 0, qty: numIn(l.buy) }
  const chosen = lines.filter((l) => state(l).on && (num(state(l).qty) ?? 0) > 0)
  const estGen = round(chosen.reduce((t, l) => t + (avgUnitPrice(food.moves, l.it.id) ?? 0) * (convertQty(num(state(l).qty) ?? 0, l.c.unit, l.it.unit) ?? 0), 0), 2)
  const go = () => {
    let lid: string | null = target === 'solta' ? null : target === 'nova' ? null : target
    if (target === 'nova') {
      lid = food.insertList.mutate({ name: newName.trim() || 'Lista', status: 'aberta', plannedFor: range[0] ?? null, category: 'Mercado', position: Date.now() })
      onCreated?.(lid)
    }
    food.addToMarket(chosen.map((l) => ({ ...l.c, buy: num(state(l).qty) ?? 0 })), lid)
    onClose()
  }
  return (
    <Dialog side open onOpenChange={(o) => !o && onClose()} title="Gerar lista">
      <div className="mk-gen">
        <h3>Para quê?</h3>
        <div className="mk-tiles" role="group" aria-label="De onde">
          {(Object.keys(GEN_ICONS) as GenMode[]).map((m) => {
            const I = GEN_ICONS[m]
            return (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => pickMode(m)}>
                <I aria-hidden /> {GEN_LABELS[m]}
              </button>
            )
          })}
        </div>
        {mode === 'receita' ? (
          <div className="flex flex-col gap-2">
            {recipes.map((r, i) => (
              <div key={r.id} className="fd-ing-row">
                <span className="truncate font-semibold">{food.byId.get(r.id)?.name}</span>
                <input aria-label="Porções" value={r.servings} inputMode="numeric" onChange={(e) => setRecipes((s) => s.map((x, j) => (j === i ? { ...x, servings: Math.max(1, Number(e.target.value) || 1) } : x)))} />
                <span className="text-sm text-muted">porções</span>
                <button type="button" className="icon-btn" aria-label="Tirar" onClick={() => setRecipes((s) => s.filter((_, j) => j !== i))}>×</button>
              </div>
            ))}
            <Button variant="secondary" size="sm" onClick={() => setPicking(true)}>
              <Plus aria-hidden className="h-4 w-4" /> Receitas, bebidas, sobremesas ou montagens
            </Button>
          </div>
        ) : mode === 'reposicao' ? (
          <section className="mk-box">
            <h4>Repor o quê?</h4>
            <CountChips label="Repor o quê" value={withHouse ? 'tudo' : 'comida'} onChange={(v) => setWithHouse(v === 'tudo')} options={[{ value: 'comida', label: 'Só alimentação' }, { value: 'tudo', label: 'Alimentação e casa' }]} />
            <small className="text-muted">O que está abaixo do mínimo no estoque, até o ideal.</small>
          </section>
        ) : mode === 'escolhidos' ? (
          <section className="mk-box">
            <h4>Quais dias?</h4>
            <CountChips label="Escolher os dias" value={by} onChange={setBy} options={[{ value: 'semana', label: 'Da semana' }, { value: 'mes', label: 'Do mês' }]} />
            <div className="mk-nav">
              <button type="button" className="icon-btn-sm" aria-label={by === 'semana' ? 'Semana anterior' : 'Mês anterior'} onClick={() => moveCursor(-1)}>
                <ChevronLeft aria-hidden />
              </button>
              <b>{by === 'semana' ? `${dayMonth(gridDays[0]!)} a ${dayMonth(gridDays.at(-1)!)}` : new Date(`${cursor.slice(0, 7)}-15T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</b>
              <button type="button" className="icon-btn-sm" aria-label={by === 'semana' ? 'Próxima semana' : 'Próximo mês'} onClick={() => moveCursor(1)}>
                <ChevronRight aria-hidden />
              </button>
            </div>
            <div className="mk-days" role="group" aria-label="Dias">
              {WD.map((w, i) => (
                <small key={i} aria-hidden>
                  {w}
                </small>
              ))}
              {gridDays.map((d, i) => (
                <button key={d} type="button" aria-pressed={days.includes(d)} aria-label={longDate(d)} style={i === 0 ? { gridColumnStart: new Date(`${d}T12:00:00`).getDay() + 1 } : undefined} onClick={() => setDays((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d].sort()))}>
                  {Number(d.slice(8, 10))}
                </button>
              ))}
            </div>
            {days.length > 0 && <small className="text-muted">{days.length === 1 ? '1 dia escolhido' : `${days.length} dias escolhidos`}: {days.map(dm).join(', ')}</small>}
          </section>
        ) : mode === 'semana' ? (
          <section className="mk-box">
            <h4>Qual semana?</h4>
            <div className="flex flex-wrap gap-1.5">
              {[weekStart(today), addDays(weekStart(today), 7), today].filter((d, i, l) => l.indexOf(d) === i).map((d) => (
                <button key={d} type="button" className="chip" aria-pressed={from === d} onClick={() => setFrom(d)}>
                  {dayMonth(d)} a {dayMonth(addDays(d, 6))}
                </button>
              ))}
            </div>
            <TextField label="Ou escolha o primeiro dia" type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} />
            <small className="text-muted">Vai de {dayMonth(from)} até {dayMonth(addDays(from, 6))}.</small>
          </section>
        ) : (
          <section className="mk-box">
            <h4>{mode === 'dia' ? 'Qual dia?' : mode === 'mes' ? 'Até quando?' : 'De quando a quando?'}</h4>
            <div className="grid gap-3 tablet:grid-cols-2">
              <TextField label={mode === 'dia' ? 'Dia' : mode === 'mes' ? 'Primeiro dia' : 'De'} type="date" value={from} onChange={(e) => { const v = e.target.value; if (!v) return; setFrom(v); if (mode === 'mes') setTo(monthEnd(v)); else if (v > to) setTo(v) }} />
              {mode !== 'dia' && <TextField label={mode === 'mes' ? 'Último dia' : 'Até'} type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value < from ? from : e.target.value)} />}
            </div>
          </section>
        )}
        {mode !== 'receita' && mode !== 'reposicao' && (
          <div className="flex flex-wrap items-center gap-1 text-sm">
            <span className="text-muted">Horários:</span>
            {([...PLAN_SLOTS, 'extra'] as MealSlot[]).map((s) => (
              <button key={s} type="button" className="chip" aria-pressed={slots.includes(s)} onClick={() => setSlots((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]))}>{MEAL_SLOT_LABELS[s]}</button>
            ))}
            <button type="button" className="chip" onClick={() => setSlots(['cafe', 'lanche'])}>só bebidas</button>
            <button type="button" className="chip" onClick={() => setSlots(['sobremesa'])}>só sobremesas</button>
          </div>
        )}
        {mode !== 'reposicao' && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} /> Completar o estoque mínimo
          </label>
        )}
        {lines.length ? (
          <>
            <h3>Vai entrar na lista</h3>
            <p className="m-0 text-sm text-muted">{chosen.length} {chosen.length === 1 ? 'item' : 'itens'}{estGen > 0 ? `, cerca de ${fmtMoney(estGen)}` : ''}. O que já tem em casa ficou de fora.</p>
            <ul className="mk-gl" aria-label="Lista gerada">
              {lines.map((l) => {
                const st = state(l)
                return (
                  <li key={key(l.c)} className={st.on ? 'is-on' : undefined}>
                    <ShopPic food={food} s={{ name: l.it.name, itemId: l.it.id, category: l.it.marketCat, image: null }} />
                    <input type="checkbox" aria-label={`Pôr ${l.it.name}`} checked={st.on} onChange={(e) => setEdits((x) => ({ ...x, [key(l.c)]: { ...st, on: e.target.checked } }))} />
                    <span>
                      <b>{l.it.name}</b>
                      <small>{[l.c.need ? `precisa ${fmtQty(l.c.need, l.c.unit)}` : null, l.it.stock == null ? null : `tem ${fmtQty(l.it.stock, l.it.unit)}`, l.c.sources.slice(0, 2).map((x) => x.label).join(', ')].filter(Boolean).join(' · ')}</small>
                    </span>
                    <input className="fd-qty" aria-label={`Comprar de ${l.it.name}`} value={st.qty} inputMode="decimal" onChange={(e) => setEdits((x) => ({ ...x, [key(l.c)]: { on: true, qty: e.target.value } }))} />
                    <small>{l.c.unit ?? l.it.unit ?? 'un'}</small>
                  </li>
                )
              })}
            </ul>
          </>
        ) : (
          <p className="m-0 text-sm text-muted">Nada para comprar nesse período (as refeições já feitas não entram; receitas sem ingredientes com quantidade também não).</p>
        )}
        <h3>Em qual lista?</h3>
        <CountChips label="Pôr em" value={target} onChange={setTarget} options={[{ value: 'nova', label: '+ Lista nova' }, ...food.lists.filter((l) => l.status === 'aberta').map((l) => ({ value: l.id, label: l.name }))]} />
        {target === 'nova' && (
          <label className="pill-f">
            Nome da lista
            <input value={newName} maxLength={200} onChange={(e) => setNewName(e.target.value)} />
          </label>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!chosen.length} onClick={go}>
            {target === 'nova' ? 'Criar lista' : 'Pôr na lista'} ({chosen.length})
          </Button>
        </div>
      </div>
      <ItemPicker food={food} open={picking} onClose={() => setPicking(false)} title="O que vai preparar" filter={(i) => i.kind === 'preparo' || i.kind === 'montagem'} onPick={(ids) => setRecipes((s) => [...s, ...ids.filter((id) => !s.some((x) => x.id === id)).map((id) => ({ id, servings: food.byId.get(id)?.servings ?? 2 }))])} />
    </Dialog>
  )
}
