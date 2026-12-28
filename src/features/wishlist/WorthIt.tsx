import { useMemo } from 'react'
import { useCollection, useInsert } from '@/data/hooks'
import { toast } from '@/design-system/components/Toaster'
import type { WishlistItem } from '@/domain/entities'
import { findReview } from '@/domain/watch'
import { addDaysISO, todayISO, toISODateInTZ } from '@/lib/format'
import { Panel } from '../item/ItemShell'

const EMPTY: never[] = []
/** Quantos dias depois da compra o app pergunta. */
const WAIT = 21
export const WORTH = ['Valeu muito', 'Valeu', 'Caro para o que é'] as const

/** Guarda a resposta na avaliação de sempre do desejo (a pergunta “Valeu o preço?”), começada, para completar quando quiser. */
export function useWorth() {
  const insert = useInsert('reviews')
  return (w: Pick<WishlistItem, 'id' | 'title'>, answer: string) => {
    insert.mutate({ targetType: 'desejo', targetId: w.id, season: null, episode: null, status: 'rascunho', rating: null, feelings: [], answers: { vale: answer }, aspects: {}, finishedOn: null, links: [] })
    toast({ message: `Guardado na avaliação de ${w.title}.` })
  }
}
/** As compras da Wishlist que já têm três semanas e ainda não têm avaliação. */
export function useWorthAsks(): WishlistItem[] {
  const wishes = useCollection('wishlist_items').data ?? EMPTY
  const reviews = useCollection('reviews').data ?? EMPTY
  const links = useCollection('entity_links').data ?? EMPTY
  const expenses = useCollection('fin_expenses').data ?? EMPTY
  return useMemo(() => {
    const limit = addDaysISO(todayISO(), -WAIT)
    return wishes.filter((w) => {
      if (w.deletedAt || w.status !== 'comprado' || findReview(reviews, { targetType: 'desejo', targetId: w.id })) return false
      // o dia da compra é o do gasto ligado; sem gasto, a última vez que o desejo mudou
      const paid = links.filter((l) => !l.deletedAt && l.fromId === w.id && l.toType === 'gasto').map((l) => expenses.find((e) => e.id === l.toId)?.date).filter((x): x is string => !!x).sort()[0]
      return (paid ?? toISODateInTZ(new Date(w.updatedAt))) <= limit
    })
  }, [wishes, reviews, links, expenses])
}

/** “Valeu a pena?” (28/12): três semanas depois da compra, um toque responde. */
export function WorthIt({ wish, onWrite }: { wish: WishlistItem; onWrite: () => void }) {
  const save = useWorth()
  if (!useWorthAsks().some((w) => w.id === wish.id)) return null
  return (
    <Panel title="Valeu a pena?">
      <div className="flex flex-wrap items-center gap-2">
        {WORTH.map((a) => (
          <button key={a} type="button" className="chip" onClick={() => save(wish, a)}>
            {a}
          </button>
        ))}
        <button type="button" className="rv-link" onClick={onWrite}>
          Escrever a avaliação
        </button>
      </div>
    </Panel>
  )
}
