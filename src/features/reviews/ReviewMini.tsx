import type { Review } from '@/domain/entities'
import { reviewDigest } from '@/domain/review-questions'
import { Stars } from '../watch/parts'

/**
 * A avaliação em pequeno (página do livro e da saga): estrelas e nota, “Ver completa ›”,
 * o resumo, dois trechos do que ela escreveu e os sentimentos. Sem avaliação, o convite.
 */
export function ReviewMini({ review, title = 'Minha avaliação', onAll, onWrite, notYet }: { review: Review | null; title?: string; onAll?: () => void; onWrite: () => void; notYet?: string | false }) {
  if (!review)
    return (
      <section className="rv-mini is-empty" aria-label={title}>
        <h3>{title}</h3>
        {notYet ? (
          <p>{notYet}</p>
        ) : (
          <p>
            Ainda sem avaliação.{' '}
            <button type="button" className="rv-link" onClick={onWrite}>
              Fazer a avaliação guiada
            </button>
          </p>
        )}
      </section>
    )
  const d = reviewDigest(review)
  return (
    <section className="rv-mini" aria-label={title}>
      <div className="rv-mini-head">
        <h3>{title}</h3>
        {d.rating ? (
          <>
            <Stars value={d.rating} />
            <b className="rv-mini-n">{String(d.rating).replace('.', ',')}</b>
          </>
        ) : null}
        {review.status === 'rascunho' && <span className="tag">começada</span>}
        <button type="button" className="rv-link ml-auto" onClick={onAll ?? onWrite}>
          {onAll ? 'Ver completa ›' : 'Continuar ›'}
        </button>
      </div>
      {d.summary && (
        <p className="rv-mini-sum">
          <b>Resumo:</b> {d.summary}
        </p>
      )}
      {d.bits.length > 0 && (
        <div className="rv-mini-bits">
          {d.bits.map((b) => (
            <p key={b.label}>
              <span>{b.label}</span>
              {b.text}
            </p>
          ))}
        </div>
      )}
      {d.feelings.length > 0 && (
        <div className="rv-mini-feel" aria-label="Como se sentiu">
          {d.feelings.map((f) => (
            <span key={f}>{f}</span>
          ))}
        </div>
      )}
      {!d.summary && !d.bits.length && !d.feelings.length && (
        <p className="rv-mini-sum text-muted">
          Ainda sem respostas escritas.{' '}
          <button type="button" className="rv-link" onClick={onWrite}>
            Continuar a avaliação
          </button>
        </p>
      )}
    </section>
  )
}
