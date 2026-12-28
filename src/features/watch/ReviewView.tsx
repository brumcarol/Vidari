import { ToStudyButton } from '../links/ToStudy'
import { Button, EmptyState } from '@/design-system/components'
import type { Review, ReviewTarget } from '@/domain/entities'
import { ReviewDiary, useReviewDiary } from '../reviews/ReviewDiary'
import { useOpenItem } from '../item/useOpenItem'

/** A avaliação escrita (ou o convite para escrever), na página do filme, da série ou do livro. */
/** `notYet`: ainda não terminou (não viu, não leu, não foi) — então ainda não dá para começar a avaliação, só aparece o aviso. */
export function ReviewView({ review: r, heading, empty, onWrite, notYet }: { type: ReviewTarget; review: Review | null; heading: string; empty: string; onWrite: () => void; notYet?: string | false }) {
  const diary = useReviewDiary()
  const open = useOpenItem()
  if (!r && notYet)
    return (
      <section className="card">
        <EmptyState title="Ainda sem review">
          <p className="m-0">{notYet}</p>
        </EmptyState>
      </section>
    )
  if (!r)
    return (
      <section className="card">
        <EmptyState title="Ainda sem review">
          <p className="m-0">{empty}</p>
          <Button className="mt-3" onClick={onWrite}>
            Escrever a review
          </Button>
        </EmptyState>
      </section>
    )
  const d = diary(r, heading)
  const said = [d.quote, ...(d.qa ?? []).map((x) => x.a)].filter((x): x is string => !!x?.trim()).join('\n\n')
  const from = r.targetType === 'livro' ? ('livro' as const) : ['filme', 'serie', 'temporada', 'episodio'].includes(r.targetType) ? ('titulo' as const) : null
  return (
    <>
      <ReviewDiary d={d} onEdit={onWrite} editLabel={r.status === 'rascunho' ? 'Continuar a review' : 'Editar a review'} onOpenItem={(id) => open('item', id)} />
      {from && said && (
        <div className="mt-3">
          <ToStudyButton quote={false} text={said} source={d.name ?? heading} from={{ type: from, id: r.targetId }} />
        </div>
      )}
    </>
  )
}
