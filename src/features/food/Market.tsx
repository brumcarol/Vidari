import { FlowAnother, useCreateFlow } from '../common/createFlow'
import { useMemo, useState } from 'react'
import { Check, History, ListPlus, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import type { FoodMeal, MealSlot, ShopItem, ShopList } from '@/domain/entities'
import { addDays, consolidate, daysBetween, fmtMoney, fmtQty, MEAL_SLOT_LABELS, needsOf, needsOfMeals, PLAN_SLOTS, restockQty, round, toBuy, weekStart, type Consolidated } from '@/domain/food'
import { catsOf } from '@/domain/finance'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useFinSettings } from '../finance/useFinance'
import { longDate } from '../reading/BookArea'
import { Cap, ItemPicker, num, numIn } from './parts'
import type { Food } from './useFood'

const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
export const LIST_PRESETS = ['Compra do mês', 'Compra da semana', 'Reposição de casa', 'Alimentação', 'Beleza', 'Compras específicas', 'Compra rápida']
const SOURCE_COLORS: Record<string, string> = { refeicao: '#4f6fb0', receita: '#4f6fb0', montagem: '#b0703a', estoque: '#8a8399', wishlist: '#c2577f', beleza: '#b0507a', avulso: '#7d7790', lavanderia: '#3f8f8f' }

/**
 * O Mercado (um só): Alimentação mostra só a comida; Compras mostra tudo (casa, limpeza, lavanderia…) e também os itens
 * das Compras gerais que estão numa lista. As listas, os itens e o histórico são os mesmos nas duas portas.
 */
