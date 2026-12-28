import { useRef } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { supabase } from '@/data/supabase-client'
import { nowISO } from '@/lib/id'
import type { FavEdition } from './entities'
import { editionId } from './favorites'

const EMPTY: never[] = []
export const ownerId = async () => (supabase ? ((await supabase.auth.getSession()).data.session?.user.id ?? null) : 'local')

/** Mexe na edição de um mês; ela nasce na primeira mudança, sempre com o mesmo id (nunca duas do mesmo mês). */
export function useEditionPatch() {
  const list = (useCollection('fav_editions').data ?? EMPTY) as FavEdition[]
  const latest = useRef(list)
  latest.current = list
  const waiting = useRef(new Map<string, Partial<FavEdition>>())
  const insert = useInsert('fav_editions')
  const update = useUpdate('fav_editions')
  return (month: string, patch: Partial<FavEdition>) => {
    const e = latest.current.find((x) => x.month === month)
    if (e) return update.mutate({ id: e.id, patch: { ...patch, ...(e.deletedAt ? { deletedAt: null } : {}) } })
    const w = waiting.current
    const had = w.has(month)
    w.set(month, { ...w.get(month), ...patch })
    if (had) return
    void ownerId().then((owner) => {
      const all = w.get(month) ?? patch
      w.delete(month)
      if (!owner) return
      const now = latest.current.find((x) => x.month === month)
      if (now) update.mutate({ id: now.id, patch: all })
      else insert.mutate({ id: editionId(owner, month), month, coverMode: 'favoritos', photos: [], answers: [], layout: [], done: false, ...all })
    })
  }
}
export function useFinishEdition() {
  const patch = useEditionPatch()
  return (month: string, done: boolean) => patch(month, { done, doneAt: done ? nowISO() : null })
}
