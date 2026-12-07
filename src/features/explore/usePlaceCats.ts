import { useMemo } from 'react'
import { useCollection, useUpdate } from '@/data/hooks'
import { placeCatOf, placeCats, type PlaceCat } from '@/domain/places'
import { usePreference } from '../prefs/usePreference'

const EMPTY: never[] = []

/** As categorias do Explorar (preferência `place-categories`). Mudar o nome muda o tipo dos lugares dela. */
export function usePlaceCats() {
  const { value, save } = usePreference<{ list: PlaceCat[] }>('place-categories', { list: [] })
  const places = useCollection('places').data ?? EMPTY
  const update = useUpdate('places')
  const cats = useMemo(() => placeCats(value.list, places), [value.list, places])
  const add = (c: Omit<PlaceCat, 'id'>) => {
    const id = Math.random().toString(36).slice(2, 10)
    save({ list: [...cats, { id, ...c }] })
    return id
  }
  const edit = (id: string, c: Omit<PlaceCat, 'id'>) => {
    const old = cats.find((x) => x.id === id)
    if (old && old.name !== c.name) for (const p of places) if (placeCatOf([old], p.kind)) update.mutate({ id: p.id, patch: { kind: c.name } })
    save({ list: cats.map((x) => (x.id === id ? { ...x, ...c } : x)) })
  }
  /** Excluir: os lugares dela ficam sem categoria. */
  const remove = (id: string) => {
    const old = cats.find((x) => x.id === id)
    if (old) for (const p of places) if (placeCatOf([old], p.kind)) update.mutate({ id: p.id, patch: { kind: null } })
    save({ list: cats.filter((x) => x.id !== id) })
  }
  return { cats, add, edit, remove }
}
