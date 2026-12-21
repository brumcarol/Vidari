import type { PlaceItem, WishlistItem } from './entities'

/** Uma compra planejada: um desejo da Wishlist com “Quero comprar em” ou um item de lugar com “Planejar compra”. */
export type PlannedPurchase = { key: string; kind: 'desejo' | 'item'; id: string; title: string; price: number | null; plannedFor: string; late: boolean; placeId?: string | null }

/**
 * As compras planejadas de um mês (AAAA-MM). O que já foi comprado (desejo “comprado”, item experimentado) sai do previsto.
 * No mês de hoje, o que ficou de meses anteriores sem comprar também aparece, marcado como atrasado.
 */
export function plannedPurchases(ym: string, currentYm: string, wishes: Pick<WishlistItem, 'id' | 'title' | 'price' | 'status' | 'plannedFor' | 'deletedAt'>[], items: Pick<PlaceItem, 'id' | 'name' | 'price' | 'status' | 'plannedFor' | 'placeId' | 'deletedAt'>[]): PlannedPurchase[] {
  const take = (planned: string | null | undefined) => {
    if (!planned) return null
    const m = planned.slice(0, 7)
    if (m === ym) return { late: false }
    if (ym === currentYm && m < ym) return { late: true }
    return null
  }
  const out: PlannedPurchase[] = []
  for (const w of wishes) {
    if (w.deletedAt || w.status === 'comprado') continue
    const t = take(w.plannedFor)
    if (t) out.push({ key: `w:${w.id}`, kind: 'desejo', id: w.id, title: w.title, price: w.price ?? null, plannedFor: w.plannedFor!, late: t.late })
  }
  for (const i of items) {
    if (i.deletedAt || i.status !== 'quero') continue
    const t = take(i.plannedFor)
    if (t) out.push({ key: `i:${i.id}`, kind: 'item', id: i.id, title: i.name, price: i.price ?? null, plannedFor: i.plannedFor!, late: t.late, placeId: i.placeId })
  }
  return out.sort((a, b) => a.plannedFor.localeCompare(b.plannedFor) || a.title.localeCompare(b.title))
}

export const plannedTotal = (list: Pick<PlannedPurchase, 'price'>[]) => list.reduce((n, p) => n + (p.price ?? 0), 0)
