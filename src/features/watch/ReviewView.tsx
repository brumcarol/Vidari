import { Button, EmptyState } from '@/design-system/components'
import type { Review, ReviewTarget } from '@/domain/entities'
import { answeredList } from '@/domain/review-questions'
import { Stars } from './parts'

const ASPECT_NAMES: Record<string, string> = { historia: 'História', personagens: 'Personagens', visual: 'Visual', trilha: 'Trilha sonora', final: 'Final', escrita: 'Escrita', ritmo: 'Ritmo' }

/** A avaliação escrita (ou o convite para escrever), na página do filme, da série ou do livro. */
export function ReviewView({ type, review: r, heading, empty, onWrite }: { type: ReviewTarget; review: Review | null; heading: string; empty: string; onWrite: () => void }) {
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
  const qa = answeredList(type, r.answers)
  return (
    <section className="card flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="lab">{heading}</span>
        {r.status === 'rascunho' && <span className="tag">começada</span>}
        <Stars value={r.rating} />
        <Button size="sm" variant="secondary" className="ml-auto" onClick={onWrite}>
          {r.status === 'rascunho' ? 'Continuar a review' : 'Editar a review'}
        </Button>
      </div>
      {r.feelings.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Como se sentiu">
          {r.feelings.map((f) => (
            <span key={f} className="tag">
              {f}
            </span>
          ))}
        </div>
      )}
      <div className="grid gap-2 tablet:grid-cols-2">
        {qa.map((x) => (
          <div key={x.q} className="writer-q">
            <b className="text-sm">{x.q}</b>
            <span className="whitespace-pre-line text-sm text-muted">{x.a}</span>
          </div>
        ))}
      </div>
      {Object.keys(r.aspects).length > 0 && (
        <div className="writer-q">
          <b className="text-sm">Notas por aspecto</b>
          <div className="writer-aspects">
            {Object.entries(r.aspects).map(([k, v]) => (
              <div key={k} className="contents">
                <span className="text-sm">{ASPECT_NAMES[k] ?? k}</span>
                <Stars value={v} />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
