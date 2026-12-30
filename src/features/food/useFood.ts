import { useMemo } from 'react'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { FoodItem, FoodMeal, ShopItem, ShopList, ShopSource, StockMove } from '@/domain/entities'
import { consolidate, lacks, needsOf, withSpices, isHomemade, isLoose, isRecipe, recipeRole, slotsFor, buyAs, itemQty, learnedPer, packInfo, portionsPer, withPortions, yieldLearned, yieldOf, applyRecipeCats, DEFAULT_FOOD_CATS, DEFAULT_MARKET_CATS, withWitchCats, homeCatOf, DEFAULT_SHOP_CATS, SHOP_CAT_EMOJI, round, RECIPE_COLOR, recipeTypeOf, type Consolidated, type RecipeCat, type FoodCat, type MarketCat } from '@/domain/food'
import { CAT_PLACES, guessCats, guessMarket, looseByName, withPantry } from '@/domain/kitchen'
import { suggestPlaces } from '@/domain/meal-build'
import { occurrenceId } from '@/domain/finance'
import { storedSession } from '@/data/supabase-client'
import { todayISO } from '@/lib/format'
import { toast } from '@/design-system/components/Toaster'
import { usePreference } from '../prefs/usePreference'

/**
 * Alimentação e Compras (22/12): um sistema só. A Biblioteca (food_items) é o cadastro de cada ingrediente,
 * receita, bebida, montagem e produto de casa; o estoque é dela; as compras (shop_items) e as listas (shop_lists)
 * servem às duas portas (Saúde › Alimentação › Mercado e Finanças › Compras › Mercado).
 */
