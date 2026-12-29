import { GroupList } from '../catalog/GroupList'
import { newId } from '@/lib/id'
import { DayPicker } from '../common/DayPicker'
import { fold } from '@/lib/search'
import { useCollection } from '@/data/hooks'
import { Fragment, useMemo, useState, type CSSProperties } from 'react'
import { useNavigate, useRouterState, useSearch } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, CalendarDays, Check, ChefHat, CookingPot, PackageOpen, Utensils, ChevronLeft, ChevronRight, Copy, Pencil, Plus, Settings2, ShoppingBasket, Sparkles, Trash2, X } from 'lucide-react'
import { Button, Dialog, SelectField, TextField } from '@/design-system/components'
import { pageByKey } from '@/config/navigation'
import type { FoodItem, FoodMeal, MealItem, MealSlot } from '@/domain/entities'
import { Block, Line } from '../common/Blocks'
import { CatsButton } from '../common/CatsEditor'
import { addDays, consolidate, dishAsRecipe, isRecipe, DEFAULT_FOOD_CATS, fmtMoney, fmtQty, MEAL_SLOT_ICONS, MEAL_SLOT_LABELS, needsOf, needsOfMeals, PLAN_SLOTS, restockQty, SPLIT_SLOTS, STARTER_ITEMS, stockState, STOCK_STATE_COLORS, STOCK_STATE_LABELS, avgUnitPrice, purchasesOf, weekStart, type FoodCat } from '@/domain/food'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { NotionTable, textCol, type NCol } from '../common/NotionTable'
import { longDate } from '../reading/BookArea'
import { Cap, catInfo, ConsumeDialog, FoodItemDialog, ItemPicker, StockStepper, Thumb } from './parts'
import { FoodItemPage } from './ItemPage'
import { RecipePage } from './RecipePage'
import { makeNow, RecipesView, StockIdeas, StockIdeasButton } from './Recipes'
import { Dish, RecipeCover, stockLook, StockShape } from './Shapes'
import { Photo } from '../explore/PhotoField'
import { witchLook } from './WitchVessels'
import { Shelf, ShelfItem, ShelfRow } from '../common/Shelf'
import { CountChips } from '../common/Toolbar'
import { SearchBox } from '../common/SearchBox'
import { usePageViews, ViewsMenu, ViewTabs, type ViewOption } from '../common/PageViews'
import { inCart, toggleCart, MarketView, GenerateDialog } from './Market'
import { useFood, type Food } from './useFood'
import type { FoodSearch } from './search'

const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
const wd = (iso: string) => WD[new Date(`${iso}T12:00:00`).getDay()]!

