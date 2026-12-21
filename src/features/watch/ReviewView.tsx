import { Button, EmptyState } from '@/design-system/components'
import type { Review, ReviewTarget } from '@/domain/entities'
import { answeredList } from '@/domain/review-questions'
import { Stars } from './parts'
import { LinkChips } from '../reviews/MeLembra'
import { dateWithWeekday, localDayOf } from '@/lib/format'

const ASPECT_NAMES: Record<string, string> = { historia: 'História', personagens: 'Personagens', visual: 'Visual', trilha: 'Trilha sonora', final: 'Final', escrita: 'Escrita', ritmo: 'Ritmo', ambiente: 'Ambiente', atendimento: 'Atendimento', qualidade: 'Comida ou experiência', preco: 'Preço', localizacao: 'Localização' }

/** A avaliação escrita (ou o convite para escrever), na página do filme, da série ou do livro. */
/** `notYet`: ainda não terminou (não viu, não leu, não foi) — então ainda não dá para começar a avaliação, só aparece o aviso. */
export function ReviewView({ type, review: r, heading, empty, onWrite, notYet }: { type: ReviewTarget; review: Review | null; heading: string; empty: string; onWrite: () => void; notYet?: string | false }) {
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
  const qa = answeredList(type, r.answers)
  const lead = qa.find((x) => x.a.length <= 180) ?? null
  const rest = qa.filter((x) => x !== lead)
  const when = r.finishedOn ?? (r.updatedAt ? localDayOf(r.updatedAt) : null)
  return (
    <article className="review-mag" aria-label={heading}>
      <header className="review-mag-head">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="lab">{heading}</span>
          <span className="review-mag-meta">
            {r.rating ? <Stars value={r.rating} /> : null}
            {r.status === 'rascunho' ? <span className="tag">começada</span> : when ? <span>escrita em {dateWithWeekday(when)}</span> : null}
          </span>
        </div>
        <Button size="sm" variant="secondary" onClick={onWrite}>
          {r.status === 'rascunho' ? 'Continuar a review' : 'Editar a review'}
        </Button>
      </header>
      {lead && (
        <blockquote className="review-mag-quote">
          “{lead.a.trim()}”
          <cite>{lead.q}</cite>
        </blockquote>
      )}
      {rest.length > 0 && (
        <dl className="review-mag-qa" aria-label="Respostas">
          {rest.map((x) => (
            <div key={x.q}>
              <dt>{x.q}</dt>
              <dd className="review-answer">{x.a}</dd>
            </div>
          ))}
        </dl>
      )}
      {r.feelings.length > 0 && (
        <section className="review-mag-sec" aria-label="Como se sentiu">
          <h3>Como se sentiu</h3>
          <div className="flex flex-wrap gap-1.5">
            {r.feelings.map((f) => (
              <span key={f} className="review-feel">
                {f}
              </span>
            ))}
          </div>
        </section>
      )}
      {Object.keys(r.aspects).length > 0 && (
        <section className="review-mag-sec" aria-label="Notas por aspecto">
          <h3>Notas por aspecto</h3>
          <div className="writer-aspects">
            {Object.entries(r.aspects).map(([k, v]) => (
              <div key={k} className="contents">
                <span className="text-sm">{ASPECT_NAMES[k] ?? k}</span>
                <Stars value={v} />
              </div>
            ))}
          </div>
        </section>
      )}
      {(r.links ?? []).length > 0 && (
        <section className="review-mag-sec" aria-label="Me lembra">
          <h3>Me lembra</h3>
          <LinkChips links={r.links} />
        </section>
      )}
    </article>
  )
}
