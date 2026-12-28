import { useEffect, useMemo, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getAdapter } from '@/data'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { FavCategory, FavEdition, FavItem, FavQuestion, FavSnapshot } from '@/domain/entities'
import { byPosition, exclusive, FAV_PREFS, FAV_SEED, favSeed, type FavPrefs } from '@/domain/favorites'
import { ownerId, useEditionPatch, useFinishEdition } from '@/domain/favorites-hooks'
import { todayISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import { snapshotOf, useFavSources, type FavSource } from './sources'

const EMPTY: never[] = []
export const FAV_PHOTOS = 'favoritos'
export type FavView = 'galeria' | 'lista' | 'tabela'
type Prefs = FavPrefs & { view: FavView }
let seeding: Promise<void> | null = null

/** Cria as categorias e as perguntas iniciais uma vez só (ids fixos: nunca duplica nem recria o que ela apagou). */
function useSeed(ready: boolean) {
  const qc = useQueryClient()
  const pref = usePreference<{ version: number }>('favoritos-do-mes-estrutura', { version: 0 })
  const done = pref.value.version >= FAV_SEED
  const save = useRef(pref.save)
  save.current = pref.save
  useEffect(() => {
    if (!ready || pref.loading || done || seeding) return
    seeding = (async () => {
      const owner = await ownerId()
      if (!owner) return
      const { categories, questions } = favSeed(owner)
      const a = getAdapter()
      await a.insertMissing('fav_categories', categories as never)
      await a.insertMissing('fav_questions', questions as never)
      save.current({ version: FAV_SEED })
      await Promise.all(['fav_categories', 'fav_questions'].map((k) => qc.invalidateQueries({ queryKey: [k] })))
    })()
      .catch(() => undefined)
      .finally(() => {
        seeding = null
      })
  }, [ready, pref.loading, done, qc])
}

/**
 * Tudo dos Favoritos do Mês num lugar só. A futura página de organização usa este mesmo gancho
 * (com `MonthEdition`): a edição, a tarefa do Calendário e os favoritos são sempre os mesmos dados.
 */
export function useMonthFavorites() {
  const cq = useCollection('fav_categories')
  const qq = useCollection('fav_questions')
  const eq = useCollection('fav_editions')
  const iq = useCollection('fav_items')
  const prefs = usePreference<Prefs>('favoritos-do-mes', { ...FAV_PREFS, view: 'galeria' })
  const src = useFavSources()
  useSeed(!!cq.data && !!qq.data)
  const allCategories = (cq.data ?? EMPTY) as FavCategory[]
  const allQuestions = (qq.data ?? EMPTY) as FavQuestion[]
  const allEditions = (eq.data ?? EMPTY) as FavEdition[]
  const allItems = (iq.data ?? EMPTY) as FavItem[]
  const base = useMemo(() => {
    const categories = allCategories.filter((c) => !c.deletedAt).sort(byPosition)
    const items = allItems.filter((i) => !i.deletedAt).sort(byPosition)
    const editions = new Map(allEditions.filter((e) => !e.deletedAt).map((e) => [e.month, e]))
    const byMonth = new Map<string, FavItem[]>()
    for (const i of items) byMonth.set(i.month, [...(byMonth.get(i.month) ?? []), i])
    return { categories, items, editions, byMonth, questions: allQuestions.filter((q) => !q.deletedAt).sort(byPosition) }
  }, [allCategories, allQuestions, allEditions, allItems])

  const insert = useInsert('fav_items')
  const update = useUpdate('fav_items')
  const remove = useRemove('fav_items')
  const patchEdition = useEditionPatch()
  const finish = useFinishEdition()
  const catOf = (id: string | null | undefined) => base.categories.find((c) => c.id === id) ?? null
  const subOf = (i: Pick<FavItem, 'categoryId' | 'subId'>) => catOf(i.categoryId)?.subs.find((s) => s.id === i.subId) ?? null
  return {
    ...base,
    src,
    prefs,
    ready: !!iq.data && !!eq.data && !!cq.data,
    failed: iq.isError || eq.isError || cq.isError,
    catOf,
    subOf,
    catName: (id: string | null | undefined) => catOf(id)?.name ?? 'Sem categoria',
    patchEdition,
    finish,
    patch: (i: FavItem, patch: Partial<FavItem>) => update.mutate({ id: i.id, patch }),
    remove: (i: FavItem) => remove.mutate(i, 'Saiu dos favoritos. O registro original continua lá'),
    /** Principal da categoria e favorito do mês: um só de cada. */
    toggle: (i: FavItem, key: 'main' | 'top') => exclusive(base.items, i, key).forEach((x) => update.mutate(x)),
    add: (p: Partial<FavItem> & Pick<FavItem, 'month'>, source: FavSource | null) => {
      const today = todayISO()
      const snapshot: FavSnapshot = source ? snapshotOf(source, src.reviewsOf(source).find((r) => r.id === p.reviewId) ?? src.reviewsOf(source)[0]) : {}
      return insert.mutate({
        chosenOn: today, tags: [], answers: [], main: false, top: false, snapshot, ...p, ...(source ? { refType: source.type, refId: source.id } : {}),
        position: Math.max(-1, ...(base.byMonth.get(p.month) ?? []).map((i) => i.position)) + 1,
      })
    },
    /** Liga um favorito manual a um registro, sem perder o que ela escreveu. */
    link: (i: FavItem, source: FavSource) => update.mutate({ id: i.id, patch: { refType: source.type, refId: source.id, reviewId: null, snapshot: snapshotOf(source, src.reviewsOf(source)[0]) } }),
    /** Confirma que dois manuais são o mesmo. */
    same: (i: FavItem, others: FavItem[]) => {
      const refId = [i, ...others].find((x) => x.refType === 'manual')?.refId ?? i.id
      for (const x of [i, ...others]) update.mutate({ id: x.id, patch: { refType: 'manual', refId } })
    },
    move: (i: FavItem, step: -1 | 1) => {
      const list = (base.byMonth.get(i.month) ?? []).filter((x) => (x.categoryId ?? null) === (i.categoryId ?? null))
      const other = list[list.findIndex((x) => x.id === i.id) + step]
      if (!other) return
      const all = base.byMonth.get(i.month)!.map((x) => (x.id === i.id ? other : x.id === other.id ? i : x))
      all.forEach((x, position) => x.position !== position && update.mutate({ id: x.id, patch: { position } }))
    },
  }
}
export type MonthFavs = ReturnType<typeof useMonthFavorites>