/** Alimentação (Saúde/Corpo) e as subpáginas: a mesma página escolhe a parte pelo endereço. */
export function FoodPage() {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const key = path.endsWith('/refeicoes') ? 'alimentacao-refeicoes' : path.endsWith('/receitas') ? 'alimentacao-receitas' : path.endsWith('/biblioteca') ? 'alimentacao-biblioteca' : path === '/casa/estoque' ? 'casa-estoque' : path === '/pilares/espiritualidade/estoque' ? 'estoque-espiritual' : path.endsWith('/estoque') ? 'alimentacao-estoque' : path.endsWith('/mercado') ? 'alimentacao-mercado' : 'alimentacao'
  const page = pageByKey(key)!
  const search = useSearch({ strict: false }) as FoodSearch
  const navigate = useNavigate()
  const food = useFood()
  const open = (id: string) => void navigate({ to: path as never, search: { item: id } as never })
  const item = search.item ? food.byId.get(search.item) : undefined
  return (
    <>
      <PageHeader page={item ? { ...page, label: item.name } : page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        {item && isRecipe(item) ? (
          <RecipePage key={item.id} food={food} it={item} vez={search.vez} onOpen={open} onBack={() => void navigate({ to: path as never, search: {} as never })} />
        ) : item ? (
          <FoodItemPage food={food} it={item} onOpen={open} onBack={() => void navigate({ to: path as never, search: {} as never })} />
        ) : key === 'alimentacao-refeicoes' ? (
          <MealsPlan food={food} onOpen={open} />
        ) : key === 'alimentacao-receitas' ? (
          <RecipesView food={food} onOpen={open} />
        ) : key === 'alimentacao-biblioteca' ? (
          <Library food={food} onOpen={open} />
        ) : key === 'alimentacao-estoque' || key === 'casa-estoque' || key === 'estoque-espiritual' ? (
          <StockView food={food} scope={key === 'estoque-espiritual' ? 'bruxaria' : 'tudo'} onOpen={open} />
        ) : key === 'alimentacao-mercado' ? (
          <MarketView food={food} scope="alimentacao" listId={search.lista} onList={(id) => void navigate({ to: path as never, search: (id ? { lista: id } : {}) as never })} onOpen={open} />
        ) : (
          <FoodHome food={food} onOpen={open} />
        )}
      </div>
    </>
  )
}

/* ─────────────────────────── refeições: ajudantes ─────────────────────────── */

function useMealOps(food: Food) {
  const find = (day: string, slot: MealSlot) => food.meals.find((m) => m.day === day && m.slot === slot)
  const setItems = (day: string, slot: MealSlot, items: MealItem[], meal?: FoodMeal) => {
    const m = meal ?? find(day, slot)
    if (m) food.updateMeal.mutate({ id: m.id, patch: { items } })
    else food.insertMeal.mutate({ day, slot, items, done: false, stockDone: false, position: Date.now() })
  }
  const add = (day: string, slot: MealSlot, ids: string[], role?: 'comer' | 'beber', meal?: FoodMeal) => {
    const m = meal ?? find(day, slot)
    const cur = m?.items ?? []
    setItems(day, slot, [...cur, ...ids.filter((id) => !cur.some((x) => x.id === id && (x.role ?? null) === (role ?? null))).map((id) => ({ id, role: role ?? null }))], m)
  }
  /** copia os horários de um dia para outro (soma ao que já tem, sem repetir) */
  const copyDay = (from: string, to: string) => {
    for (const m of food.meals.filter((x) => x.day === from)) {
      if (m.slot === 'extra') {
        food.insertMeal.mutate({ day: to, slot: 'extra', title: m.title ?? null, items: m.items, done: false, stockDone: false, position: Date.now() })
        continue
      }
      const t = find(to, m.slot)
      const merged = [...(t?.items ?? [])]
      for (const i of m.items) if (!merged.some((x) => x.id === i.id && (x.role ?? null) === (i.role ?? null))) merged.push(i)
      setItems(to, m.slot, merged, t)
    }
  }
  const clearDay = (day: string) => food.meals.filter((m) => m.day === day).forEach((m) => food.removeMeal.mutate(m, 'Dia limpo'))
  return { find, setItems, add, copyDay, clearDay }
}

const isDrink = (food: Food, it: FoodItem) => !!food.catOf(it.category)?.drink

/** Um horário (café, almoço…) de um dia: itens com foto, + comer / + beber, trocar, marcar feita. */
function SlotCard({ food, day, slot, meal, onOpen, compact }: { food: Food; day: string; slot: MealSlot; meal?: FoodMeal; onOpen: (id: string) => void; compact?: boolean }) {
  const ops = useMealOps(food)
  const [pick, setPick] = useState<null | 'comer' | 'beber' | 'tudo' | { swap: number }>(null)
  const [consume, setConsume] = useState(false)
  const split = SPLIT_SLOTS.includes(slot)
  const items = meal?.items ?? []
  const needs = meal ? consolidate(needsOfMeals([meal], food.byId)) : []
  const missing = needs.filter((n) => {
    const it = food.byId.get(n.itemId)
    return it?.stock != null && it.stock < n.need
  })
  const row = (role: 'comer' | 'beber' | null) =>
    items
      .map((mi, idx) => ({ mi, idx }))
      .filter(({ mi }) => (role ? (mi.role ?? 'comer') === role : true))
      .map(({ mi, idx }) => {
        const it = food.byId.get(mi.id)
        if (!it) return null
        return (
          <li key={`${mi.id}-${idx}`} className="fd-mi">
            <button type="button" className="fd-mi-open" onClick={() => onOpen(it.id)}>
              <Dish food={food} it={it} />
              <span className="min-w-0">{it.name}</span>
            </button>
            {!compact && (
              <span className="fd-mi-act">
                <button type="button" className="icon-btn" aria-label={`Trocar ${it.name}`} title="Trocar" onClick={() => setPick({ swap: idx })}>
                  ⇄
                </button>
                <button type="button" className="icon-btn" aria-label={`Tirar ${it.name}`} onClick={() => ops.setItems(day, slot, items.filter((_, j) => j !== idx), meal)}>
                  <X aria-hidden className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
          </li>
        )
      })
  const swapRole = pick && typeof pick === 'object' ? (items[pick.swap]?.role ?? null) : null
  return (
    <section className={cn('fd-slot', meal?.done && 'is-done')} aria-label={`${MEAL_SLOT_LABELS[slot]} ${dm(day)}`}>
      <header>
        <span className="fd-slot-t">
          {MEAL_SLOT_ICONS[slot]} {meal?.title || MEAL_SLOT_LABELS[slot]}
        </span>
        {meal?.done && <Cap text="✓ Feita" color="#4e8a6a" />}
      </header>
      {split ? (
        <>
          <p className="fd-lbl">Comer</p>
          <ul className="fd-mis">{row('comer')}</ul>
          <p className="fd-lbl">Beber</p>
          <ul className="fd-mis">{row('beber')}</ul>
        </>
      ) : (
        <ul className="fd-mis">{row(null)}</ul>
      )}
      {!items.length && <p className="m-0 text-xs text-muted">Nada planejado.</p>}
      {missing.length > 0 && <Cap text={`falta ${missing.map((m) => food.byId.get(m.itemId)?.name).join(', ')}`} color="#b0703a" />}
      {!compact && (
        <div className="fd-slot-act">
          {split ? (
            <>
              <button type="button" className="cap-n is-add" onClick={() => setPick('comer')}>
                + comer
              </button>
              <button type="button" className="cap-n is-add" onClick={() => setPick('beber')}>
                + beber
              </button>
            </>
          ) : (
            <button type="button" className="cap-n is-add" onClick={() => setPick('tudo')}>
              + item
            </button>
          )}
          {meal && items.length > 0 && (
            <Button
              size="sm"
              variant={meal.done ? 'ghost' : 'secondary'}
              onClick={() => {
                if (meal.done) food.setMealDone(meal, false)
                else {
                  food.setMealDone(meal, true)
                  if (!meal.stockDone && needs.length) setConsume(true)
                }
              }}
            >
              <Check aria-hidden className="h-4 w-4" /> {meal.done ? 'Desmarcar' : 'Marcar feita'}
            </Button>
          )}
        </div>
      )}
      <ItemPicker
        food={food}
        open={!!pick}
        onClose={() => setPick(null)}
        title={pick === 'beber' || swapRole === 'beber' ? `Bebidas: ${MEAL_SLOT_LABELS[slot]}` : `${MEAL_SLOT_LABELS[slot]}: escolher`}
        multi={!(pick && typeof pick === 'object')}
        filter={(it) => it.kind !== 'produto' && (pick === 'beber' || swapRole === 'beber' ? isDrink(food, it) : pick === 'comer' || swapRole === 'comer' ? !isDrink(food, it) : true)}
        onPick={(ids) => {
          if (pick && typeof pick === 'object') {
            ops.setItems(day, slot, items.map((x, j) => (j === pick.swap ? { ...x, id: ids[0]! } : x)), meal)
          } else ops.add(day, slot, ids, pick === 'beber' ? 'beber' : pick === 'comer' ? 'comer' : undefined, meal)
        }}
      />
      {meal && (
        <ConsumeDialog
          food={food}
          open={consume}
          onClose={() => setConsume(false)}
          title={`Dar baixa no estoque? ${MEAL_SLOT_LABELS[slot]}`}
          rows={needs.map((n) => ({ itemId: n.itemId, qty: n.need, unit: n.unit }))}
          refId={`meal:${meal.id}`}
          note={`${MEAL_SLOT_LABELS[slot]} ${dm(day)}`}
          onDone={() => food.updateMeal.mutate({ id: meal.id, patch: { stockDone: true } })}
        />
      )}
    </section>
  )
}

function DaySlots({ food, day, onOpen, onCell }: { food: Food; day: string; onOpen: (id: string) => void; onCell: (slot: MealSlot) => void }) {
  const [extra, setExtra] = useState(false)
  const [name, setName] = useState('')
  const extras = food.meals.filter((m) => m.day === day && m.slot === 'extra')
  return (
    <>
      <div className="wm-one" role="group" aria-label="Cardápio do dia">
        {PLAN_SLOTS.map((s) => {
          const m = food.meals.find((x) => x.day === day && x.slot === s)
          const its = (m?.items ?? []).map((i) => food.byId.get(i.id)).filter((x): x is FoodItem => !!x)
          return (
            <button key={s} type="button" className={cn('wm-cell', !its.length && 'is-empty')} aria-label={`Editar ${MEAL_SLOT_LABELS[s]} de ${dm(day)}`} onClick={() => onCell(s)}>
              <small>{MEAL_SLOT_LABELS[s]}</small>
              {its.length ? <Dish food={food} it={its.find((i) => i.photo) ?? its[0]} /> : <Plus aria-hidden />}
              <span>{its.length ? its.map((i) => i.name).join(', ') : 'escolher'}</span>
              {m?.done && <i className="wm-ok" aria-label="feita"><Check aria-hidden /></i>}
            </button>
          )
        })}
      </div>
      <div className="fd-slots">
        {extras.map((m) => (
          <SlotCard key={m.id} food={food} day={day} slot="extra" meal={m} onOpen={onOpen} />
        ))}
      </div>
      <div>
        <Button variant="secondary" size="sm" onClick={() => setExtra(true)}>
          <Plus aria-hidden className="h-4 w-4" /> Refeição extra
        </Button>
      </div>
      <Dialog open={extra} onOpenChange={setExtra} title="Refeição extra">
        <TextField label="Nome (ex.: ceia, pré-treino)" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <div className="mt-3 flex justify-end">
          <Button
            onClick={() => {
              food.insertMeal.mutate({ day, slot: 'extra', title: name.trim() || 'Extra', items: [], done: false, stockDone: false, position: Date.now() })
              setName('')
              setExtra(false)
            }}
          >
            Criar
          </Button>
        </div>
      </Dialog>
    </>
  )
}

/* ─────────────────────────────── Início ─────────────────────────────── */

/** Opt-in: um hábito que se marca sozinho quando todas as refeições planejadas do dia estão feitas. */
function MealHabitPick({ food }: { food: Food }) {
  const habits = (useCollection('habits').data ?? []).filter((h) => !h.deletedAt && !h.archived)
  if (!habits.length) return null
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
      <span>Marcar um hábito quando todas as refeições do dia forem feitas:</span>
      <select className="fd-sel is-pill" aria-label="Hábito ligado às refeições" value={food.mealHabitId ?? ''} onChange={(e) => food.saveMealHabit(e.target.value || null)}>
        <option value="">nenhum</option>
        {habits.map((h) => (
          <option key={h.id} value={h.id}>
            {h.name}
          </option>
        ))}
      </select>
    </div>
  )
}

/** Um dia do cardápio, em lista pequena: o prato, o nome e o feito (prévia aprovada em 23/12: nada grande). */
function DayMenu({ food, day, onOpen, label }: { food: Food; day: string; onOpen: (id: string) => void; label: string }) {
  const [slot, setSlot] = useState<MealSlot | null>(null)
  const [consume, setConsume] = useState<FoodMeal | null>(null)
  const meals = food.meals.filter((m) => m.day === day)
  const extras = meals.filter((m) => m.slot === 'extra' && m.items.length)
  const rows = [...PLAN_SLOTS.map((s) => ({ key: s as string, slot: s, m: meals.find((x) => x.slot === s) })), ...extras.map((m) => ({ key: m.id, slot: 'extra' as MealSlot, m }))]
  const needs = consume ? consolidate(needsOfMeals([consume], food.byId)) : []
  return (
    <>
      <div role="group" aria-label={label}>
        {rows.map(({ key, slot: s, m }) => {
          const its = (m?.items ?? []).map((i) => food.byId.get(i.id)).filter((x): x is FoodItem => !!x)
          const t = m?.title || MEAL_SLOT_LABELS[s]
          return (
            <Line
              key={key}
              role="group"
              aria-label={`${t} ${dm(day)}`}
              title={t}
              sub={its.length ? its.map((i) => i.name).join(', ') : 'escolher'}
              done={m?.done}
              checkLabel={`${m?.done ? 'Desmarcar' : 'Marcar feita'}: ${t}`}
              onCheck={
                m && its.length > 0
                  ? () => {
                      food.setMealDone(m, !m.done)
                      if (!m.done && !m.stockDone && consolidate(needsOfMeals([m], food.byId)).length) setConsume(m)
                    }
                  : undefined
              }
              media={its.length ? undefined : <Plus aria-hidden className="li-plus" />}
              onOpen={() => (s === 'extra' ? its[0] && onOpen(its[0].id) : setSlot(s))}
              openLabel={its.length ? `Abrir ${t}: ${its.map((i) => i.name).join(', ')}` : `Escolher ${t}`}
            />
          )
        })}
      </div>
      {slot && (
        <Dialog side open onOpenChange={(o) => !o && setSlot(null)} title={`${MEAL_SLOT_LABELS[slot]} · ${wd(day)} ${dm(day)}`}>
          <SlotCard food={food} day={day} slot={slot} meal={food.meals.find((m) => m.day === day && m.slot === slot)} onOpen={(id) => (setSlot(null), onOpen(id))} />
        </Dialog>
      )}
      {consume && (
        <ConsumeDialog
          food={food}
          open
          onClose={() => setConsume(null)}
          title={`Dar baixa no estoque? ${MEAL_SLOT_LABELS[consume.slot]}`}
          rows={needs.map((n) => ({ itemId: n.itemId, qty: n.need, unit: n.unit }))}
          refId={`meal:${consume.id}`}
          note={`${MEAL_SLOT_LABELS[consume.slot]} ${dm(day)}`}
          onDone={() => food.updateMeal.mutate({ id: consume.id, patch: { stockDone: true } })}
        />
      )}
    </>
  )
}

function FoodHome({ food, onOpen }: { food: Food; onOpen: (id: string) => void }) {
  const today = todayISO()
  const tomorrow = addDays(today, 1)
  const [gen, setGen] = useState(false)
  const [ideas, setIdeas] = useState(false)
  const navigate = useNavigate()
  const near = food.meals.filter((m) => (m.day === today || m.day === tomorrow) && !m.done)
  const missing = consolidate(needsOfMeals(near, food.byId)).filter((n) => {
    const it = food.byId.get(n.itemId)
    return it?.stock != null && it.stock < n.need
  })
  const low = food.items.filter((i) => (i.kind === 'ingrediente' || i.kind === 'produto') && !['casa', 'bruxaria'].includes(food.marketCatOf(i.marketCat)?.group ?? '') && ['acabando', 'acabou'].includes(stockState(i)))
  const toGet = food.shop.filter((s) => s.kind === 'mercado' && food.isFood(s) && s.status !== 'comprado' && s.status !== 'cancelado')
  const pending = toGet.length
  const cost = toGet.reduce((n, s) => n + (s.priceEst ?? 0), 0)
  const ready = makeNow(food)
  const recipes = food.items.filter(isRecipe).length
  const td = food.meals.filter((m) => m.day === today && m.items.length)
  const week = food.meals.filter((m) => m.items.length && m.day >= weekStart(today) && m.day < addDays(weekStart(today), 7)).length
  return (
    <>
      <SubpageHub
        parent="alimentacao"
        label="Partes de Alimentação"
        info={{
          'alimentacao-refeicoes': `${week} ${week === 1 ? 'refeição' : 'refeições'} nesta semana`,
          'alimentacao-receitas': `${recipes} ${recipes === 1 ? 'receita' : 'receitas'}`,
          'alimentacao-biblioteca': `${food.items.length - recipes} cadastrados`,
          'alimentacao-estoque': low.length ? `${low.length} acabando` : 'em dia',
          'alimentacao-mercado': `${pending} para comprar`,
        }}
      />
      <div className="bls is-even">
        <Block icon={Utensils} color="#a8760f" title="Hoje" label="Cardápio de hoje" note={td.length ? `${td.filter((m) => m.done).length} de ${td.length}` : undefined}>
          <DayMenu food={food} day={today} onOpen={onOpen} label="Hoje" />
          {missing.length > 0 && (
            <p className="fd-note">
              <span>
                <b>
                  {missing.length} {missing.length === 1 ? 'ingrediente faltando' : 'ingredientes faltando'}
                </b>{' '}
                para hoje e amanhã: {missing.map((m) => food.byId.get(m.itemId)?.name).join(', ')}
              </span>
              <Button size="sm" variant="secondary" onClick={() => setGen(true)}>
                Pôr na lista
              </Button>
            </p>
          )}
        </Block>
        <Block icon={CalendarDays} color="#6b4c9a" title="Amanhã" note={dm(tomorrow)}>
          <DayMenu food={food} day={tomorrow} onOpen={onOpen} label="Amanhã" />
        </Block>
        <div className="bls-col">
        <Block icon={PackageOpen} color="#805a43" title="Acabando" label="Acabando em casa" note={low.length || undefined}>
          {low.length ? (
            low.slice(0, 6).map((i) => (
              <Line
                key={i.id}
                media={<StockShape it={i} />}
                title={i.name}
                sub={(i.stock ?? 0) <= 0 ? 'acabou' : `${(i.stock ?? 0) === 1 ? 'resta' : 'restam'} ${fmtQty(i.stock, i.unit)}`}
                onOpen={() => onOpen(i.id)}
                end={
                  toGet.some((x) => x.itemId === i.id) ? (
                    <small className="li-end">na lista</small>
                  ) : (
                    <button type="button" className="mini" aria-label={`Comprar ${i.name}`} onClick={() => food.addToMarket([{ itemId: i.id, unit: i.unit ?? null, need: 0, buy: restockQty(i) || 1, sources: [{ t: 'estoque', id: i.id, label: 'acabando em casa' }] }], null)}>
                      comprar
                    </button>
                  )
                }
              />
            ))
          ) : (
            <p className="bl-empty">Nada abaixo do mínimo.</p>
          )}
          {low.length > 6 && (
            <button type="button" className="bl-more" onClick={() => void navigate({ to: '/corpo/alimentacao/estoque' as never })}>
              ver todos no Estoque
            </button>
          )}
        </Block>
        <Block icon={CookingPot} color="#3f6799" title="Dá para fazer agora" note="com o estoque">
          {ready.slice(0, 4).map((r) => (
            <Line key={r.id} media={<RecipeCover food={food} it={r} className="is-sm" />} title={r.name} sub={[r.minutes != null ? `${r.minutes} min` : null, 'tem tudo'].filter(Boolean).join(', ')} onOpen={() => onOpen(r.id)} />
          ))}
          {!ready.length && <p className="bl-empty">Nada inteiro com o que está no estoque agora. A conta usa as quantidades dos ingredientes.</p>}
          {ready.length > 0 && (
            <button type="button" className="bl-more" onClick={() => setIdeas(true)}>
              escolher e pôr no cardápio
            </button>
          )}
        </Block>
        <Block icon={ShoppingBasket} color="#2f7a55" title="Mercado" note={cost ? fmtMoney(cost) : toGet.length || undefined}>
          {toGet.slice(0, 5).map((x) => (
            <Line key={x.id} done={inCart(x)} checkLabel={`${inCart(x) ? 'Tirar do carrinho' : 'Peguei'}: ${x.name}`} onCheck={() => toggleCart(food, x)} title={x.name} sub={x.qty ? fmtQty(x.qty, x.unit) : undefined} onOpen={() => void navigate({ to: '/corpo/alimentacao/mercado' as never })} />
          ))}
          {!toGet.length && <p className="bl-empty">Nada para comprar.</p>}
          {toGet.length > 5 && (
            <button type="button" className="bl-more" onClick={() => void navigate({ to: '/corpo/alimentacao/mercado' as never })}>
              mais {toGet.length - 5} no Mercado
            </button>
          )}
        </Block>
        </div>
      </div>
      <MealHabitPick food={food} />
      <GenerateDialog food={food} open={gen} onClose={() => setGen(false)} initial={{ mode: 'dias', from: today, to: tomorrow }} />
      {ideas && <StockIdeas food={food} onClose={() => setIdeas(false)} onOpen={onOpen} />}
    </>
  )
}

/* ─────────────────────────────── Refeições ─────────────────────────────── */

function MealsPlan({ food, onOpen }: { food: Food; onOpen: (id: string) => void }) {
  const today = todayISO()
  const [mode, setMode] = useState<'dia' | 'semana' | 'mes'>('semana')
  const [anchor, setAnchor] = useState(today)
  const [gen, setGen] = useState(false)
  const [copy, setCopy] = useState<null | { from: string; week?: boolean }>(null)
  const [cell, setCell] = useState<null | { day: string; slot: MealSlot }>(null)
  const ops = useMealOps(food)
  const ws = weekStart(anchor)
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i))
  const ym = anchor.slice(0, 7)
  const move = (n: number) => {
    if (mode === 'dia') setAnchor(addDays(anchor, n))
    else if (mode === 'semana') setAnchor(addDays(anchor, 7 * n))
    else {
      const d = new Date(`${ym}-01T12:00:00`)
      d.setMonth(d.getMonth() + n)
      setAnchor(d.toISOString().slice(0, 10))
    }
  }
  const range = mode === 'dia' ? { from: anchor, to: anchor } : mode === 'semana' ? { from: ws, to: addDays(ws, 6) } : { from: `${ym}-01`, to: addDays(`${ym}-01`, new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate() - 1) }
  const label = mode === 'dia' ? longDate(anchor) : mode === 'semana' ? `${dm(days[0]!)} a ${dm(days[6]!)}` : new Date(`${ym}-01T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <ViewTabs label="Período" options={PERIODS} enabled={['dia', 'semana', 'mes'] as const as unknown as ('dia' | 'semana' | 'mes')[]} value={mode} onChange={setMode} />
        <button type="button" className="icon-btn" aria-label="Anterior" onClick={() => move(-1)}>
          <ChevronLeft aria-hidden className="h-4 w-4" />
        </button>
        <span className="text-sm font-semibold">{label}</span>
        <button type="button" className="icon-btn" aria-label="Próximo" onClick={() => move(1)}>
          <ChevronRight aria-hidden className="h-4 w-4" />
        </button>
        {anchor !== today && (
          <button type="button" className="chip" onClick={() => setAnchor(today)}>
            Hoje
          </button>
        )}
        <span className="ml-auto flex flex-wrap gap-2">
          {mode === 'semana' && (
            <Button size="sm" variant="secondary" onClick={() => setCopy({ from: ws, week: true })}>
              <Copy aria-hidden className="h-4 w-4" /> Copiar semana
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => setGen(true)}>
            <ShoppingBasket aria-hidden className="h-4 w-4" /> Ingredientes do período
          </Button>
        </span>
      </div>
      {mode === 'dia' ? (
        <>
          <DaySlots food={food} day={anchor} onOpen={onOpen} onCell={(slot) => setCell({ day: anchor, slot })} />
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setCopy({ from: anchor })}>
              <Copy aria-hidden className="h-4 w-4" /> Copiar este dia
            </Button>
            <Button size="sm" variant="ghost" onClick={() => ops.clearDay(anchor)}>
              <Trash2 aria-hidden className="h-4 w-4" /> Limpar o dia
            </Button>
          </div>
        </>
      ) : mode === 'semana' ? (
        <WeekMenu food={food} days={days} onCell={(day, slot) => setCell({ day, slot })} onDay={(d) => (setAnchor(d), setMode('dia'))} onCopy={(d) => setCopy({ from: d })} />
      ) : (
        <MonthGrid food={food} ym={ym} onDay={(d) => (setAnchor(d), setMode('dia'))} />
      )}
      {cell && (
        <Dialog side open onOpenChange={(o) => !o && setCell(null)} title={`${MEAL_SLOT_LABELS[cell.slot]} · ${wd(cell.day)} ${dm(cell.day)}`}>
          <SlotCard food={food} day={cell.day} slot={cell.slot} meal={food.meals.find((m) => m.day === cell.day && m.slot === cell.slot)} onOpen={(id) => (setCell(null), onOpen(id))} />
        </Dialog>
      )}
      {copy && <CopyDialog food={food} from={copy.from} week={!!copy.week} onClose={() => setCopy(null)} />}
      <GenerateDialog food={food} open={gen} onClose={() => setGen(false)} initial={{ mode: 'dias', ...range }} />
    </>
  )
}

const PERIODS: ViewOption[] = [{ id: 'dia' as never, label: 'Dia' }, { id: 'semana' as never, label: 'Semana' }, { id: 'mes' as never, label: 'Mês' }]

/** A semana em pratinhos (prévia aprovada em 23/12): no computador, os sete dias; no celular, um dia por vez. */
function WeekMenu({ food, days, onCell, onDay, onCopy }: { food: Food; days: string[]; onCell: (day: string, slot: MealSlot) => void; onDay: (d: string) => void; onCopy: (d: string) => void }) {
  const today = todayISO()
  const [picked, setPicked] = useState<string | null>(null)
  const cur = picked && days.includes(picked) ? picked : days.includes(today) ? today : days[0]!
  return (
    <div className="wm" role="group" aria-label="Cardápio da semana">
      <span className="wm-corner" />
      {days.map((d) => (
        <button key={d} type="button" className={cn('wm-day', d === today && 'is-today', d === cur && 'is-cur')} aria-label={`${wd(d)} ${dm(d)}`} onClick={() => (window.matchMedia('(max-width: 760px)').matches ? setPicked(d) : onDay(d))}>
          {wd(d)} <span>{Number(d.slice(8, 10))}</span>
        </button>
      ))}
      {PLAN_SLOTS.map((s) => (
        <Fragment key={s}>
          <small className="wm-slot">{MEAL_SLOT_LABELS[s]}</small>
          {days.map((d) => {
            const m = food.meals.find((x) => x.day === d && x.slot === s)
            const its = (m?.items ?? []).map((i) => food.byId.get(i.id)).filter((x): x is FoodItem => !!x)
            return (
              <button key={d} type="button" className={cn('wm-cell', d === today && 'is-today', d === cur && 'is-cur', !its.length && 'is-empty', m?.done && 'is-done')} aria-label={`Editar ${MEAL_SLOT_LABELS[s]} de ${dm(d)}`} onClick={() => onCell(d, s)}>
                {its.length ? <Dish food={food} it={its.find((i) => i.photo) ?? its[0]} /> : <Plus aria-hidden />}
                <span className="wm-t">
                  <small>{MEAL_SLOT_LABELS[s]}</small>
                  {its.length ? `${its[0]!.name}${its.length > 1 ? ` +${its.length - 1}` : ''}` : <em>escolher</em>}
                </span>
                {m?.done && <i className="wm-ok" aria-label="feita"><Check aria-hidden /></i>}
              </button>
            )
          })}
        </Fragment>
      ))}
      <span className="wm-corner" />
      {days.map((d) => (
        <button key={d} type="button" className={cn('wm-copy', d === cur && 'is-cur')} onClick={() => onCopy(d)} aria-label={`Copiar ${dm(d)}`}>
          <Copy aria-hidden /> copiar
        </button>
      ))}
    </div>
  )
}

/** O mês no desenho do calendário geral: o número do dia e as refeições em linhas coloridas. */
function MonthGrid({ food, ym, onDay }: { food: Food; ym: string; onDay: (d: string) => void }) {
  const start = weekStart(`${ym}-01`)
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i)).filter((d, i) => i < 35 || d.slice(0, 7) === ym)
  return (
    <section className="card min-w-0">
      <div className="month-grid fd-cal" role="grid" aria-label="Refeições do mês">
        {WD.map((w) => (
          <span key={w} className="month-head" role="columnheader">
            {w}
          </span>
        ))}
        {cells.map((d) => {
          const its = PLAN_SLOTS.concat('extra').flatMap((s) => food.meals.filter((m) => m.day === d && m.slot === s).flatMap((m) => m.items.map((mi) => ({ it: food.byId.get(mi.id), done: m.done })))).filter((x) => x.it)
          return (
            <div key={d} role="gridcell" className={cn('month-cell', d.slice(0, 7) !== ym && 'is-out', d === todayISO() && 'is-today')}>
              <button type="button" className="month-day" onClick={() => onDay(d)} aria-label={`Abrir ${dm(d)}`}>
                <span className="month-num">{Number(d.slice(8, 10))}</span>
              </button>
              <span className="month-items">
                {its.slice(0, 4).map(({ it, done }, i) => (
                  <span key={i} className={cn('month-item is-event', done && 'is-done')} style={{ '--p': catInfo(food, it!).color } as CSSProperties}>
                    {it!.name}
                  </span>
                ))}
                {its.length > 4 && <span className="month-more">+{its.length - 4} mais</span>}
              </span>
              <span className="month-dots" aria-hidden>
                {its.slice(0, 5).map(({ it }, i) => (
                  <i key={i} style={{ '--p': catInfo(food, it!).color } as CSSProperties} />
                ))}
              </span>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function CopyDialog({ food, from, week, onClose }: { food: Food; from: string; week: boolean; onClose: () => void }) {
  const ops = useMealOps(food)
  const [to, setTo] = useState(addDays(from, week ? 7 : 1))
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={week ? 'Copiar a semana' : `Copiar ${dm(from)}`} description="Soma ao que já está planejado lá, sem repetir.">
      <TextField label={week ? 'Para a semana que começa em' : 'Para o dia'} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          onClick={() => {
            if (week) {
              const ws = weekStart(to)
              for (let i = 0; i < 7; i++) ops.copyDay(addDays(from, i), addDays(ws, i))
            } else ops.copyDay(from, to)
            onClose()
          }}
        >
          Copiar
        </Button>
      </div>
    </Dialog>
  )
}

/* ─────────────────────────────── Biblioteca ─────────────────────────────── */

const LIB_VIEWS: ViewOption[] = [{ id: 'cards', label: 'Cartões' }, { id: 'table', label: 'Tabela' }]
function Library({ food, onOpen }: { food: Food; onOpen: (id: string) => void }) {
  const [cat, setCat] = useState<string>('todas')
  const views = usePageViews('comida-biblioteca', 'food', LIB_VIEWS, ['cards', 'table'])
  const [picked, setPicked] = useState<ViewOption['id'] | null>(null)
  const view = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'cards')
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState<Partial<FoodItem> | null>(null)
  const [cats, setCats] = useState(false)
  const [build, setBuild] = useState(false)
  const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const inCat = (it: FoodItem) => (cat === 'todas' ? true : cat === 'montagens' ? it.kind === 'montagem' : it.category === cat)
  // as receitas completas têm a página delas (23/12)
  // só o que é de comer e beber: produto da casa fica no Estoque da casa (27/12)
  const lib = food.items.filter((it) => !isRecipe(it) && (it.kind !== 'produto' || food.stockCatOf(it)?.group === 'alimentacao') && food.stockCatOf(it)?.group !== 'bruxaria')
  const libCats = food.foodCats.filter((c) => c.id !== 'receitas')
  const shown = lib.filter((it) => inCat(it) && (!q || fold(`${it.name} ${it.description ?? ''}`).includes(fold(q))))
  const cur = food.foodCats.find((c) => c.id === cat)
  const seed = () => {
    let n = 0
    const have = new Set(food.items.map((i) => `${i.category}|${fold(i.name)}`))
    for (const g of STARTER_ITEMS)
      for (const name of g.names) {
        if (have.has(`${g.cat}|${fold(name)}`)) continue
        food.insertItem.mutate({ kind: 'preparo', name, category: g.cat, ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false, position: Date.now() + n++ } as never)
      }
  }
  const columns: NCol<FoodItem>[] = [
    { key: 'name', label: 'Nome', fixed: true, cell: (it) => <button type="button" className="fd-link font-semibold" onClick={() => onOpen(it.id)}>{it.name}</button>, sort: (it) => it.name.toLowerCase() },
    textCol('cat', 'Categoria', (it) => catInfo(food, it).label, { chipColor: (it) => catInfo(food, it).color }),
    textCol('ing', 'Ingredientes', (it) => (it.kind === 'preparo' ? it.ingredients.length : it.kind === 'montagem' ? it.parts.length : null)),
    textCol('min', 'Tempo', (it) => (it.minutes != null ? `${it.minutes} min` : null)),
    textCol('serv', 'Porções', (it) => (it.kind === 'preparo' || it.kind === 'montagem' ? it.servings : null)),
    textCol('stock', 'Estoque', (it) => (it.stock != null ? fmtQty(it.stock, it.unit) : null)),
  ]
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <ViewTabs label="Visualização" options={LIB_VIEWS} enabled={views.enabled} value={view} onChange={setPicked} />
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <SearchBox className="tb-search" label="Buscar na Biblioteca" value={q} onChange={setQ} />
          <ViewsMenu pageLabel="Biblioteca da Alimentação" options={LIB_VIEWS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
          <Button variant="secondary" onClick={() => setBuild(true)}>
            <ChefHat aria-hidden className="h-4 w-4" /> Montar prato
          </Button>
          <Button onClick={() => setAdding(cur ? { kind: cur.kind, category: cur.kind === 'preparo' ? cur.id : null } : { kind: 'preparo' })}>
            <Plus aria-hidden className="h-4 w-4" /> Novo{cur ? ` em ${cur.label}` : ''}
          </Button>
        </span>
      </div>
      <div className="chips-plus">
        <CountChips
          label="Categorias"
          value={cat}
          onChange={setCat}
          options={[{ value: 'todas', label: 'Todas', n: lib.length }, ...libCats.map((c) => ({ value: c.id, label: c.label, n: lib.filter((i) => i.category === c.id).length })), { value: 'montagens', label: 'Montagens', n: lib.filter((i) => i.kind === 'montagem').length }]}
        />
        <CatsButton onClick={() => setCats(true)} />
      </div>
      {!food.items.length && !food.loading && (
        <div className="fd-alert">
          <Sparkles aria-hidden className="h-4 w-4" />
          <span>A Biblioteca está vazia. Quer começar com os nomes que você listou (proteínas, acompanhamentos, legumes, molhos, massas, extras, cafés e vitaminas)? Entram só os nomes, para você completar.</span>
          <Button size="sm" className="ml-auto" onClick={seed}>
            Adicionar os nomes
          </Button>
        </div>
      )}
      {view === 'cards' ? (
        shown.length ? (
          <GroupList id="alimentacao-biblioteca" items={shown} name={(it) => it.name} rowKey={(it) => it.id} count={['item', 'itens']} facts={[{ label: 'Categoria', of: (it) => catInfo(food, it).label }, { label: 'Marca', of: (it) => it.brand }, { label: 'Onde fica', of: (it) => it.location }]}>
          {(rows) => (
          <div className="ph-grid">
            {rows.map((it) => {
              const c = catInfo(food, it)
              return (
                <button key={it.id} type="button" className="ph-card" onClick={() => onOpen(it.id)}>
                  <RecipeCover food={food} it={it} className="ph-pic" />
                  <b>{it.name}</b>
                  <span className="flex flex-wrap gap-1">
                    <Cap text={c.label} color={c.color} />
                    {it.minutes != null && <Cap text={`${it.minutes} min`} color="#8a8399" />}
                    {(it.kind === 'preparo' || it.kind === 'montagem') && <Cap text={`${it.servings} porç.`} color="#8a8399" />}
                  </span>
                </button>
              )
            })}
          </div>
          )}
          </GroupList>
        ) : (
          <p className="text-sm text-muted">Nada aqui ainda.</p>
        )
      ) : (
        <NotionTable label="Biblioteca da Alimentação" rows={shown} columns={columns} rowKey={(it) => it.id} searchText={(it) => it.name} countLabel={(n) => `${n} na Biblioteca`} onNew={(name) => food.insertItem.mutate({ kind: cur?.kind ?? 'preparo', name, category: cur?.id ?? null, ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false, position: Date.now() } as never)} newLabel="Novo" />
      )}
      <FoodItemDialog food={food} open={!!adding} onClose={() => setAdding(null)} preset={adding ?? {}} />
      {cats && <FoodCatsDialog food={food} onClose={() => setCats(false)} />}
      {build && <Builder food={food} onClose={() => setBuild(false)} onOpen={onOpen} />}
    </>
  )
}

const CAT_COLORS = ['#6b4c9a', '#3f6b9e', '#2f7a55', '#2b6f7a', '#a8446c', '#8a5140', '#5a6fa0', '#7d7790']

/** Editar categorias (23/12): cada uma numa linha; tocar no lápis abre nome, cor e onde ela entra. */
function FoodCatsDialog({ food, onClose }: { food: Food; onClose: () => void }) {
  const [list, setList] = useState<FoodCat[]>(food.foodCats)
  const [open, setOpen] = useState<string | null>(null)
  const upd = (id: string, p: Partial<FoodCat>) => setList((l) => l.map((c) => (c.id === id ? { ...c, ...p } : c)))
  const mv = (id: string, d: number) =>
    setList((l) => {
      const n = [...l]
      const i = n.findIndex((c) => c.id === id)
      const [x] = n.splice(i, 1)
      n.splice(Math.max(0, Math.min(n.length, i + d)), 0, x!)
      return n
    })
  const add = () => {
    const id = `c${Date.now().toString(36)}`
    setList((l) => [...l, { id, label: 'Nova categoria', color: '#6b4c9a', kind: 'preparo' }])
    setOpen(id)
  }
  return (
    <Dialog side open onOpenChange={(o) => !o && onClose()} title="Editar categorias">
      <div className="flex flex-col gap-3">
        <ul className="fcat-list">
          {list
            .filter((c) => c.id !== 'receitas')
            .map((c) => {
              const n = food.items.filter((i) => i.category === c.id).length
              return (
                <li key={c.id} className={cn(open === c.id && 'is-open')}>
                  <div className="fcat-row">
                    <i style={{ background: c.color }} aria-hidden />
                    <b>{c.label || 'Sem nome'}</b>
                    <small>
                      {n} {n === 1 ? 'item' : 'itens'}
                    </small>
                    <button type="button" className="icon-btn" aria-expanded={open === c.id} aria-label={`Editar ${c.label}`} onClick={() => setOpen(open === c.id ? null : c.id)}>
                      <Pencil aria-hidden className="h-4 w-4" />
                    </button>
                    <button type="button" className="icon-btn" aria-label={`Excluir ${c.label}`} onClick={() => setList((l) => l.filter((x) => x.id !== c.id))}>
                      <Trash2 aria-hidden className="h-4 w-4" />
                    </button>
                  </div>
                  {open === c.id && (
                    <div className="fcat-edit">
                      <TextField label="Nome da categoria" value={c.label} onChange={(e) => upd(c.id, { label: e.target.value.slice(0, 60) })} />
                      <div className="fcat-cols" role="group" aria-label={`Cor de ${c.label}`}>
                        {[...new Set([...CAT_COLORS, c.color])].map((x) => (
                          <button key={x} type="button" aria-pressed={c.color === x} aria-label={`Cor ${x}`} style={{ background: x }} onClick={() => upd(c.id, { color: x })} />
                        ))}
                      </div>
                      <SelectField label="No Montar prato, entra como" value={c.role ?? ''} onChange={(e) => upd(c.id, { role: e.target.value || undefined })} options={[{ value: '', label: 'Não entra' }, { value: 'proteina', label: 'Proteína' }, { value: 'acompanhamento', label: 'Acompanhamento' }, { value: 'legume', label: 'Legume ou vegetal' }, { value: 'molho', label: 'Molho' }, { value: 'massa', label: 'Massa' }, { value: 'extra', label: 'Extra' }]} />
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={!!c.drink} onChange={(e) => upd(c.id, { drink: e.target.checked })} /> É de beber
                      </label>
                      <div className="flex gap-2">
                        <Button size="sm" variant="secondary" onClick={() => mv(c.id, -1)}>
                          <ArrowUp aria-hidden /> Subir
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => mv(c.id, 1)}>
                          <ArrowDown aria-hidden /> Descer
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={add}>
            <Plus aria-hidden /> Categoria
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setList(DEFAULT_FOOD_CATS)}>
            Voltar às de antes
          </Button>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => (food.saveFoodCats(list.filter((c) => c.label.trim())), onClose())}>Salvar</Button>
        </div>
      </div>
    </Dialog>
  )
}

/* ─────────────────────────────── Montar prato ─────────────────────────────── */

const BUILDS = {
  tradicional: [
    { role: 'proteina', label: 'Proteína', min: 1, hint: 'escolha pelo menos uma' },
    { role: 'acompanhamento', label: 'Acompanhamento', min: 1, hint: 'pelo menos um' },
    { role: 'legume', label: 'Legumes e vegetais', min: 1, hint: 'pelo menos um' },
    { role: 'extra', label: 'Extras', min: 0, hint: 'se quiser' },
  ],
  massa: [
    { role: 'massa', label: 'Massa', min: 1, hint: 'pelo menos uma' },
    { role: 'molho', label: 'Molhos', min: 1, hint: 'um ou mais' },
    { role: 'proteina', label: 'Proteína', min: 1, hint: 'pelo menos uma' },
    { role: 'legume', label: 'Legumes', min: 0, hint: 'se quiser' },
    { role: 'extra', label: 'Extras', min: 0, hint: 'se quiser' },
  ],
} as const

/** “tem / acabou / falta” no cartão de escolher: olha o estoque do próprio item ou dos ingredientes dele. */
function StockTag({ food, it }: { food: Food; it: FoodItem }) {
  const rows = it.kind === 'ingrediente' || it.kind === 'produto' ? [{ itemId: it.id, need: 0 }] : consolidate(needsOf(it, it.servings || 1, food.byId, { t: 'receita', id: it.id, label: it.name }))
  const tracked = rows.map((r) => ({ r, ing: food.byId.get(r.itemId) })).filter((x) => x.ing?.stock != null)
  if (!tracked.length) return null
  const out = tracked.filter((x) => (x.ing!.stock ?? 0) <= 0 || (x.r.need > 0 && x.ing!.stock! < x.r.need))
  const st = !out.length ? 'tem' : out.length === tracked.length && tracked.length === 1 ? 'acabou' : 'falta'
  return <span className={`fd-st is-${st}`}>{st === 'falta' ? `falta ${out.length}` : st}</span>
}

function Builder({ food, onClose, onOpen }: { food: Food; onClose: () => void; onOpen: (id: string) => void }) {
  const [type, setType] = useState<keyof typeof BUILDS>('tradicional')
  const [sel, setSel] = useState<Record<string, string[]>>({})
  const [servings, setServings] = useState(2)
  const [name, setName] = useState('')
  const [day, setDay] = useState(todayISO())
  const [slot, setSlot] = useState<MealSlot>('almoco')
  const steps = BUILDS[type]
  const roleOf = (it: FoodItem) => food.catOf(it.category)?.role
  const chosen = steps.flatMap((s) => (sel[s.role] ?? []).map((id) => ({ id, role: s.role })))
  const ok = steps.every((s) => (sel[s.role]?.length ?? 0) >= s.min)
  const auto = chosen.map((c) => food.byId.get(c.id)?.name).filter(Boolean).slice(0, 4).join(', ')
  const montagem = useMemo(() => ({ kind: 'montagem' as const, parts: chosen, servings, ingredients: [], steps: [], links: [], uses: [], favorite: false, position: Date.now() }), [chosen, servings])
  const missing = consolidate(needsOfMeals([{ id: 'x', createdAt: '', updatedAt: '', day: todayISO(), slot: 'almoco', items: chosen.map((c) => ({ id: c.id, servings })), done: false, stockDone: false, position: 0 }], food.byId)).filter((n) => {
    const it = food.byId.get(n.itemId)
    return it?.stock != null && it.stock < n.need
  })
  const [asRecipe, setAsRecipe] = useState(false)
  const save = () => food.insertItem.mutate(asRecipe ? ({ ...montagem, ...dishAsRecipe(montagem, food.byId), name: (name.trim() || auto || 'Meu prato').slice(0, 200) } as never) : { ...montagem, name: (name.trim() || auto || 'Montagem').slice(0, 200), category: null } as never)
  return (
    <Dialog side open onOpenChange={(o) => !o && onClose()} title="Montar prato" wide>
      <div className="fd-pills mb-3" role="group" aria-label="Tipo de prato">
        <button type="button" aria-pressed={type === 'tradicional'} onClick={() => (setType('tradicional'), setSel({}))}>
          Tradicional
        </button>
        <button type="button" aria-pressed={type === 'massa'} onClick={() => (setType('massa'), setSel({}))}>
          Massa
        </button>
      </div>
      <div className="fd-build">
        <div className="min-w-0">
          {steps.map((s, i) => {
            const pool = food.items.filter((it) => it.kind === 'preparo' && roleOf(it) === s.role)
            return (
              <section key={s.role} aria-label={s.label}>
                <p className="fd-step-t">
                  <span className="fd-n">{i + 1}</span> {s.label} <i>{s.hint}</i>
                </p>
                {pool.length ? (
                  <div className="fd-pick">
                    {pool.map((it) => {
                      const on = sel[s.role]?.includes(it.id)
                      return (
                        <button key={it.id} type="button" className={cn('fd-pc', on && 'is-on')} aria-pressed={!!on} onClick={() => setSel((x) => ({ ...x, [s.role]: on ? (x[s.role] ?? []).filter((y) => y !== it.id) : [...(x[s.role] ?? []), it.id] }))}>
                          <Thumb it={it} />
                          <b>{it.name}</b>
                          <StockTag food={food} it={it} />
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <p className="m-0 text-sm text-muted">Nada em {s.label} na Biblioteca ainda.</p>
                )}
              </section>
            )
          })}
        </div>
        <aside className="fd-plate" aria-label="Seu prato">
          <p className="text-center text-sm text-muted">Seu prato</p>
          <div className="fd-dish">
            {chosen.slice(0, 5).map((c, i) => {
              const it = food.byId.get(c.id)
              return it ? <Thumb key={c.id} it={it} className={`fd-dish-${i}`} /> : null
            })}
          </div>
          <div className="flex flex-wrap justify-center gap-1">
            {chosen.map((c) => {
              const it = food.byId.get(c.id)
              return it ? <Cap key={c.id + c.role} text={it.name} color={catInfo(food, it).color} onClick={() => onOpen(it.id)} /> : null
            })}
          </div>
          <div className="my-2 flex items-center justify-center gap-2">
            <b className="text-sm">Porções</b>
            <div className="fd-seg" role="group" aria-label="Porções do prato">
              {[1, 2, 3, 4].map((n) => (
                <button key={n} type="button" aria-pressed={servings === n} onClick={() => setServings(n)}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          {missing.length > 0 && <p className="m-0 text-center text-xs text-muted">Falta no estoque: {missing.map((m) => food.byId.get(m.itemId)?.name).join(', ')}</p>}
          <label className="pill-f">
            Nome da montagem
            <input value={name} maxLength={200} onChange={(e) => setName(e.target.value)} placeholder={auto || 'ex.: Frango com arroz'} />
          </label>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={asRecipe} onChange={(e) => setAsRecipe(e.target.checked)} /> Guardar como receita
          </label>
          <Button className="mt-2 w-full" disabled={!ok} onClick={() => (save(), onClose())}>
            {asRecipe ? 'Salvar receita' : 'Salvar montagem'}
          </Button>
          <div className="fd-when">
            <DayPicker label="Dia" value={day} onChange={setDay} text={`${wd(day)}, ${dm(day)}`} />
            <CountChips label="Horário" value={slot} onChange={setSlot} options={PLAN_SLOTS.map((s) => ({ value: s, label: MEAL_SLOT_LABELS[s] }))} />
          </div>
          <Button
            variant="secondary"
            className="mt-2 w-full"
            disabled={!ok}
            onClick={() => {
              const id = save()
              const m = food.meals.find((x) => x.day === day && x.slot === slot)
              const items = [...(m?.items ?? []), { id, servings, role: null }]
              if (m) food.updateMeal.mutate({ id: m.id, patch: { items } })
              else food.insertMeal.mutate({ day, slot, items, done: false, stockDone: false, position: Date.now() })
              onClose()
            }}
          >
            Salvar e pôr no planejamento
          </Button>
          {!ok && <p className="m-0 mt-1 text-center text-xs text-muted">Escolha os obrigatórios para salvar.</p>}
        </aside>
      </div>
    </Dialog>
  )
}

/* ─────────────────────────────── Estoque ─────────────────────────────── */

const STOCK_VIEWS: ViewOption[] = [{ id: 'cards', label: 'Prateleiras' }, { id: 'table', label: 'Tabela' }, { id: 'list', label: 'Lista' }]
/** As categorias do estoque e do mercado: nome, desenho e se é comida ou coisa da casa. Vale também na hora de comprar. */
function MarketCatsDialog({ food, witch, onClose }: { food: Food; /** só as do Estoque de Espiritualidade */ witch?: boolean; onClose: () => void }) {
  const [list, setList] = useState(food.marketCats)
  const upd = (id: string, p: Partial<(typeof list)[number]>) => setList((l) => l.map((c) => (c.id === id ? { ...c, ...p } : c)))
  return (
    <Dialog side open onOpenChange={(o) => !o && onClose()} title="Editar categorias">
      <div className="flex flex-col gap-4">
        {(witch ? ([['bruxaria', 'Espiritualidade']] as const) : ([['casa', 'Geral da casa'], ['alimentacao', 'Alimentos']] as const)).map(([group, title]) => (
          <section key={group} className="mkc" aria-label={title}>
            <h3>{title}</h3>
            {list.filter((c) => c.group === group).map((c) => (
              <div key={c.id}>
                <input className="is-emoji" aria-label={`Desenho de ${c.label}`} value={c.emoji} maxLength={8} onChange={(e) => upd(c.id, { emoji: e.target.value })} />
                <input aria-label={`Nome da categoria ${c.label}`} value={c.label} maxLength={60} onChange={(e) => upd(c.id, { label: e.target.value })} />
                {!witch && (
                  <button type="button" className="chip" onClick={() => upd(c.id, { group: group === 'casa' ? 'alimentacao' : 'casa' })}>
                    {group === 'casa' ? 'pôr em Alimentos' : 'pôr em Geral'}
                  </button>
                )}
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${c.label}`} title="Tirar (os produtos ficam sem categoria)" onClick={() => setList((l) => l.filter((x) => x.id !== c.id))}>
                  ×
                </button>
              </div>
            ))}
            <button type="button" className="chip self-start" onClick={() => setList((l) => [...l, { id: newId().slice(0, 8), label: '', emoji: '📦', group }])}>
              + Categoria
            </button>
          </section>
        ))}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => (food.saveMarketCats(list.filter((c) => c.label.trim()).map((c) => ({ ...c, label: c.label.trim() }))), onClose())}>Salvar</Button>
        </div>
      </div>
    </Dialog>
  )
}

