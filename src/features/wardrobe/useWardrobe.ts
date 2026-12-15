import { useMemo } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { NewRecord } from '@/data/collections'
import { enqueue } from '@/data/write-queue'
import type { WardrobeItem, WardrobeLook, WardrobeOption, WardrobeOptionKind, WardrobePlan, WardrobeWear } from '@/domain/entities'
import { allOptions, defaultStatus, looksPerItem, usageByItem, usageByLook, wearsToAdd, type Opt } from '@/domain/wardrobe'

import { WARDROBE_PATH, type WardrobePart, type WardrobeSearch } from './search'

/** Tudo do Guarda-roupa de uma vez (as coleções são pequenas), com as contas já feitas. */
export function useWardrobe() {
  const opts = useCollection('wardrobe_options')
  const items = useCollection('wardrobe_items')
  const looks = useCollection('wardrobe_looks')
  const plans = useCollection('wardrobe_plans')
  const wears = useCollection('wardrobe_wears')
  const all = [opts, items, looks, plans, wears]
  const loading = all.some((q) => q.isLoading)
  const error = all.find((q) => q.error)?.error ?? null
  const rows = useMemo(() => (opts.data ?? []).filter((r) => !r.deletedAt), [opts.data])
  const o = useMemo(() => allOptions(rows), [rows])
  const itemList = useMemo(() => (items.data ?? []).filter((i) => !i.deletedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [items.data])
  const lookList = useMemo(() => (looks.data ?? []).filter((l) => !l.deletedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [looks.data])
  const planList = useMemo(() => (plans.data ?? []).filter((p) => !p.deletedAt).sort((a, b) => a.date.localeCompare(b.date) || a.position - b.position), [plans.data])
  const wearList = useMemo(() => (wears.data ?? []).filter((w) => !w.deletedAt), [wears.data])
  const usage = useMemo(() => usageByItem(wearList), [wearList])
  const lookUsage = useMemo(() => usageByLook(planList, wearList), [planList, wearList])
  const inLooks = useMemo(() => looksPerItem(lookList), [lookList])
  const itemById = useMemo(() => new Map(itemList.map((i) => [i.id, i])), [itemList])
  const lookById = useMemo(() => new Map(lookList.map((l) => [l.id, l])), [lookList])
  return { o, rows, items: itemList, looks: lookList, plans: planList, wears: wearList, usage, lookUsage, inLooks, itemById, lookById, loading, error, refetch: () => all.forEach((q) => void q.refetch()) }
}
export type Wardrobe = ReturnType<typeof useWardrobe>

/** A parte aberta e como ir para outra. */
export function useWardrobeNav() {
  const search = useSearch({ strict: false }) as WardrobeSearch
  const navigate = useNavigate()
  const part: WardrobePart = search.parte ?? 'inicio'
  const go = (parte: WardrobePart, extra: Omit<WardrobeSearch, 'parte'> = {}) => void navigate({ to: WARDROBE_PATH as never, search: { ...(parte === 'inicio' ? {} : { parte }), ...extra } as never })
  const setSub = (patch: Partial<Omit<WardrobeSearch, 'parte'>>) => void navigate({ to: WARDROBE_PATH as never, search: ((s: WardrobeSearch) => ({ ...s, ...patch })) as never, replace: true })
  return { part, aba: search.aba, id: search.id, dia: search.dia, peca: search.peca, go, setSub }
}

/** Uma peça nova com o estado padrão e nada mais. */
export const newItem = (o: ReturnType<typeof allOptions>, patch: Partial<WardrobeItem> = {}): NewRecord<'wardrobe_items'> => ({
  name: '',
  photos: [],
  category: null,
  subcategory: null,
  kind: null,
  colors: [],
  patterns: [],
  size: null,
  brand: null,
  materials: [],
  seasons: [],
  styles: [],
  occasions: [],
  climates: [],
  tags: [],
  notes: null,
  acquiredOn: null,
  price: null,
  store: null,
  location: null,
  care: null,
  fit: null,
  comfort: null,
  custom: {},
  status: defaultStatus(o),
  incomplete: false,
  favorite: false,
  archived: false,
  position: Date.now(),
  ...patch,
})

export function useWardrobeActions() {
  const insOpt = useInsert('wardrobe_options')
  const updOpt = useUpdate('wardrobe_options')
  const remOpt = useRemove('wardrobe_options')
  const insItem = useInsert('wardrobe_items')
  const updItem = useUpdate('wardrobe_items')
  const remItem = useRemove('wardrobe_items')
  const insLook = useInsert('wardrobe_looks')
  const updLook = useUpdate('wardrobe_looks')
  const remLook = useRemove('wardrobe_looks')
  const insPlan = useInsert('wardrobe_plans')
  const updPlan = useUpdate('wardrobe_plans')
  const remPlan = useRemove('wardrobe_plans')
  const insWear = useInsert('wardrobe_wears')
  const updWear = useUpdate('wardrobe_wears')
  const remWear = useRemove('wardrobe_wears')

  /** Muda uma opção: a sugerida ganha (ou atualiza) a linha que guarda a mudança; a dela é atualizada. */
  const saveOption = (opt: Opt, patch: Partial<Pick<WardrobeOption, 'name' | 'color' | 'parent' | 'hidden' | 'data' | 'position'>>) => {
    if (opt.row) updOpt.mutate({ id: opt.row.id, patch })
    else insOpt.mutate({ kind: opt.kind, builtinKey: opt.key, name: opt.name, color: opt.color, parent: opt.parent, hidden: false, data: {}, position: opt.position, ...patch })
  }
  const addOption = (kind: WardrobeOptionKind, name: string, extra: Partial<WardrobeOption> = {}) => insOpt.mutate({ kind, builtinKey: null, name: name.trim().slice(0, 80), color: null, parent: null, hidden: false, data: {}, position: Date.now(), ...extra })
  /** Tirar uma opção: a sugerida fica escondida (dá para voltar), a dela vai para a Lixeira. */
  const dropOption = (opt: Opt) => {
    if (opt.builtin) saveOption(opt, { hidden: true })
    else if (opt.row) remOpt.mutate(opt.row, 'Opção excluída')
  }
  const reorder = (list: Opt[]) => list.forEach((x, i) => x.position !== i && saveOption(x, { position: i }))

  return {
    saveOption,
    addOption,
    dropOption,
    reorder,
    insertItem: insItem.mutate,
    updateItem: (id: string, patch: Partial<WardrobeItem>) => updItem.mutate({ id, patch }),
    removeItem: (it: WardrobeItem) => remItem.mutate(it, 'Peça excluída'),
    insertLook: insLook.mutate,
    updateLook: (id: string, patch: Partial<WardrobeLook>) => updLook.mutate({ id, patch }),
    removeLook: (l: WardrobeLook) => remLook.mutate(l, 'Look excluído'),
    insertPlan: insPlan.mutate,
    updatePlan: (id: string, patch: Partial<WardrobePlan>) => updPlan.mutate({ id, patch }),
    removePlan: (p: WardrobePlan, wears: WardrobeWear[]) => {
      // tirar do dia também tira os usos que este dia registrou
      for (const w of wears.filter((x) => x.planId === p.id)) enqueue('wardrobe_wears', 'remove', w.id, { ...w })
      remPlan.mutate(p, 'Look tirado do calendário')
    },
    /** “Usei”: o dia vira usado e cada peça do look ganha um registro naquele dia (sem repetir). */
    confirmPlan: (p: WardrobePlan, look: WardrobeLook | undefined, wears: WardrobeWear[], aliveIds: Set<string>) => {
      updPlan.mutate({ id: p.id, patch: { status: 'usado' } })
      for (const itemId of wearsToAdd(look?.itemIds ?? [], p.date, wears, aliveIds)) insWear.mutate({ itemId, date: p.date, lookId: p.lookId ?? null, planId: p.id, source: 'calendario' })
    },
    /** Desfazer o “Usei”: volta a planejado e apaga só os registros que ele criou. */
    undoPlan: (p: WardrobePlan, wears: WardrobeWear[]) => {
      updPlan.mutate({ id: p.id, patch: { status: 'planejado' } })
      for (const w of wears.filter((x) => x.planId === p.id)) enqueue('wardrobe_wears', 'remove', w.id, { ...w })
    },
    /** Registro à mão: as peças no dia (as que já têm registro naquele dia ficam como estão). */
    addWears: (itemIds: string[], date: string, lookId: string | null, wears: WardrobeWear[], aliveIds: Set<string>) => {
      const add = wearsToAdd(itemIds, date, wears, aliveIds)
      for (const itemId of add) insWear.mutate({ itemId, date, lookId, planId: null, source: 'manual' })
      return add.length
    },
    updateWear: (id: string, patch: Partial<WardrobeWear>) => updWear.mutate({ id, patch }),
    removeWear: (w: WardrobeWear) => remWear.mutate(w, 'Registro de uso excluído'),
  }
}
export type WardrobeActions = ReturnType<typeof useWardrobeActions>
