import { useMemo } from 'react'
import { useCollection, useUpdate } from '@/data/hooks'
import { isBuiltinWishCat, wishCats, type WishCat } from '@/domain/wishlist'
import { usePreference } from '../prefs/usePreference'

const EMPTY: never[] = []

/** As categorias da Wishlist (preferência `wish-categories`): criar, editar, excluir e escolher a cor. */
export function useWishCats() {
  const { value, save } = usePreference<{ list: WishCat[] }>('wish-categories', { list: [] })
  const cats = useMemo(() => wishCats(value.list), [value.list])
  const items = useCollection('wishlist_items').data ?? EMPTY
  const update = useUpdate('wishlist_items')
  const add = (c: Omit<WishCat, 'id'>) => {
    const id = Math.random().toString(36).slice(2, 10)
    save({ list: [...cats.filter((x) => !isBuiltinWishCat(x.id)), { id, ...c }, ...cats.filter((x) => isBuiltinWishCat(x.id))] })
    return id
  }
  const edit = (id: string, c: Omit<WishCat, 'id'>) => save({ list: cats.map((x) => (x.id === id ? { ...x, ...c } : x)) })
  /** Excluir: os itens dela vão para Outros. */
  const remove = (id: string) => {
    if (isBuiltinWishCat(id)) return
    for (const w of items) if (w.area === `c:${id}`) update.mutate({ id: w.id, patch: { area: null } })
    save({ list: cats.filter((x) => x.id !== id) })
  }
  /** O editor de categorias (28/12): a lista inteira de uma vez. O que era de uma categoria tirada vai para Outros. */
  const saveAll = (list: WishCat[]) => {
    const gone = cats.filter((c) => !isBuiltinWishCat(c.id) && !list.some((x) => x.id === c.id))
    for (const w of items) if (gone.some((c) => w.area === `c:${c.id}`)) update.mutate({ id: w.id, patch: { area: null } })
    save({ list })
  }
  return { cats, add, edit, remove, saveAll }
}
