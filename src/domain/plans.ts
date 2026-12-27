import type { PlaceItem, ShopItem, WishlistItem } from './entities'

/** Uma compra planejada: um desejo da Wishlist com “Quero comprar em” ou um item de lugar com “Planejar compra”. */
export type PlannedPurchase = { key: string; kind: 'desejo' | 'item' | 'compra'; id: string; title: string; price: number | null; plannedFor: string; late: boolean; placeId?: string | null }

/**
 * As compras planejadas de um mês (AAAA-MM). O que já foi comprado (desejo “comprado”, item experimentado) sai do previsto.
 * No mês de hoje, o que ficou de meses anteriores sem comprar também aparece, marcado como atrasado.
 */
export function plannedPurchases(ym: string, currentYm: string, wishes: Pick<WishlistItem, 'id' | 'title' | 'price' | 'status' | 'plannedFor' | 'deletedAt'>[], items: Pick<PlaceItem, 'id' | 'name' | 'price' | 'status' | 'plannedFor' | 'placeId' | 'deletedAt'>[], shop: Pick<ShopItem, 'id' | 'name' | 'kind' | 'status' | 'priceEst' | 'qty' | 'dueDate' | 'origin' | 'createdAt' | 'deletedAt'>[] = []): PlannedPurchase[] {
  const take = (planned: string | null | undefined) => {
    if (!planned) return null
    const m = planned.slice(0, 7)
    if (m === ym) return { late: false }
    if (ym === currentYm && m < ym) return { late: true }
    return null
  }
  const out: PlannedPurchase[] = []
  for (const w of wishes) {
    if (w.deletedAt || w.status === 'comprado' || w.status === 'caminho') continue
    const t = take(w.plannedFor)
    if (t) out.push({ key: `w:${w.id}`, kind: 'desejo', id: w.id, title: w.title, price: w.price ?? null, plannedFor: w.plannedFor!, late: t.late })
  }
  for (const i of items) {
    if (i.deletedAt || i.status !== 'quero') continue
    const t = take(i.plannedFor)
    if (t) out.push({ key: `i:${i.id}`, kind: 'item', id: i.id, title: i.name, price: i.price ?? null, plannedFor: i.plannedFor!, late: t.late, placeId: i.placeId })
  }
  // Compras gerais “selecionadas” (23/12): entram no mês da data planejada; sem data, no mês em que foram criadas.
  // As que vieram da Wishlist já contam pelo desejo, então ficam de fora para não somar duas vezes.
  for (const s of shop) {
    if (s.deletedAt || s.kind !== 'geral' || s.status !== 'selecionado' || s.origin === 'wishlist') continue
    const planned = s.dueDate ?? `${s.createdAt.slice(0, 7)}-01`
    const t = take(planned)
    if (t) out.push({ key: `c:${s.id}`, kind: 'compra', id: s.id, title: s.name, price: s.priceEst != null ? s.priceEst * (s.qty ?? 1) : null, plannedFor: planned, late: t.late })
  }
  return out.sort((a, b) => a.plannedFor.localeCompare(b.plannedFor) || a.title.localeCompare(b.title))
}

export const plannedTotal = (list: Pick<PlannedPurchase, 'price'>[]) => list.reduce((n, p) => n + (p.price ?? 0), 0)
