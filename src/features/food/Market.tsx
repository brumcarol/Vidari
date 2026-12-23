import type { FoodItem } from '@/domain/entities'
import { StockShape } from './Shapes'
import { fold } from '@/lib/search'
import { FlowAnother, useCreateFlow } from '../common/createFlow'
import { Fragment, useMemo, useState } from 'react'
import { Check, ChevronLeft, ListPlus, Pencil, Plus, ShoppingBasket, Sparkles, Trash2 } from 'lucide-react'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import type { FoodMeal, MealSlot, ShopItem, ShopList } from '@/domain/entities'
import { addDays, consolidate, convertQty, daysBetween, foodEmoji, fmtMoney, fmtQty, MEAL_SLOT_LABELS, needsOf, needsOfMeals, PLAN_SLOTS, restockQty, round, toBuy, weekStart, type Consolidated } from '@/domain/food'
import { catsOf } from '@/domain/finance'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useFinSettings } from '../finance/useFinance'
import { longDate } from '../reading/BookArea'
import { CountChips } from '../common/Toolbar'
import { Cap, ItemPicker, num, numIn } from './parts'
import type { Food } from './useFood'

const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
export const LIST_PRESETS = ['Compra do mês', 'Compra da semana', 'Reposição de casa', 'Alimentação', 'Beleza', 'Compras específicas', 'Compra rápida']

/** No carrinho: pegou, mas a compra ainda não terminou (só então entra no estoque). */
export const inCart = (s: ShopItem) => s.status === 'selecionado' && s.boughtQty != null
/** g e ml são contados por embalagem (1 pacote de 500 g); o resto, pela própria quantidade. */
const packOf = (s: ShopItem) => (/^(g|ml|mg)$/i.test(s.unit ?? '') ? s.qty || 1 : 1)
const countOf = (s: ShopItem) => round((s.boughtQty ?? 0) / packOf(s), 3)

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

/**
 * O Mercado (um só): Alimentação mostra só a comida; Compras mostra tudo (casa, limpeza, lavanderia…) e também os itens
 * das Compras gerais que estão numa lista. As listas, os itens e o histórico são os mesmos nas duas portas.
 * 23/12: em nota, com o que pegou × o preço de lá, somando ao lado do previsto.
 */