export function MarketView({ food, scope, listId, onList, onOpen }: { food: Food; scope: 'alimentacao' | 'tudo'; listId?: string; onList: (id: string | null) => void; onOpen: (id: string) => void }) {
  const [gen, setGen] = useState(false)
  const [add, setAdd] = useState(false)
  const [editList, setEditList] = useState<ShopList | 'new' | null>(null)
  const [done, setDone] = useState(false)
  const [buy, setBuy] = useState<ShopItem | null>(null)
  const [hist, setHist] = useState(false)
  const list = listId ? food.lists.find((l) => l.id === listId) : undefined
  const visible = (s: ShopItem) => (scope === 'tudo' ? s.kind === 'mercado' || !!s.listId : s.kind === 'mercado' && food.isFood(s))
  const open = food.lists.filter((l) => l.status === 'aberta')
  const rows = food.shop.filter((s) => visible(s) && s.status !== 'cancelado' && (list ? s.listId === list.id : s.status !== 'comprado' || s.boughtOn === todayISO()))
  const est = round(rows.reduce((t, s) => t + (s.priceEst ?? 0), 0), 2)
  const paid = round(rows.reduce((t, s) => t + (s.paid ?? 0), 0), 2)
  const groups = useMemo(() => {
    const g = new Map<string, { label: string; order: number; rows: ShopItem[] }>()
    for (const s of rows) {
      const mc = food.marketCatOf(s.category)
      const key = mc?.id ?? (s.kind === 'geral' ? `g:${s.category ?? ''}` : '—')
      const label = mc ? `${mc.emoji} ${mc.label}` : s.kind === 'geral' ? `🛍 ${s.category ?? 'Compras gerais'}` : 'Sem categoria'
      const cur = g.get(key) ?? { label, order: mc ? food.marketCats.indexOf(mc) : 900, rows: [] }
      cur.rows.push(s)
      g.set(key, cur)
    }
    return [...g.values()].sort((a, b) => a.order - b.order).map((x) => ({ ...x, rows: x.rows.sort((a, b) => Number(a.status === 'comprado') - Number(b.status === 'comprado') || a.name.localeCompare(b.name, 'pt-BR')) }))
  }, [rows, food])
  const toggle = (s: ShopItem) => {
    if (s.status === 'comprado') food.updateShop.mutate({ id: s.id, patch: { status: 'pendente' } })
    else setBuy(s)
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Listas">
        <button type="button" role="tab" aria-selected={!list && !hist} className={cn('fd-tab', !list && !hist && 'is-on')} onClick={() => (setHist(false), onList(null))}>
          Tudo pendente
        </button>
        {open.map((l) => (
          <button key={l.id} type="button" role="tab" aria-selected={list?.id === l.id && !hist} className={cn('fd-tab', list?.id === l.id && !hist && 'is-on')} onClick={() => (setHist(false), onList(l.id))}>
            {l.name}
          </button>
        ))}
        {list && list.status === 'concluida' && (
          <button type="button" role="tab" aria-selected className="fd-tab is-on">
            {list.name} ✓
          </button>
        )}
        <button type="button" className="fd-tab is-add" onClick={() => setEditList('new')}>
          <ListPlus aria-hidden className="h-4 w-4" /> Lista
        </button>
        <button type="button" role="tab" aria-selected={hist} className={cn('fd-tab', hist && 'is-on')} onClick={() => setHist(true)}>
          <History aria-hidden className="h-4 w-4" /> Histórico
        </button>
      </div>
      {hist ? (
        <MarketHistory food={food} scope={scope} onList={(id) => (setHist(false), onList(id))} onOpen={onOpen} />
      ) : (
        <>
          {list && (
            <p className="m-0 text-sm text-muted">
              {[list.plannedFor ? `planejada para ${longDate(list.plannedFor)}` : null, list.store, list.category, list.status === 'concluida' ? `concluída em ${list.doneOn ? longDate(list.doneOn) : ''}` : null, list.expenseId ? 'lançada em Finanças' : null].filter(Boolean).join(' · ')}
            </p>
          )}
          <div className="fd-stats">
            <div className="fd-stat"><small>Itens</small><b>{rows.length}</b></div>
            <div className="fd-stat"><small>Comprados</small><b>{rows.filter((r) => r.status === 'comprado').length}</b></div>
            <div className="fd-stat"><small>Estimado</small><b>{est > 0 ? fmtMoney(est) : '—'}</b></div>
            <div className="fd-stat"><small>Pago</small><b>{paid > 0 ? fmtMoney(paid) : '—'}</b></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setGen(true)}>
              <Sparkles aria-hidden className="h-4 w-4" /> Gerar lista
            </Button>
            <Button variant="secondary" onClick={() => setAdd(true)}>
              <Plus aria-hidden className="h-4 w-4" /> Item
            </Button>
            {list && (
              <>
                <Button variant="secondary" onClick={() => setEditList(list)}>
                  <Pencil aria-hidden className="h-4 w-4" /> Editar lista
                </Button>
                {list.status === 'aberta' ? (
                  <Button variant="secondary" onClick={() => setDone(true)}>
                    <Check aria-hidden className="h-4 w-4" /> Concluir lista
                  </Button>
                ) : (
                  !list.expenseId && (
                    <Button variant="secondary" onClick={() => setDone(true)}>
                      Lançar em Finanças
                    </Button>
                  )
                )}
              </>
            )}
          </div>
          {rows.length ? (
            <div className="nt-scroll">
              <table className="nt-table fd-market" aria-label={list ? `Lista ${list.name}` : 'Mercado'}>
                <thead>
                  <tr>
                    <th aria-label="Comprado" />
                    <th>Item</th>
                    <th>Qtd.</th>
                    <th>Categoria</th>
                    <th>Para quê</th>
                    {!list && <th>Lista</th>}
                    <th>Estimado</th>
                    <th>Pago</th>
                    <th aria-label="Ações" />
                  </tr>
                </thead>
                <tbody>
                  {groups.map((g) => [
                    <tr key={`g-${g.label}`} className="nt-group">
                      <td colSpan={list ? 8 : 9}>
                        {g.label} <span className="text-muted">· {g.rows.length}</span>
                      </td>
                    </tr>,
                    ...g.rows.map((s) => {
                      const mc = food.marketCatOf(s.category)
                      const ls = s.listId ? food.lists.find((l) => l.id === s.listId) : undefined
                      return (
                        <tr key={s.id} className={cn(s.status === 'comprado' && 'is-bought')}>
                          <td>
                            <button type="button" className={cn('fd-ck', s.status === 'comprado' && 'is-on')} aria-pressed={s.status === 'comprado'} aria-label={`${s.status === 'comprado' ? 'Desmarcar' : 'Marcar comprado'}: ${s.name}`} onClick={() => toggle(s)}>
                              {s.status === 'comprado' ? '✓' : ''}
                            </button>
                          </td>
                          <td className="fd-nm">{s.itemId ? <button type="button" className="fd-link" onClick={() => onOpen(s.itemId!)}>{s.name}</button> : s.name}</td>
                          <td>
                            <input className="fd-qty" aria-label={`Quantidade de ${s.name}`} defaultValue={numIn(s.qty)} inputMode="decimal" onBlur={(e) => { const v = num(e.target.value); if (v !== (s.qty ?? null)) food.updateShop.mutate({ id: s.id, patch: { qty: v } }) }} />
                            <span className="text-xs text-muted"> {s.unit ?? ''}</span>
                          </td>
                          <td>{mc ? <Cap text={mc.label} color={mc.group === 'casa' ? '#3f8f8f' : '#4e8a6a'} /> : s.category ? <Cap text={s.category} color="#8b6bb8" /> : '—'}</td>
                          <td>{s.sources.length ? s.sources.slice(0, 3).map((x, i) => <Cap key={i} text={x.label} color={SOURCE_COLORS[x.t] ?? '#8a8399'} />) : s.origin ? <Cap text={s.origin} color={SOURCE_COLORS[s.origin] ?? '#8a8399'} /> : '—'}{s.sources.length > 3 && <small className="text-muted">+{s.sources.length - 3}</small>}</td>
                          {!list && (
                            <td>
                              <select className="fd-sel" aria-label={`Lista de ${s.name}`} value={s.listId ?? ''} onChange={(e) => food.updateShop.mutate({ id: s.id, patch: { listId: e.target.value || null } })}>
                                <option value="">—</option>
                                {open.map((l) => (
                                  <option key={l.id} value={l.id}>
                                    {l.name}
                                  </option>
                                ))}
                              </select>
                              {ls && ls.status !== 'aberta' ? ` ${ls.name}` : ''}
                            </td>
                          )}
                          <td>
                            <input className="fd-qty" aria-label={`Estimado de ${s.name}`} defaultValue={numIn(s.priceEst)} inputMode="decimal" placeholder="R$" onBlur={(e) => { const v = num(e.target.value); if (v !== (s.priceEst ?? null)) food.updateShop.mutate({ id: s.id, patch: { priceEst: v } }) }} />
                          </td>
                          <td className="tabular-nums">{s.paid != null ? fmtMoney(s.paid) : ''}</td>
                          <td>
                            <button type="button" className="icon-btn" aria-label={`Tirar ${s.name}`} onClick={() => food.removeShop.mutate(s, `${s.name} saiu da lista`)}>
                              <Trash2 aria-hidden className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      )
                    }),
                  ])}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted">Nada para comprar aqui. Use “Gerar lista” para trazer o que as refeições, as receitas e o estoque pedem.</p>
          )}
        </>
      )}
      <GenerateDialog food={food} open={gen} onClose={() => setGen(false)} initial={{ mode: 'semana', from: weekStart(todayISO()), to: addDays(weekStart(todayISO()), 6) }} listId={list?.status === 'aberta' ? list.id : undefined} onCreated={onList} />
      {add && <AddMarketItem food={food} scope={scope} listId={list?.status === 'aberta' ? list.id : null} onClose={() => setAdd(false)} />}
      {editList && <ListDialog food={food} list={editList === 'new' ? null : editList} onClose={() => setEditList(null)} onCreated={onList} onDeleted={() => onList(null)} />}
      {done && list && <CompleteListDialog food={food} list={list} onClose={() => setDone(false)} />}
      {buy && <BuyDialog food={food} s={buy} onClose={() => setBuy(null)} />}
    </>
  )
}