export function useFood() {
  const itemsQ = useCollection('food_items')
  const mealsQ = useCollection('food_meals')
  const movesQ = useCollection('stock_moves')
  const listsQ = useCollection('shop_lists')
  const shopQ = useCollection('shop_items')
  const cats = usePreference<{ list: FoodCat[]; temperos?: boolean; cozinha?: boolean }>('alimentacao-categorias', { list: DEFAULT_FOOD_CATS })
  const mcats = usePreference<{ list: MarketCat[] }>('mercado-categorias', { list: DEFAULT_MARKET_CATS })
  const scats = usePreference<{ list: string[]; emoji?: Record<string, string> }>('compras-categorias', { list: DEFAULT_SHOP_CATS })
  const rcats = usePreference<{ list: RecipeCat[] }>('receitas-categorias', { list: [] })
  applyRecipeCats(rcats.value.list ?? [])
  const also = usePreference<{ map: Record<string, string[]> }>('alimentacao-tambem', { map: {} })
  /** em que parte de cada refeição uma coisa aparece no Montar prato, quando ela marcou (30/12) */
  const places = usePreference<{ map: Record<string, string[]> }>('alimentacao-onde', { map: {} })
  /** hábito ligado às refeições (opt-in, 23/12): marca o hábito do dia quando todas as refeições planejadas estão feitas */
  const mealHabit = usePreference<{ habitId: string | null }>('alimentacao-habito', { habitId: null })
  const habitLogs = useCollection('habit_logs').data
  const insertHabitLog = useInsert('habit_logs')
  const updateHabitLog = useUpdate('habit_logs')

  const insertItem = useInsert('food_items')
  const updateItem = useUpdate('food_items')
  const removeItem = useRemove('food_items')
  const newMeal = useInsert('food_meals')
  // cada horário do dia tem um registro só: se o celular e o computador planejam o mesmo almoço, é o mesmo registro (31/12)
  const insertMeal = {
    mutate: (m: Parameters<typeof newMeal.mutate>[0]) =>
      newMeal.mutate(m.slot === 'extra' ? m : ({ ...m, id: m.id ?? occurrenceId(`refeicao|${storedSession()?.user.id ?? ''}|${m.slot}`, m.day), deletedAt: null } as typeof m)),
  }
  const updateMeal = useUpdate('food_meals')
  const removeMeal = useRemove('food_meals')
  const insertMove = useInsert('stock_moves')
  const updateMove = useUpdate('stock_moves')
  const insertList = useInsert('shop_lists')
  const updateList = useUpdate('shop_lists')
  const removeList = useRemove('shop_lists')
  const insertShop = useInsert('shop_items')
  const updateShop = useUpdate('shop_items')
  const removeShop = useRemove('shop_items')
  const insertExpense = useInsert('fin_expenses')

  const items = useMemo(() => [...(itemsQ.data ?? [])].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, 'pt-BR')), [itemsQ.data])
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items])
  const meals = mealsQ.data ?? []
  const moves = movesQ.data ?? []
  const lists = useMemo(() => [...(listsQ.data ?? [])].sort((a, b) => (a.status === b.status ? b.createdAt.localeCompare(a.createdAt) : a.status === 'aberta' ? -1 : 1)), [listsQ.data])
  const shop = shopQ.data ?? []
  // o que ainda falta comprar de verdade: solto ou numa lista aberta (o de lista apagada ou já fechada não conta)
  const openLists = new Set(lists.filter((l) => l.status === 'aberta').map((l) => l.id))
  const toBuy = shop.filter((s) => s.status !== 'comprado' && s.status !== 'cancelado' && (!s.listId || openLists.has(s.listId)))
  // refeição planejada tem pelo menos uma coisa que ainda existe na Biblioteca
  const planned = meals.filter((m) => m.items.some((x) => byId.has(x.id)))
  const foodCats = !cats.value.list?.length ? withPantry(DEFAULT_FOOD_CATS) : cats.value.cozinha ? cats.value.list : withPantry(cats.value.temperos ? cats.value.list : withSpices(cats.value.list))
  const marketCats = withWitchCats(mcats.value.list?.length ? mcats.value.list : DEFAULT_MARKET_CATS)
  const ownShopCats = scats.value.list?.length ? scats.value.list : DEFAULT_SHOP_CATS
  const shopCats = [...new Set([...ownShopCats, ...marketCats.filter((c) => c.gerais).map((c) => c.label)])]
  const shopCatEmoji = (label: string) => scats.value.emoji?.[label] ?? marketCats.find((c) => c.label === label)?.emoji ?? SHOP_CAT_EMOJI[label] ?? '🛍️'
  /** a categoria da Biblioteca ou, nas receitas, o tipo (com a cor e se é de beber) */
  const catOf = (id: string | null | undefined): FoodCat | undefined => {
    const t = id?.startsWith('receitas:') ? recipeTypeOf({ category: id }) : undefined
    if (t) return { id: id!, label: t.label, color: t.color, kind: 'preparo', drink: t.drink }
    if (id === 'receitas') return { id, label: 'Receita', color: RECIPE_COLOR, kind: 'preparo' }
    return foodCats.find((c) => c.id === id)
  }
  /** a parte do almoço e do jantar: a da receita ou a da categoria na Biblioteca */
  const roleOf = (it: Pick<FoodItem, 'kind' | 'category'>) => (isRecipe(it) ? recipeRole(it) : catOf(it.category)?.role)
  /** as categorias de uma coisa: a principal e as outras que ela marcou em “Também é” (o alho é tempero e acompanhamento) */
  const catIdsOf = (it: Pick<FoodItem, 'id' | 'category'>) => [...new Set([it.category, ...(also.value.map[it.id] ?? [])])].filter((c): c is string => !!c && !!catOf(c))
  const saveAlso = (id: string, list: string[]) => also.save({ map: { ...also.value.map, [id]: list } })
  /** onde aparece sem ela marcar: o que o nome e a parte do prato dizem e, se for o caso, a categoria (uma fruta de nome diferente) */
  const suggested = (it: Parameters<typeof suggestPlaces>[0], more: string[] = []) => {
    const byName = suggestPlaces(it, [roleOf(it), ...more.map((c) => catOf(c)?.role)].map((r) => r ?? undefined), { drink: catOf(it.category)?.drink, slots: slotsFor(it as FoodItem, catOf(it.category)) })
    return byName.some((k) => /^[bc]-/.test(k)) ? byName : [...byName, ...[it.category ?? '', ...more].flatMap((c) => CAT_PLACES[c] ?? [])]
  }
  const placesOf = (it: FoodItem) => places.value.map[it.id] ?? suggested(it, also.value.map[it.id])
  const savePlaces = (id: string, keys: string[]) => places.save({ map: { ...places.value.map, [id]: keys } })
  /** pôs uma coisa numa parte do Montar prato: passa a aparecer nela */
  const addPlace = (ids: string[], key: string) => {
    const more = Object.fromEntries(ids.flatMap((id) => { const it = byId.get(id); return it ? [[id, [...new Set([...placesOf(it), key])]]] : [] }))
    if (Object.keys(more).length) places.save({ map: { ...places.value.map, ...more } })
  }
  const marketCatOf = (id: string | null | undefined) => marketCats.find((c) => c.id === id)
  /** a categoria no estoque: a que ela escolheu ou, sem nenhuma, a que o nome indica (limpeza, higiene…) */
  const stockCatOf = (it: Pick<FoodItem, 'name' | 'marketCat'>) => marketCatOf(it.marketCat) ?? marketCatOf(homeCatOf(it.name))
  /** é de comida? (aparece no Mercado da Alimentação) */
  const isFood = (s: Pick<ShopItem, 'category' | 'itemId'>) => {
    const mc = marketCatOf(s.category)
    if (mc) return mc.group === 'alimentacao'
    const it = s.itemId ? byId.get(s.itemId) : undefined
    return !!it && it.kind !== 'produto'
  }

  /** Entrada ou saída no estoque: o movimento fica no histórico e a quantidade da coisa muda junto. */
  const moveStock = (item: FoodItem, delta: number, reason: StockMove['reason'], extra: Partial<Pick<StockMove, 'price' | 'store' | 'note' | 'ref' | 'day'>> = {}, also: Partial<FoodItem> = {}) => {
    if (!delta) return
    insertMove.mutate({ itemId: item.id, day: extra.day ?? todayISO(), delta: round(delta, 3), reason, price: extra.price ?? null, store: extra.store ?? null, note: extra.note ?? null, ref: extra.ref ?? null })
    updateItem.mutate({ id: item.id, patch: { ...also, stock: round((item.stock ?? 0) + delta, 3) } })
  }

  /** Trocou a medida do produto (kg → g, pacote → saco de 5 kg): o histórico vai junto, senão a média do preço e o rendimento sairiam errados. */
  const rescaleMoves = (itemId: string, factor: number) => {
    if (factor !== 1) for (const m of moves) if (m.itemId === itemId) updateMove.mutate({ id: m.id, patch: { delta: round(m.delta * factor, 3) } })
  }

  /** O produto do estoque de um item comprado: o ligado, o de mesmo nome ou um novo (o que foi só digitado na lista também entra no estoque). */
  const stockItemOf = (s: ShopItem): FoodItem => {
    const same = (s.itemId ? byId.get(s.itemId) : undefined) ?? items.find((x) => (x.kind === 'ingrediente' || x.kind === 'produto') && x.name.trim().toLowerCase() === s.name.trim().toLowerCase())
    if (same) return same
    const mc = stockCatOf({ name: s.name, marketCat: s.category ?? null })
    const data = { kind: mc && mc.group !== 'alimentacao' ? 'produto' : 'ingrediente', name: s.name, marketCat: mc?.id ?? null, unit: s.unit ?? null, ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false, position: Date.now() }
    const id = insertItem.mutate(data as never)
    updateShop.mutate({ id: s.id, patch: { itemId: id } })
    return { ...data, id, stock: 0 } as unknown as FoodItem
  }

  /**
   * Dar baixa (depois que ela confirmou as quantidades). Dizendo quantas porções deu, o app aprende quanto cada produto rende (30/12);
   * o que ela escreveu no cadastro continua valendo.
   */
  const consume = (rows: { itemId: string; qty: number }[], ref: string, note: string, portions?: number | null) => {
    let n = 0
    const learned: string[] = []
    for (const r of rows) {
      const it = byId.get(r.itemId)
      if (it && r.qty > 0) {
        const counts = it.kind !== 'produto' && !isHomemade(it) && !isLoose(it)
        const said = counts && portions && portions > 0 ? withPortions(ref, portions) : ref
        const per = said !== ref && (!portionsPer(it) || yieldLearned(it)) ? learnedPer([...moves, { itemId: it.id, reason: 'uso', delta: -r.qty, ref: said }], it.id) : null
        moveStock(it, -r.qty, 'uso', { ref: said, note }, per ? { yieldText: yieldOf(per, it.unit, true, packInfo(it)) } : {})
        if (per) learned.push(it.name)
        n++
      }
    }
    if (n) toast({ message: `Baixa no estoque de ${n} ${n === 1 ? 'item' : 'itens'}.${learned.length ? ` Anotei quanto rende: ${learned.slice(0, 3).join(', ')}${learned.length > 3 ? ' e outros' : ''}.` : ''}` })
  }

  /**
   * Põe necessidades no Mercado (numa lista ou solta). Um ingrediente que já está pendente na mesma lista
   * não vira outra linha: a quantidade soma e as origens juntam.
   */
  const addToMarket = (rows: (Consolidated & { buy: number })[], listId: string | null) => {
    let n = 0
    // o que é feito em casa não se compra: vai para o mercado o que falta para fazer
    const made = rows.flatMap((r) => { const it = byId.get(r.itemId); return it && isHomemade(it) && r.buy > 0 ? consolidate(needsOf(it, it.servings || 1, byId, r.sources[0] ?? { t: 'receita', id: it.id, label: it.name })) : [] })
    const real = [...rows.filter((r) => { const it = byId.get(r.itemId); return !it || !isHomemade(it) }), ...made.filter((c) => lacks(byId.get(c.itemId), c.need, c.unit) || byId.get(c.itemId)?.stock == null).map((c) => ({ ...c, buy: c.need }))]
    for (const r of real) {
      if (r.buy <= 0) continue
      const it = byId.get(r.itemId)
      if (!it) continue
      const sources: ShopSource[] = r.sources.map((s) => ({ t: s.t, id: s.id, label: s.label }))
      // medida que não vira a do estoque (2 fatias de pão): compra 1 do jeito que ele é vendido
      const as = isLoose(it) || itemQty(r.buy, r.unit, it) == null ? buyAs(it, 1, it.unit ?? null) : buyAs(it, r.buy, r.unit)
      const open = shop.filter((s) => s.itemId === r.itemId && (s.listId ?? null) === listId && s.status !== 'comprado' && s.status !== 'cancelado')
      const same = open.find((s) => (s.unit ?? '') === (as.unit ?? '')) ?? open.find((s) => (s.unit ?? '') === (r.unit ?? ''))
      if (same) {
        const merged = [...same.sources]
        for (const s of sources) if (!merged.some((m) => m.t === s.t && m.id === s.id && m.label === s.label)) merged.push(s)
        updateShop.mutate({ id: same.id, patch: { qty: round((same.qty ?? 0) + ((same.unit ?? '') === (as.unit ?? '') ? as.qty : r.buy), 3), sources: merged.slice(0, 60) } })
      } else {
        insertShop.mutate({ kind: marketCatOf(it.marketCat)?.gerais ? 'geral' : 'mercado', listId, itemId: it.id, name: it.name, category: marketCatOf(it.marketCat)?.gerais ? marketCatOf(it.marketCat)!.label : (it.marketCat ?? null), image: it.photo ?? null, qty: as.qty, unit: as.unit ?? it.unit ?? null, priceEst: it.priceEst != null ? round(it.priceEst * (itemQty(as.qty, as.unit, it) ?? 1), 2) : null, origin: sources[0]?.t ?? 'estoque', sources: sources.slice(0, 60), status: 'pendente', position: Date.now() + n })
      }
      n++
    }
    if (n) toast({ message: `${n} ${n === 1 ? 'item foi' : 'itens foram'} para ${listId ? `a lista “${lists.find((l) => l.id === listId)?.name ?? 'nova'}”` : 'o Mercado'}.` })
    return n
  }

  /** Lança em Finanças › Despesas variáveis, uma vez só (o id da despesa fica guardado e impede repetir). */
  const launchExpense = (target: { kind: 'list'; list: ShopList } | { kind: 'item'; item: ShopItem }, amount: number, category: string) => {
    const already = target.kind === 'list' ? target.list.expenseId : target.item.expenseId
    if (already) {
      toast({ message: 'Essa compra já foi lançada em Finanças.' })
      return null
    }
    if (!(amount > 0)) return null
    const description = target.kind === 'list' ? target.list.name : target.item.name
    const store = target.kind === 'list' ? target.list.store : target.item.boughtStore
    const date = (target.kind === 'list' ? target.list.doneOn : target.item.boughtOn) ?? todayISO()
    const id = insertExpense.mutate({ description, amount: round(amount, 2), date, category, notes: [store, 'Compras'].filter(Boolean).join(' · ') })
    if (target.kind === 'list') updateList.mutate({ id: target.list.id, patch: { expenseId: id } })
    else updateShop.mutate({ id: target.item.id, patch: { expenseId: id } })
    toast({ message: 'Lançado em Finanças (Despesas variáveis).' })
    return id
  }

  /** Produtos novos só com o nome e as categorias (vários de uma vez, ou escritos numa receita). */
  const addProducts = (rows: { name: string; cats: string[] }[]) => {
    const more: Record<string, string[]> = {}
    const ids = rows.map((r, i) => {
      const cats = r.cats.filter((c) => catOf(c))
      const id = insertItem.mutate({ kind: 'ingrediente', name: r.name, category: cats[0] ?? null, marketCat: marketCatOf(guessMarket(r.name, cats))?.id ?? null, yieldText: looseByName(r.name) ? yieldOf(null, null, false, null, true) : null, ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false, position: Date.now() + i } as never)
      if (cats.length > 1) more[id] = cats.slice(1)
      return id
    })
    if (Object.keys(more).length) also.save({ map: { ...also.value.map, ...more } })
    return ids
  }

  /** Fez um “feito em casa”: o que rendeu entra no estoque dele, e a vez fica anotada. */
  const makeHomemade = (it: FoodItem, qty: number, uses: FoodItem['uses']) => {
    if (qty > 0) moveStock(it, qty, 'ajuste', { note: 'Fiz em casa' }, { uses })
    else updateItem.mutate({ id: it.id, patch: { uses } })
  }

  /** Põe uma coisa da Biblioteca num horário de um dia (soma ao que já tem, sem repetir). */
  const addToMeal = (day: string, slot: FoodMeal['slot'], id: string, servings?: number | null) => {
    const m = meals.find((x) => x.day === day && x.slot === slot)
    const cur = m?.items ?? []
    if (cur.some((x) => x.id === id)) return toast({ message: 'Já está nesse horário.' })
    const items = [...cur, { id, servings: servings ?? null, role: catOf(byId.get(id)?.category)?.drink ? ('beber' as const) : null }]
    if (m) updateMeal.mutate({ id: m.id, patch: { items } })
    else insertMeal.mutate({ day, slot, items, done: false, stockDone: false, position: Date.now() })
    toast({ message: 'Posto na refeição.' })
  }

  /** Várias de uma vez (sugestões do estoque): junta por dia e horário antes de gravar, para não criar dois cafés no mesmo dia. */
  const addManyToMeals = (rows: { day: string; slot: FoodMeal['slot']; id: string; servings?: number | null }[]) => {
    const g = new Map<string, typeof rows>()
    for (const r of rows) g.set(`${r.day}|${r.slot}`, [...(g.get(`${r.day}|${r.slot}`) ?? []), r])
    for (const list of g.values()) {
      const { day, slot } = list[0]!
      const m = meals.find((x) => x.day === day && x.slot === slot)
      const items = [...(m?.items ?? [])]
      for (const r of list) if (!items.some((x) => x.id === r.id)) items.push({ id: r.id, servings: r.servings ?? null, role: catOf(byId.get(r.id)?.category)?.drink ? 'beber' : null })
      if (m) updateMeal.mutate({ id: m.id, patch: { items } })
      else insertMeal.mutate({ day, slot, items, done: false, stockDone: false, position: Date.now() })
    }
    if (rows.length) toast({ message: rows.length === 1 ? 'Foi para o cardápio.' : `${rows.length} receitas foram para o cardápio.` })
  }

  /** A próxima lista de compras (a aberta mais perto); sem nenhuma, fica em “Tudo pendente”. */
  const nextList = [...lists].filter((l) => l.status === 'aberta').sort((a, b) => (a.plannedFor ?? '9').localeCompare(b.plannedFor ?? '9'))[0] ?? null

  /** Marca/desmarca uma refeição como feita (nunca mexe no estoque). Com o hábito ligado, o dia completo marca o hábito. */
  const setMealDone = (meal: FoodMeal, done: boolean) => {
    updateMeal.mutate({ id: meal.id, patch: { done } })
    const habitId = mealHabit.value.habitId
    if (!habitId) return
    const day = meals.filter((m) => m.day === meal.day && (m.items.length || m.title))
    const allDone = day.every((m) => (m.id === meal.id ? done : m.done))
    const log = (habitLogs ?? []).find((l) => l.habitId === habitId && l.date === meal.day && !l.deletedAt)
    if (allDone && done) {
      if (!log) insertHabitLog.mutate({ habitId, date: meal.day, done: true, source: 'refeicoes', sourceId: null })
      else if (!log.done) updateHabitLog.mutate({ id: log.id, patch: { done: true, source: 'refeicoes' } })
    } else if (!done && log?.done && log.source === 'refeicoes') updateHabitLog.mutate({ id: log.id, patch: { done: false, source: null } })
  }

  const listTotals = (listId: string) => {
    const rows = shop.filter((s) => s.listId === listId && s.status !== 'cancelado')
    return {
      rows,
      est: round(rows.reduce((t, s) => t + (s.priceEst ?? 0) * (s.kind === 'mercado' ? 1 : 1), 0), 2),
      paid: round(rows.reduce((t, s) => t + (s.paid ?? 0), 0), 2),
      done: rows.filter((s) => s.status === 'comprado').length,
    }
  }

  return {
    loading: itemsQ.isLoading || shopQ.isLoading,
    items, byId, meals, planned, moves, lists, shop, toBuy,
    foodCats, marketCats, shopCats, catOf, marketCatOf, isFood,
    saveFoodCats: (list: FoodCat[]) => cats.save({ list, temperos: true, cozinha: true }),
    saveMarketCats: (list: MarketCat[]) => mcats.save({ list }),
    ownShopCats, shopCatEmoji,
    /** quais categorias são do Mercado e quais das Compras gerais; o que já está para comprar muda junto */
    saveBuyCats: (market: MarketCat[], general: string[], emoji: Record<string, string>) => {
      const isGeneral = (c: MarketCat | undefined) => !!c?.gerais
      for (const s of shop) {
        if (s.status === 'comprado' || s.status === 'cancelado' || s.originId || !s.category) continue
        if (s.kind === 'mercado') {
          const c = market.find((x) => x.id === s.category)
          if (isGeneral(c)) updateShop.mutate({ id: s.id, patch: { kind: 'geral', category: c!.label } })
        } else {
          const c = market.find((x) => x.label === s.category && !x.gerais)
          if (c && !general.includes(s.category)) updateShop.mutate({ id: s.id, patch: { kind: 'mercado', category: c.id } })
        }
      }
      mcats.save({ list: market })
      scats.save({ list: general, emoji })
    },
    insertItem, updateItem, removeItem, insertMeal, updateMeal, removeMeal, insertList, updateList, removeList, insertShop, updateShop, removeShop,
    roleOf, makeHomemade, addProducts,
    /** entra na receita como tempero? Vale onde ela pôs nesta receita; sem isso, só o que é tempero e mais nada (tomate, cebola, azeite e margarina são ingredientes) */
    isSpice: (g: { id: string; spice?: boolean | null }) => {
      if (g.spice != null) return g.spice
      const it = byId.get(g.id)
      return !!it && placesOf(it).includes('tempero') && !catIdsOf(it).some((c) => catOf(c)?.role && catOf(c)!.role !== 'tempero') && !guessCats(it.name).some((c) => c !== 'temperos')
    },
    catIdsOf, saveAlso, hasPlaces: (id: string) => !!places.value.map[id], suggested, placesOf, savePlaces, addPlace, moveStock, rescaleMoves, stockItemOf, stockCatOf, consume, addToMarket, addToMeal, addManyToMeals, nextList, setMealDone, mealHabitId: mealHabit.value.habitId, saveRecipeCats: (list: RecipeCat[]) => rcats.save({ list }), saveMealHabit: (habitId: string | null) => mealHabit.save({ habitId }), launchExpense, listTotals,
  }
}
export type Food = ReturnType<typeof useFood>
export type { FoodMeal }