export function MarketView({ food, scope, listId, onList, onOpen }: { food: Food; scope: 'alimentacao' | 'tudo'; listId?: string; onList: (id: string | null) => void; onOpen: (id: string) => void }) {
  const [gen, setGen] = useState(false)
  const [add, setAdd] = useState(false)
  const [editList, setEditList] = useState<ShopList | 'new' | null>(null)
  const [done, setDone] = useState(false)
  const [edit, setEdit] = useState<ShopItem | null>(null)
  const [hist, setHist] = useState(false)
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
  const toggle = (s: ShopItem) => {
    if (inCart(s) || s.status === 'comprado') patch(s, { status: 'pendente', boughtQty: null, paid: null })
    else patch(s, { status: 'selecionado', boughtQty: /^(g|ml|mg)$/i.test(s.unit ?? '') ? packOf(s) : s.qty || 1, paid: null })
  }
  const setCount = (s: ShopItem, n: number) => {
    const unit = s.paid != null && countOf(s) ? s.paid / countOf(s) : null
    patch(s, { boughtQty: round(n * packOf(s), 3), paid: unit != null ? round(unit * n, 2) : null })
  }
  // sem lista escolhida, a página mostra as listas; os itens soltos (sem lista) viram um cartão
  const [loose, setLoose] = useState(false)
  const looseRows = food.shop.filter((x) => visible(x) && !x.listId && x.status !== 'cancelado' && x.status !== 'comprado')
  const inside = !!list || loose
  const leave = () => (setLoose(false), onList(null))
  const created = (id: string, addNow = false) => {
    setHist(false)
    onList(id)
    if (addNow) setAdd(true)
  }
  return (
    <>
      <div className="page-toolbar">
        {inside ? (
          <Button size="sm" variant="secondary" onClick={leave}>
            <ChevronLeft aria-hidden /> Listas
          </Button>
        ) : (
          <CountChips label="Listas de compras" value={hist ? 'hist' : 'abertas'} onChange={(v) => setHist(v === 'hist')} options={[{ value: 'abertas', label: 'Para comprar', n: open.length }, { value: 'hist', label: 'Histórico', n: food.lists.filter((l) => l.status === 'concluida').length }]} />
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setGen(true)}>
            <Sparkles aria-hidden /> Gerar lista
          </Button>
          <Button size="sm" onClick={() => setEditList('new')}>
            <ListPlus aria-hidden /> Nova lista
          </Button>
        </div>
      </div>
      {!inside && hist ? (
        <MarketHistory food={food} scope={scope} onList={onList} onOpen={onOpen} />
      ) : !inside ? (
        open.length || looseRows.length ? (
          <ul className="mk-lists" aria-label="Listas para comprar">
            {open.map((l) => (
              <ListCard key={l.id} food={food} name={l.name} sub={[l.plannedFor ? `para ${longDate(l.plannedFor)}` : null, l.store].filter(Boolean).join(' · ')} rows={food.shop.filter((x) => x.listId === l.id && x.status !== 'cancelado')} onOpen={() => onList(l.id)} />
            ))}
            {looseRows.length > 0 && <ListCard food={food} name="Itens sem lista" sub="o que você foi anotando" rows={looseRows} onOpen={() => setLoose(true)} />}
          </ul>
        ) : (
          <div className="card fd-empty">Nenhuma lista para comprar. Crie uma em Nova lista ou monte pelo cardápio em Gerar lista.</div>
        )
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
                          <button type="button" className="mk-item" onClick={() => setEdit(s)} aria-label={`Editar ${s.name}`}>
                            <b>
                              <span aria-hidden>{foodEmoji(s.name, food.marketCatOf(s.category)?.emoji ?? '🛍️')}</span> {s.name}
                            </b>
                            <small>{[s.qty != null ? fmtQty(s.qty, s.unit) : null, s.priceEst != null ? `previsto ${fmtMoney(s.priceEst)}` : null].filter(Boolean).join(', ')}</small>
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
          </section>
          <aside aria-label="Total da compra">
            <small>{closed ? 'Total pago' : 'No carrinho agora'}</small>
            <b className="mk-big">{fmtMoney(sum(got, 'paid'))}</b>
            <small>Previsto para esses itens</small>
            <b>{fmtMoney(sum(got, 'priceEst'))}</b>
            <small>Previsto da lista inteira</small>
            <b>{fmtMoney(sum(rows, 'priceEst'))}</b>
            {got.some((s) => s.paid == null) && <small>{got.filter((s) => s.paid == null).length} sem preço ainda</small>}
            <div className="mk-acts">
              {!closed && (
                <Button disabled={!cart.length && !(list && got.length)} onClick={() => setDone(true)}>
                  Terminar compra
                </Button>
              )}
              {closed && !list!.expenseId && <Button onClick={() => setDone(true)}>Lançar em Finanças</Button>}
              {!closed && (
                <Button variant="secondary" onClick={() => setAdd(true)}>
                  <Plus aria-hidden className="h-4 w-4" /> Item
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
          <TextField label="Unidade" value={f.unit} onChange={set('unit')} placeholder="un, kg, L…" />
        </div>
        <TextField label="Quanto acho que vai custar (R$)" value={f.priceEst} onChange={set('priceEst')} inputMode="decimal" />
        {s.kind === 'mercado' && <SelectField label="Categoria" value={f.category} onChange={set('category')} options={[{ value: '', label: '—' }, ...food.marketCats.map((c) => ({ value: c.id, label: `${c.emoji} ${c.label}` }))]} />}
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
function ListCard({ food, name, sub, rows, paid, onOpen }: { food: Food; name: string; sub: string; rows: ShopItem[]; paid?: number; onOpen: () => void }) {
  const est = round(rows.reduce((t, r) => t + (r.priceEst ?? 0), 0), 2)
  const got = rows.filter((r) => inCart(r) || r.status === 'comprado').length
  return (
    <li>
      <button type="button" className="mk-list" onClick={onOpen} aria-label={`Abrir a lista ${name}`}>
        <span className="mk-pics" aria-hidden>
          {rows.slice(0, 4).map((r) => {
            // o desenho sai do nome e da categoria; aqui sempre cheio, porque é o que vai ser comprado
            const it = r.itemId ? food.byId.get(r.itemId) : undefined
            return <span key={r.id}><StockShape it={{ ...it, name: r.name, marketCat: it?.marketCat ?? r.category, stock: 6, stockIdeal: 6 } as Parameters<typeof StockShape>[0]['it']} /></span>
          })}
          {!rows.length && <span><ShoppingBasket /></span>}
        </span>
        <b>{name}</b>
        {sub && <small>{sub}</small>}
        <span className="mk-sum">{rows.length ? rows.slice(0, 6).map((r) => r.name).join(', ') + (rows.length > 6 ? ` e mais ${rows.length - 6}` : '') : 'ainda sem itens'}</span>
        <span className="mk-foot">
          <small>{paid != null ? `${rows.length} ${rows.length === 1 ? 'item' : 'itens'}` : got ? `${got} de ${rows.length} no carrinho` : `${rows.length} ${rows.length === 1 ? 'item' : 'itens'}`}</small>
          <b>{paid != null ? fmtMoney(paid) : est ? `previsto ${fmtMoney(est)}` : ''}</b>
        </span>
      </button>
    </li>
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
    for (const s of cart) {
      food.updateShop.mutate({ id: s.id, patch: { status: 'comprado', boughtOn: day, boughtStore: where, listId: target.id } })
      const key = s.itemId ?? fold(s.name.trim())
      const it = seen.get(key) ?? food.stockItemOf(s)
      const q = convertQty(s.boughtQty ?? 0, s.unit, it.unit) ?? s.boughtQty ?? 0
      if (q > 0) food.moveStock(it, q, 'compra', { price: s.paid ?? null, store: where, day, ref: `shop:${s.id}` })
      seen.set(key, { ...it, stock: (it.stock ?? 0) + q })
    }
    if (keep && !closed) for (const s of left) food.updateShop.mutate({ id: s.id, patch: { listId: null } })
    if (launch && !target.expenseId) food.launchExpense({ kind: 'list', list: { ...target, doneOn: day, store: where } }, num(amount) ?? 0, cat)
    onClose(true)
  }
  return (
    <Dialog side open onOpenChange={(o) => !o && onClose()} title={closed ? `Lançar: ${list.name}` : 'Terminar compra'}>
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
          <Button type="submit">{closed ? 'Lançar' : 'Terminar'}</Button>
        </div>
      </form>
    </Dialog>
  )
}

function MarketHistory({ food, scope, onList, onOpen }: { food: Food; scope: 'alimentacao' | 'tudo'; onList: (id: string) => void; onOpen: (id: string) => void }) {
  const done = food.lists.filter((l) => l.status === 'concluida')
  const buys = food.moves.filter((m) => m.reason === 'compra' && (scope === 'tudo' || food.marketCatOf(food.byId.get(m.itemId)?.marketCat)?.group !== 'casa')).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 200)
  return (
    <>
      {done.length ? (
        <ul className="mk-lists" aria-label="Listas concluídas">
          {[...done].sort((x, y) => (y.doneOn ?? '').localeCompare(x.doneOn ?? '')).map((l) => {
            const t = food.listTotals(l.id)
            return <ListCard key={l.id} food={food} name={l.name} sub={[l.doneOn ? longDate(l.doneOn) : null, l.store, l.expenseId ? 'em Finanças' : 'fora de Finanças'].filter(Boolean).join(' · ')} rows={t.rows} paid={t.paid} onOpen={() => onList(l.id)} />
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
            <thead><tr><th>Data</th><th>Produto</th><th>Quantidade</th><th>Pago</th><th>Preço por unidade</th><th>Onde</th></tr></thead>
            <tbody>
              {buys.map((m) => {
                const it = food.byId.get(m.itemId)
                return (
                  <tr key={m.id}>
                    <td>{dm(m.day)}</td>
                    <td><button type="button" className="fd-link" onClick={() => onOpen(m.itemId)}>{it?.name ?? '—'}</button></td>
                    <td>{fmtQty(m.delta, it?.unit)}</td>
                    <td>{m.price != null ? fmtMoney(m.price) : '—'}</td>
                    <td>{m.price != null && m.delta > 0 ? `${fmtMoney(round(m.price / m.delta, 4))}/${it?.unit ?? 'un'}` : '—'}</td>
                    <td>{m.store ? <Cap text={m.store} color="#8a8399" /> : '—'}</td>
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
export function BuyDialog({ food, s, onClose, extra }: { food: Food; s: ShopItem; onClose: () => void; extra?: { label: string; run: () => void } }) {
  const list = s.listId ? food.lists.find((l) => l.id === s.listId) : undefined
  const it = s.itemId ? food.byId.get(s.itemId) : undefined
  const [qty, setQty] = useState(numIn(s.qty ?? 1))
  const [paid, setPaid] = useState(numIn(s.priceEst))
  const [store, setStore] = useState(list?.store ?? s.store ?? '')
  const [day, setDay] = useState(todayISO())
  const [toStock, setToStock] = useState(!!it)
  const [origin, setOrigin] = useState(!!extra)
  const { settings } = useFinSettings()
  const cats = catsOf(settings, 'variavel')
  const [launch, setLaunch] = useState(false)
  const [cat, setCat] = useState(cats.find((c) => c.id === 'casa' || c.id === 'compras')?.id ?? cats[0]?.id ?? '')
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`Comprado: ${s.name}`}>
      <div className="grid gap-3 tablet:grid-cols-2">
        <TextField label={`Quantidade que veio${s.unit ? ` (${s.unit})` : ''}`} value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" autoFocus />
        <TextField label="Preço pago (R$)" value={paid} onChange={(e) => setPaid(e.target.value)} inputMode="decimal" />
        <TextField label="Estabelecimento" value={store} onChange={(e) => setStore(e.target.value)} />
        <TextField label="Data" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
      </div>
      <div className="mt-3 flex flex-col gap-2 text-sm">
        {it && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={toStock} onChange={(e) => setToStock(e.target.checked)} /> Somar {qty || '0'} {it.unit ?? ''} ao estoque de {it.name} (tem {fmtQty(it.stock, it.unit)})
          </label>
        )}
        {extra && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={origin} onChange={(e) => setOrigin(e.target.checked)} /> {extra.label}
          </label>
        )}
        {!s.listId && !s.expenseId && (
          <label className="flex flex-wrap items-center gap-2">
            <input type="checkbox" checked={launch} onChange={(e) => setLaunch(e.target.checked)} /> Lançar em Finanças, em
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
            const patch = { status: 'comprado' as const, boughtQty: q, paid: p, boughtOn: day, boughtStore: store.trim() || null }
            food.updateShop.mutate({ id: s.id, patch })
            if (it && toStock && q && q > 0) food.moveStock(it, q, 'compra', { price: p, store: store.trim() || null, day, ref: `shop:${s.id}` })
            if (extra && origin) extra.run()
            if (launch && p && p > 0) food.launchExpense({ kind: 'item', item: { ...s, ...patch } }, p, cat)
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
    <Dialog open onOpenChange={(o) => !o && onClose()} title={list ? `Editar ${list.name}` : 'Nova lista'}>
      <ListDialogBody {...props} />
    </Dialog>
  )
}

function ListDialogBody({ food, list, onClose, onCreated, onDeleted }: Parameters<typeof ListDialog>[0]) {
  const [f, setF] = useState({ name: list?.name ?? '', plannedFor: list?.plannedFor ?? '', category: list?.category ?? '', store: list?.store ?? '', notes: list?.notes ?? '' })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))
  const flow = useCreateFlow()
  const [items, setItems] = useState<string[]>([])
  const [item, setItem] = useState('')
  const addItem = () => {
    const names = item.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean)
    if (names.length) setItems((l) => [...l, ...names.filter((n) => !l.some((x) => fold(x) === fold(n)))])
    setItem('')
  }
  const save = () => {
    const data = { name: f.name.trim().slice(0, 120), plannedFor: f.plannedFor || null, category: f.category.trim() || null, store: f.store.trim() || null, notes: f.notes.trim() || null }
    if (list) food.updateList.mutate({ id: list.id, patch: data })
    else {
      const id = food.insertList.mutate({ ...data, status: 'aberta', position: Date.now() })
      const all = item.trim() ? [...items, item.trim()] : items
      all.forEach((name, i) => {
        // o que já existe no estoque vem com o cadastro; o resto entra só pelo nome
        const it = food.items.find((x) => (x.kind === 'ingrediente' || x.kind === 'produto') && fold(x.name) === fold(name))
        if (it) food.addToMarket([{ itemId: it.id, unit: it.unit ?? null, need: 0, buy: restockQty(it) || 1, sources: [{ t: 'avulso', id: null, label: 'escolhido' }] }], id)
        else food.insertShop.mutate({ kind: 'mercado', listId: id, itemId: null, name: name.slice(0, 200), category: null, qty: 1, unit: null, priceEst: null, origin: 'avulso', sources: [], status: 'pendente', position: Date.now() + i } as never)
      })
      setItems([])
      setItem('')
      return flow.after(id, () => (onCreated?.(id, !all.length), onClose()), 'Lista criada')
    }
    onClose()
  }
  return (
    <>
      <form className="flex flex-col gap-3" onSubmit={(e) => (e.preventDefault(), f.name.trim() && save())}>
        <TextField label="Nome" value={f.name} onChange={set('name')} autoFocus />
        {!list && (
          <div className="flex flex-wrap gap-1">
            {LIST_PRESETS.map((p) => (
              <Cap key={p} text={p} color="#8b6bb8" onClick={() => setF((s) => ({ ...s, name: p }))} />
            ))}
          </div>
        )}
        {!list && (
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
            {items.length > 0 && (
              <ul aria-label="Itens da lista nova">
                {items.map((x) => (
                  <li key={x}>
                    {x}
                    <button type="button" aria-label={`Tirar ${x}`} onClick={() => setItems((l) => l.filter((y) => y !== x))}>
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className="grid gap-3 tablet:grid-cols-2">
          <TextField label="Data planejada" type="date" value={f.plannedFor} onChange={set('plannedFor')} />
          <TextField label="Categoria" value={f.category} onChange={set('category')} placeholder="ex.: Mercado, Casa, Beleza" />
          <TextField label="Estabelecimento" value={f.store} onChange={set('store')} />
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
    const itemId = keep ? food.insertItem.mutate({ kind: group === 'casa' ? 'produto' : 'ingrediente', name: name.trim(), marketCat: cat, unit: unit.trim() || null, priceEst: num(price), ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false, position: Date.now() } as never) : null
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
          <TextField label="Unidade" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="un, kg, L…" />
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
        filter={(i) => (i.kind === 'ingrediente' || i.kind === 'produto') && (scope === 'tudo' || food.marketCatOf(i.marketCat)?.group !== 'casa')}
        onPick={(ids) => {
          food.addToMarket(ids.map((id) => { const it = food.byId.get(id)!; return { itemId: id, unit: it.unit ?? null, need: 0, buy: restockQty(it) || 1, sources: [{ t: 'avulso', id: null, label: 'escolhido' }] } }), listId)
          onClose()
        }}
      />
    </>
  )
}

type GenMode = 'receita' | 'dia' | 'dias' | 'escolhidos' | 'semana' | 'mes' | 'reposicao'
const GEN_LABELS: Record<GenMode, string> = { receita: 'Receita ou bebida', dia: 'Um dia', dias: 'Período', escolhidos: 'Dias escolhidos', semana: 'Semana', mes: 'Mês', reposicao: 'Só reposição' }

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
  const [recipes, setRecipes] = useState<{ id: string; servings: number }[]>([])
  const [picking, setPicking] = useState(false)
  const [slots, setSlots] = useState<MealSlot[]>([...PLAN_SLOTS, 'extra'])
  const [restock, setRestock] = useState(true)
  const [edits, setEdits] = useState<Record<string, { on: boolean; qty: string }>>({})
  const [target, setTarget] = useState<string>(listId ?? 'nova')
  const [newName, setNewName] = useState(mode === 'mes' ? 'Compra do mês' : 'Compra da semana')
  const range = useMemo(() => {
    if (mode === 'dia') return [from]
    if (mode === 'semana') return daysBetween(weekStart(from), addDays(weekStart(from), 6))
    if (mode === 'mes') {
      const ym = from.slice(0, 7)
      return daysBetween(`${ym}-01`, addDays(`${ym}-01`, new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate() - 1))
    }
    if (mode === 'dias') return daysBetween(from, to)
    if (mode === 'escolhidos') return days
    return []
  }, [mode, from, to, days])
  const lines = useMemo(() => {
    const meals: FoodMeal[] = mode === 'receita' || mode === 'reposicao' ? [] : food.meals.filter((m) => range.includes(m.day) && slots.includes(m.slot) && !m.done)
    const needs = mode === 'receita' ? recipes.flatMap((r) => { const it = food.byId.get(r.id); return it ? needsOf(it, r.servings, food.byId, { t: it.kind === 'montagem' ? 'montagem' : 'receita', id: it.id, label: it.name }) : [] }) : needsOfMeals(meals, food.byId)
    const cons: Consolidated[] = consolidate(needs)
    if (restock || mode === 'reposicao')
      for (const it of food.items) {
        if ((it.kind === 'ingrediente' || it.kind === 'produto') && restockQty(it) > 0 && !cons.some((c) => c.itemId === it.id) && (mode === 'reposicao' || food.marketCatOf(it.marketCat)?.group !== 'casa')) cons.push({ itemId: it.id, unit: it.unit ?? null, need: 0, sources: [{ t: 'estoque', id: it.id, label: 'reposição do mínimo' }] })
      }
    return cons.map((c) => {
      const it = food.byId.get(c.itemId)!
      return { c, it, buy: toBuy(c.need, it.stock, restock || mode === 'reposicao' ? it.stockMin : 0) }
    }).filter((l) => l.it)
  }, [food, mode, range, slots, recipes, restock])
  const key = (c: Consolidated) => `${c.itemId}|${c.unit ?? ''}`
  const state = (l: (typeof lines)[number]) => edits[key(l.c)] ?? { on: l.buy > 0, qty: numIn(l.buy) }
  const chosen = lines.filter((l) => state(l).on && (num(state(l).qty) ?? 0) > 0)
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
        <CountChips label="De onde" value={mode} onChange={setMode} options={(Object.keys(GEN_LABELS) as GenMode[]).map((m) => ({ value: m, label: GEN_LABELS[m] }))} />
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
          <p className="m-0 text-sm text-muted">Só o que está abaixo do mínimo no estoque (comida e casa), até o ideal.</p>
        ) : mode === 'escolhidos' ? (
          <div className="flex flex-wrap gap-1">
            {daysBetween(weekStart(today), addDays(weekStart(today), 20)).map((d) => (
              <Cap key={d} text={`${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][new Date(`${d}T12:00:00`).getDay()]} ${dm(d)}`} color={days.includes(d) ? 'var(--v-brand)' : '#8a8399'} className={days.includes(d) ? 'is-on' : undefined} onClick={() => setDays((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d]))} />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 tablet:grid-cols-2">
            <TextField label={mode === 'dias' ? 'De' : mode === 'mes' ? 'Um dia do mês' : mode === 'semana' ? 'Um dia da semana' : 'Dia'} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            {mode === 'dias' && <TextField label="Até" type="date" value={to} onChange={(e) => setTo(e.target.value)} />}
          </div>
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
            <h3>O que comprar</h3>
            <ul className="mk-gl" aria-label="Lista gerada">
              {lines.map((l) => {
                const st = state(l)
                return (
                  <li key={key(l.c)} className={st.on ? 'is-on' : undefined}>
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
            Criar ({chosen.length})
          </Button>
        </div>
      </div>
      <ItemPicker food={food} open={picking} onClose={() => setPicking(false)} title="O que vai preparar" filter={(i) => i.kind === 'preparo' || i.kind === 'montagem'} onPick={(ids) => setRecipes((s) => [...s, ...ids.filter((id) => !s.some((x) => x.id === id)).map((id) => ({ id, servings: food.byId.get(id)?.servings ?? 2 }))])} />
    </Dialog>
  )
}