function MarketHistory({ food, scope, onList, onOpen }: { food: Food; scope: 'alimentacao' | 'tudo'; onList: (id: string) => void; onOpen: (id: string) => void }) {
  const done = food.lists.filter((l) => l.status === 'concluida')
  const buys = food.moves.filter((m) => m.reason === 'compra' && (scope === 'tudo' || food.marketCatOf(food.byId.get(m.itemId)?.marketCat)?.group !== 'casa')).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 200)
  return (
    <>
      <h3 className="fd-h3">Listas concluídas</h3>
      {done.length ? (
        <div className="nt-scroll">
          <table className="nt-table" aria-label="Listas concluídas">
            <thead><tr><th>Lista</th><th>Concluída</th><th>Itens</th><th>Pago</th><th>Finanças</th></tr></thead>
            <tbody>
              {done.map((l) => {
                const t = food.listTotals(l.id)
                return (
                  <tr key={l.id}>
                    <td><button type="button" className="fd-link font-semibold" onClick={() => onList(l.id)}>{l.name}</button></td>
                    <td>{l.doneOn ? longDate(l.doneOn) : '—'}</td>
                    <td>{t.rows.length}</td>
                    <td>{t.paid ? fmtMoney(t.paid) : '—'}</td>
                    <td>{l.expenseId ? <Cap text="lançada" color="#4e8a6a" /> : <Cap text="não lançada" color="#8a8399" />}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="m-0 text-sm text-muted">Nenhuma lista concluída ainda.</p>
      )}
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

/** Concluir a lista e (se ela quiser) lançar o total pago em Finanças. Uma lista lançada não lança de novo. */
function CompleteListDialog({ food, list, onClose }: { food: Food; list: ShopList; onClose: () => void }) {
  const t = food.listTotals(list.id)
  const pending = t.rows.filter((r) => r.status !== 'comprado')
  const { settings } = useFinSettings()
  const cats = catsOf(settings, 'variavel')
  const [cat, setCat] = useState(cats.find((c) => c.id === 'alimentacao')?.id ?? cats[0]?.id ?? '')
  const [amount, setAmount] = useState(numIn(t.paid || null))
  const [launch, setLaunch] = useState(!list.expenseId && t.paid > 0)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={list.status === 'aberta' ? `Concluir: ${list.name}` : `Lançar: ${list.name}`}>
      <div className="flex flex-col gap-3 text-sm">
        <p className="m-0">
          {t.done} de {t.rows.length} comprados · estimado {fmtMoney(t.est)} · pago {fmtMoney(t.paid)}
        </p>
        {pending.length > 0 && list.status === 'aberta' && <p className="m-0 text-muted">{pending.length} ainda sem marcar ficam na lista concluída como não comprados.</p>}
        {list.expenseId ? (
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
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            onClick={() => {
              const doneOn = list.doneOn ?? todayISO()
              if (list.status === 'aberta') food.updateList.mutate({ id: list.id, patch: { status: 'concluida', doneOn } })
              if (launch && !list.expenseId) food.launchExpense({ kind: 'list', list: { ...list, doneOn } }, num(amount) ?? 0, cat)
              onClose()
            }}
          >
            {list.status === 'aberta' ? 'Concluir' : 'Lançar'}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

export function ListDialog(props: { food: Food; list: ShopList | null; onClose: () => void; onCreated?: (id: string) => void; onDeleted?: () => void }) {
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
  const save = () => {
    const data = { name: f.name.trim().slice(0, 120), plannedFor: f.plannedFor || null, category: f.category.trim() || null, store: f.store.trim() || null, notes: f.notes.trim() || null }
    if (list) food.updateList.mutate({ id: list.id, patch: data })
    else {
      const id = food.insertList.mutate({ ...data, status: 'aberta', position: Date.now() })
      return flow.after(id, () => (onCreated?.(id), onClose()), 'Lista criada')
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
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Gerar lista" wide>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-1" role="group" aria-label="De onde">
          {(Object.keys(GEN_LABELS) as GenMode[]).map((m) => (
            <Cap key={m} text={GEN_LABELS[m]} color="#8b6bb8" className={mode === m ? 'is-on' : undefined} onClick={() => setMode(m)} />
          ))}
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
              <Cap key={s} text={MEAL_SLOT_LABELS[s]} color={slots.includes(s) ? '#4f6fb0' : '#bbb'} className={slots.includes(s) ? 'is-on' : undefined} onClick={() => setSlots((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]))} />
            ))}
            <Cap text="só bebidas" color="#8b6bb8" onClick={() => setSlots(['cafe', 'lanche'])} />
            <Cap text="só sobremesas" color="#c2577f" onClick={() => setSlots(['sobremesa'])} />
          </div>
        )}
        {mode !== 'reposicao' && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} /> Completar o estoque mínimo
          </label>
        )}
        {lines.length ? (
          <div className="nt-scroll">
            <table className="nt-table" aria-label="Lista gerada">
              <thead><tr><th aria-label="Pôr" /><th>Item</th><th>Precisa</th><th>Tem</th><th>Comprar</th><th>De onde</th></tr></thead>
              <tbody>
                {lines.map((l) => {
                  const st = state(l)
                  return (
                    <tr key={key(l.c)}>
                      <td><input type="checkbox" aria-label={`Pôr ${l.it.name}`} checked={st.on} onChange={(e) => setEdits((x) => ({ ...x, [key(l.c)]: { ...st, on: e.target.checked } }))} /></td>
                      <td className="font-semibold">{l.it.name}</td>
                      <td className="tabular-nums">{l.c.need ? fmtQty(l.c.need, l.c.unit) : '—'}</td>
                      <td className="tabular-nums">{l.it.stock == null ? '—' : fmtQty(l.it.stock, l.it.unit)}</td>
                      <td><input className="fd-qty" aria-label={`Comprar de ${l.it.name}`} value={st.qty} inputMode="decimal" onChange={(e) => setEdits((x) => ({ ...x, [key(l.c)]: { on: true, qty: e.target.value } }))} /> <span className="text-xs text-muted">{l.c.unit ?? ''}</span></td>
                      <td>{l.c.sources.slice(0, 3).map((s, i) => <Cap key={i} text={s.label} color={SOURCE_COLORS[s.t] ?? '#8a8399'} />)}{l.c.sources.length > 3 && <small className="text-muted"> +{l.c.sources.length - 3}</small>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="m-0 text-sm text-muted">Nada para comprar nesse período (as refeições já feitas não entram; receitas sem ingredientes com quantidade também não).</p>
        )}
        <div className="grid gap-3 tablet:grid-cols-2">
          <SelectField label="Pôr em" value={target} onChange={(e) => setTarget(e.target.value)} options={[{ value: 'nova', label: 'Uma lista nova' }, ...food.lists.filter((l) => l.status === 'aberta').map((l) => ({ value: l.id, label: l.name })), { value: 'solta', label: 'Sem lista (só no Mercado)' }]} />
          {target === 'nova' && <TextField label="Nome da lista" value={newName} onChange={(e) => setNewName(e.target.value)} />}
        </div>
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
