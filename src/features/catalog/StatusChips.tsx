import { useUpdate } from '@/data/hooks'
import { BOOK_STATUS_LABELS, bookStatusPatch } from '@/domain/books'
import { BOOK_STATUSES, HOBBY_STATUSES, PLACE_STATUSES, PLACE_STATUS_LABELS, TITLE_STATUSES, WISH_STATUSES, WISH_STATUS_LABELS, type Book, type Hobby, type Place, type Title, type WishlistItem } from '@/domain/entities'
import { HOBBY_STATUS_LABELS, hobbyStatusPatch } from '@/domain/hobbies'
import { statusLabel, statusPatch } from '@/domain/watch'
import { todayISO } from '@/lib/format'
import type { ReactNode } from 'react'
import { PickChip } from '../common/EditChips'

type Look = { display?: ReactNode; className?: string }

/**
 * Cápsulas de status que se editam com um toque (pedido de 08/12: “clicar na cápsula e editar ali mesmo”, em todas as páginas).
 * Cada uma salva direto, sem abrir janela.
 */
export function TitleStatusChip({ title: t, display, className }: { title: Title } & Look) {
  const update = useUpdate('titles')
  return <PickChip label={`Status de ${t.title}`} display={display ?? statusLabel(t.status, t.kind)} className={className} value={t.status} options={TITLE_STATUSES.map((s) => ({ value: s, label: statusLabel(s, t.kind) }))} onPick={(s) => update.mutate({ id: t.id, patch: statusPatch(t, s, todayISO()) })} />
}

export function BookStatusChip({ book: b, display, className }: { book: Book } & Look) {
  const update = useUpdate('books')
  return <PickChip label={`Status de ${b.title}`} display={display ?? BOOK_STATUS_LABELS[b.status]} className={className} value={b.status} options={BOOK_STATUSES.map((s) => ({ value: s, label: BOOK_STATUS_LABELS[s] }))} onPick={(s) => update.mutate({ id: b.id, patch: bookStatusPatch(b, s, todayISO()) })} />
}

export function HobbyStatusChip({ hobby: h, display, className }: { hobby: Hobby } & Look) {
  const update = useUpdate('hobbies')
  return <PickChip label={`Status de ${h.name}`} display={display ?? HOBBY_STATUS_LABELS[h.status]} className={className} value={h.status} options={HOBBY_STATUSES.map((s) => ({ value: s, label: HOBBY_STATUS_LABELS[s] }))} onPick={(s) => update.mutate({ id: h.id, patch: hobbyStatusPatch(h, s, todayISO()) })} />
}

/** “Planejado” vem de marcar a visita no Calendário, então não aparece como opção solta. */
export function PlaceStatusChip({ place: p, display, className }: { place: Place } & Look) {
  const update = useUpdate('places')
  return <PickChip label={`Status de ${p.name}`} display={display ?? PLACE_STATUS_LABELS[p.status]} className={className} value={p.status} options={PLACE_STATUSES.filter((s) => s !== 'planejado' || p.status === 'planejado').map((s) => ({ value: s, label: PLACE_STATUS_LABELS[s] }))} onPick={(s) => update.mutate({ id: p.id, patch: { status: s, ...(s === 'visitado' && !p.visitedOn ? { visitedOn: todayISO() } : {}) } })} />
}

export function WishStatusChip({ item: w, display, className }: { item: WishlistItem } & Look) {
  const update = useUpdate('wishlist_items')
  return <PickChip label={`Status de ${w.title}`} display={display ?? WISH_STATUS_LABELS[w.status]} className={className} value={w.status} options={WISH_STATUSES.map((s) => ({ value: s, label: WISH_STATUS_LABELS[s] }))} onPick={(s) => update.mutate({ id: w.id, patch: { status: s } })} />
}