/** O desenho (ou a foto) do produto, pequeno, ao lado do nome na tabela. */
const StockThumb = ({ it, witch }: { it: FoodItem; witch: boolean }) => <span className="stk-thumb"><Photo src={it.photo} alt="" fallback={(witch ? witchLook(it) : stockLook(it)).pic} /></span>

export function StockView({ food, scope, onOpen }: { food: Food; scope: 'bruxaria' | 'tudo'; onOpen: (id: string) => void }) {
  const witch = scope === 'bruxaria'
  const [adding, setAdding] = useState(false)
  const [ideas, setIdeas] = useState(false)
  const [cats, setCats] = useState(false)
  const views = usePageViews(witch ? 'bruxaria-estoque' : 'comida-estoque', 'food', STOCK_VIEWS, ['cards', 'table', 'list'])
  const [picked, setPicked] = useState<ViewOption['id'] | null>(null)
  const view = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'cards')
  const [q, setQ] = useState('')
  const [where, setWhere] = useState('')
  const rows = food.items.filter((it) => {
    if (it.kind !== 'ingrediente' && it.kind !== 'produto') return false
    const g = food.stockCatOf(it)?.group ?? (it.kind === 'produto' ? 'casa' : 'alimentacao')
    return (g === 'bruxaria') === witch && fold(`${it.name} ${it.brand ?? ''}`).includes(fold(q))
  })
  const low = rows.filter((i) => ['acabando', 'acabou'].includes(stockState(i)))
  const restock = rows.filter((i) => restockQty(i) > 0)
  const est = restock.reduce((t, i) => t + (avgUnitPrice(food.moves, i.id) ?? (i.priceEst ?? 0)) * restockQty(i), 0)
  // as prateleiras: o lugar que ela pôs ou, sem lugar, o que combina com o tipo do produto
  const placeOf = (it: FoodItem) => witch ? (food.stockCatOf(it)?.label ?? 'Outros') : it.location?.trim() || (['laticinios', 'frios', 'proteinas', 'verduras'].includes(it.marketCat ?? '') ? 'Geladeira' : it.marketCat === 'frutas' ? 'Fruteira' : food.stockCatOf(it)?.group === 'casa' || it.kind === 'produto' ? (food.stockCatOf(it)?.label ?? 'Casa') : 'Despensa')
  const byPlace = new Map<string, FoodItem[]>()
  for (const it of rows) {
    const l = placeOf(it)
    const k = [...byPlace.keys()].find((x) => x.toLowerCase() === l.toLowerCase()) ?? l
    byPlace.set(k, [...(byPlace.get(k) ?? []), it])
  }
  const shelves = [...byPlace.entries()].sort((a, b) => b[1].length - a[1].length)
  const shown = shelves.map(([l, x]) => [l, where === '!' ? x.filter((i) => low.includes(i)) : x] as const).filter(([l, x]) => x.length && (!where || where === '!' || l === where))
  const lookOf = (it: FoodItem) => {
    const st = stockState(it)
    return { name: it.name, photo: it.photo, ...(witch ? witchLook(it) : stockLook(it)), sub: it.stock == null ? 'sem controle' : st === 'acabou' ? 'acabou' : fmtQty(it.stock, it.unit), low: st === 'acabando' || st === 'acabou', onOpen: () => onOpen(it.id) }
  }
  const columns: NCol<FoodItem>[] = [
    { key: 'name', label: 'Produto', fixed: true, cell: (it) => <button type="button" className="fd-link font-semibold" onClick={() => onOpen(it.id)}>{it.name}</button>, sort: (it) => it.name.toLowerCase() },
    textCol('cat', 'Categoria', (it) => food.stockCatOf(it)?.label ?? null, { group: (it) => { const c = food.stockCatOf(it); return { key: c?.id ?? '—', label: c ? `${c.emoji} ${c.label}` : 'Sem categoria', order: c ? food.marketCats.indexOf(c) : 999 } } }),
    textCol('brand', 'Marca', (it) => it.brand ?? null),
    textCol('loc', 'Local', (it) => it.location ?? null),
    {
      key: 'tem',
      label: 'Tem',
      sort: (it) => it.stock ?? -1,
      cell: (it) => {
        const ideal = it.stockIdeal ?? it.stockMin ?? null
        const pct = ideal ? Math.min(100, Math.max(0, ((it.stock ?? 0) / ideal) * 100)) : null
        return (
          <span className="fd-tem">
            <span className="tabular-nums">{fmtQty(it.stock, it.unit)}</span>
            {pct != null && (
              <span className="fd-qbar" aria-hidden>
                <b style={{ width: `${pct}%`, background: STOCK_STATE_COLORS[stockState(it)] }} />
              </span>
            )}
            <StockStepper food={food} it={it} />
          </span>
        )
      },
    },
    textCol('st', 'Situação', (it) => STOCK_STATE_LABELS[stockState(it)], { chipColor: (it) => STOCK_STATE_COLORS[stockState(it)] }),
    textCol('min', 'Mín · ideal', (it) => (it.stockMin == null && it.stockIdeal == null ? null : `${fmtQty(it.stockMin)} · ${fmtQty(it.stockIdeal, it.unit)}`)),
    textCol('last', 'Última compra', (it) => { const p = purchasesOf(food.moves, it.id)[0]; return p ? [dm(p.day), p.store, p.price != null ? fmtMoney(p.price) : null].filter(Boolean).join(' · ') : null }),
    textCol('avg', 'Média', (it) => { const a = avgUnitPrice(food.moves, it.id); return a == null ? null : `${fmtMoney(a)}/${it.unit ?? 'un'}` }),
  ]
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <ViewTabs label="Jeito de ver o estoque" options={STOCK_VIEWS} enabled={views.enabled} value={view} onChange={setPicked} />
        <span className="ml-auto flex flex-wrap items-center gap-2">
        <SearchBox className="tb-search" label="Buscar no estoque" value={q} onChange={setQ} />
        <ViewsMenu pageLabel="Estoque" options={STOCK_VIEWS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
        {!witch && <StockIdeasButton onClick={() => setIdeas(true)} />}
        {restock.length > 0 && (
          <Button variant="secondary" onClick={() => food.addToMarket(restock.map((i) => ({ itemId: i.id, unit: i.unit ?? null, need: 0, buy: restockQty(i), sources: [{ t: 'estoque', id: i.id, label: 'reposição do mínimo' }] })), null)}>
            <ShoppingBasket aria-hidden className="h-4 w-4" /> Pôr o que acaba nas Compras{est > 0 ? ` (${fmtMoney(est)})` : ''}
          </Button>
        )}
        <Button onClick={() => setAdding(true)}>
          <Plus aria-hidden className="h-4 w-4" /> Produto
        </Button>
        </span>
      </div>
      {view === 'cards' && (
        <>
          <div className="chips-plus">
          <CountChips label="Onde está" value={where} onChange={setWhere} options={[{ value: '', label: 'Tudo', n: rows.length }, { value: '!', label: 'Acabando', n: low.length }, ...shelves.map(([l, x]) => ({ value: l, label: l, n: x.length })), ...(witch ? food.marketCats.filter((c) => c.group === 'bruxaria' && !byPlace.has(c.label)).map((c) => ({ value: c.label, label: c.label, n: 0 })) : [])]} />
            {witch && (
              <button type="button" className="chip" onClick={() => setCats(true)}>
                <Plus aria-hidden /> Categoria
              </button>
            )}
            <button type="button" className="chip chip-ico" aria-label="Editar categorias" title="Editar categorias" onClick={() => setCats(true)}>
              <Settings2 aria-hidden />
            </button>
          </div>
          <div className={cn('shfs', witch && 'is-witch', where && where !== '!' && 'is-one')}>
            {shown.map(([l, list]) => (
              <Shelf key={l} title={l} count={list.length} open={where === l} onOpen={() => setWhere(where === l ? '' : l)}>
                {list.map((it) => (
                  <ShelfItem key={it.id} {...lookOf(it)}>
                    <StockStepper food={food} it={it} />
                  </ShelfItem>
                ))}
              </Shelf>
            ))}
          </div>
          {witch && rows.length > 0 && !shown.length && where && where !== '!' && <p className="fd-empty">Nada em {where} ainda. Toque em + Produto para guardar aqui.</p>}
          {!rows.length && <p className="fd-empty">{witch ? 'Nada no estoque ainda. Toque em + Produto para guardar ervas, incensos, velas e cristais.' : 'Nenhum produto no estoque ainda. Toque em + Produto.'}</p>}
        </>
      )}
      {view === 'list' && (
        <GroupList id="estoque-lista" items={rows} name={(it) => it.name} rowKey={(it) => it.id} count={['produto', 'produtos']} facts={[{ label: 'Onde está', of: placeOf }, { label: 'Categoria', of: (it) => food.stockCatOf(it)?.label }, { label: 'Marca', of: (it) => it.brand }]}>
        {(list) => (
        <ul className="shf-list" aria-label="Lista do estoque">
          {list.map((it) => (
            <ShelfRow key={it.id} {...lookOf(it)} place={placeOf(it)}>
              <StockStepper food={food} it={it} />
            </ShelfRow>
          ))}
        </ul>
        )}
        </GroupList>
      )}
      {view === 'list' && !rows.length && <p className="fd-empty">Nenhum produto no estoque ainda. Toque em + Produto.</p>}
      {cats && <MarketCatsDialog food={food} witch={witch} onClose={() => setCats(false)} />}
      {ideas && <StockIdeas food={food} onClose={() => setIdeas(false)} onOpen={onOpen} />}
      {view === 'table' && <NotionTable label="Estoque" rows={rows} columns={columns} rowKey={(it) => it.id} icon={(it) => <StockThumb it={it} witch={witch} />} searchText={(it) => `${it.name} ${it.location ?? ''}`} countLabel={(n) => `${n} produtos`} defaults={{ group: 'cat' }} empty="Nenhum produto no estoque ainda. Toque em + Produto." />}
      <FoodItemDialog food={food} open={adding} onClose={() => setAdding(false)} preset={witch ? { kind: 'produto', marketCat: food.marketCats.find((c) => c.label === where)?.id ?? food.marketCats.find((c) => c.group === 'bruxaria')!.id } : { kind: 'ingrediente', ...(where && where !== '!' ? { location: where } : {}) }} />
    </>
  )
}
