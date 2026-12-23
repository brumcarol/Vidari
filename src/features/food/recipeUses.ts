import type { FoodItem, FoodUse } from '@/domain/entities'
import { todayISO } from '@/lib/format'

/** As vezes que fez, da primeira para a última (o número da vez sai daqui). */
export const usesInOrder = (it: FoodItem) => [...it.uses].sort((a, b) => a.day.localeCompare(b.day))
export const shortDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', ...(iso.slice(0, 4) === todayISO().slice(0, 4) ? {} : { year: 'numeric' }) })
/** a média das notas que ela deu */
export const recipeRating = (it: FoodItem) => {
  const r = it.uses.map((u) => u.rating).filter((x): x is number => !!x)
  return r.length ? Math.round((r.reduce((a, b) => a + b, 0) / r.length) * 2) / 2 : null
}
export const madeLabel = (n: number) => (n === 0 ? 'ainda não fiz' : n === 1 ? 'fiz 1 vez' : `fiz ${n} vezes`)
/** a frase dela; sem frase, o começo do que escreveu */
export const phraseOf = (u: FoodUse) => {
  const t = (u.phrase || u.comment || u.change || '').trim()
  if (!t) return null
  const first = t.split(/(?<=[.!?])\s|\n/)[0]!
  return first.length > 140 ? `${first.slice(0, 138).trim()}…` : first
}
