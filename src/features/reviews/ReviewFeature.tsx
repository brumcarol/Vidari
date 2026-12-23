import { Pencil } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { Stars } from '../watch/parts'
import { noteLabel } from './ReviewDiary'

/** A capa: foto larga preenche; capa em pé (filme, série, livro) aparece inteira, sobre ela mesma desfocada. */
function Pic({ src, name, tall, className }: { src?: string | null; name: string; tall?: boolean; className: string }) {
  return (
    <span className={cn(className, tall && src && 'is-tall')}>
      {tall && src && <Photo src={src} alt="" className="xblur" />}
      <Photo src={src} alt="" className="xfront" fallback={<span aria-hidden>{name.slice(0, 1).toUpperCase()}</span>} />
    </span>
  )
}

export interface FeatureData {
  name: string
  kind: string
  color: string
  image?: string | null
  tall?: boolean
  rating?: number | null
  quote?: string | null
  meta?: string
}

/** O cartão largo de uma avaliação, o mesmo dos lugares (23/12). */
export function ReviewFeature({ d, onRead, onWrite, draft, see }: { d: FeatureData; onRead?: () => void; onWrite?: () => void; draft?: boolean; see?: { label: string; go: () => void } }) {
  return (
    <article className="xfeat" style={{ '--c': d.color } as CSSProperties} aria-label={`Avaliação de ${d.name}`}>
      <Pic src={d.image} name={d.name} tall={d.tall} className="xfeat-pic" />
      <div className="xfeat-t">
        <small>{d.kind}</small>
        <h2>{d.name}</h2>
        {d.rating ? (
          <span className="flex items-center gap-2">
            <Stars value={d.rating} />
            <b>{noteLabel(d.rating)}</b>
          </span>
        ) : null}
        {d.quote && <p className="xfeat-q">“{d.quote}”</p>}
        {d.meta && <small>{d.meta}</small>}
        <span className="xfeat-acts">
          {onRead && (
            <button type="button" className="xfeat-btn is-main" onClick={onRead} aria-label={`Ler a avaliação de ${d.name}`}>
              Ler a avaliação
            </button>
          )}
          {onWrite && (
            <button type="button" className={onRead ? 'xfeat-btn' : 'xfeat-btn is-main'} onClick={onWrite} aria-label={`${draft ? 'Continuar' : 'Escrever'}: ${d.name}`}>
              <Pencil aria-hidden /> {draft ? 'Continuar' : 'Escrever'}
            </button>
          )}
          {see && (
            <button type="button" className="xfeat-btn" onClick={see.go} aria-label={`${see.label}: ${d.name}`}>
              {see.label}
            </button>
          )}
        </span>
      </div>
    </article>
  )
}

/** O cartão menor, para o que vem dentro: temporadas, filmes da franquia, livros da saga, músicas do álbum. */
export function ReviewSmall({ d, onRead, extra }: { d: FeatureData; onRead: () => void; extra?: ReactNode }) {
  return (
    <li className="xcard" style={{ '--c': d.color } as CSSProperties}>
      <button type="button" className="xcard-main" onClick={onRead} aria-label={`Ler a avaliação de ${d.name}`}>
        <Pic src={d.image} name={d.name} tall={d.tall} className="xcard-pic" />
        <span className="xcard-t">
          <small className="xcard-k">{d.kind}</small>
          <b>{d.name}</b>
          <Stars value={d.rating} />
          {d.quote && <span className="xcard-q">“{d.quote}”</span>}
          {d.meta && <small>{d.meta}</small>}
        </span>
      </button>
      {extra}
    </li>
  )
}
