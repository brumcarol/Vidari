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

/** O topo de toda página de Avaliações (23/12): duas partes grandes, o que já foi escrito e o que falta escrever. */
export function ReviewParts({ done, todo, drafts, value, onPick, label = 'Escritas ou para escrever' }: { done: number; todo: number; drafts: number; value: 'escritas' | 'escrever' | null; onPick: (v: 'escritas' | 'escrever') => void; label?: string }) {
  return (
    <div className="rv-two" role="group" aria-label={label}>
      <button type="button" aria-pressed={value === 'escritas'} onClick={() => onPick('escritas')}>
        <b>{done}</b>
        <span>
          {done === 1 ? 'já escrita' : 'já escritas'}
          <small>para reler quando quiser</small>
        </span>
      </button>
      <button type="button" aria-pressed={value === 'escrever'} onClick={() => onPick('escrever')}>
        <b>{todo}</b>
        <span>
          para escrever
          <small>{drafts ? `${drafts} já ${drafts === 1 ? 'começada' : 'começadas'}` : todo ? 'quando der vontade' : 'tudo em dia'}</small>
        </span>
      </button>
    </div>
  )
}

/** Uma avaliação escrita, em linha: a capa pequena, a nota e a frase. */
export function ReviewMini({ d, onRead, extra }: { d: FeatureData; onRead: () => void; extra?: ReactNode }) {
  return (
    <li className="rv-line" style={{ '--c': d.color } as CSSProperties}>
      <button type="button" onClick={onRead} aria-label={`Ler a avaliação de ${d.name}`}>
        <Pic src={d.image} name={d.name} tall={d.tall} className={cn('rv-line-pic', !d.tall && 'is-sq')} />
        <span className="rv-line-t">
          <b>{d.name}</b>
          <small>{[d.kind, d.meta].filter(Boolean).join(' · ')}</small>
          {d.rating ? <Stars value={d.rating} /> : <small>sem nota</small>}
          {d.quote && <span>“{d.quote}”</span>}
        </span>
      </button>
      {extra}
    </li>
  )
}

/** O que falta escrever: a capa em pé, quando terminou e o botão. */
export function ReviewWait({ d, onWrite, draft, onSee }: { d: FeatureData; onWrite: () => void; draft?: boolean; onSee: () => void }) {
  return (
    <li className="rv-wait" style={{ '--c': d.color } as CSSProperties}>
      <button type="button" className="rv-wait-pic" onClick={onSee} aria-label={`Ver ${d.name}`}>
        <Pic src={d.image} name={d.name} className="rv-wait-in" />
      </button>
      <b>{d.name}</b>
      <small>{[d.kind, d.meta].filter(Boolean).join(' · ')}</small>
      <button type="button" className={cn('btn btn-sm', draft ? 'btn-primary' : 'btn-secondary')} onClick={onWrite} aria-label={`${draft ? 'Continuar' : 'Escrever'}: ${d.name}`}>
        {draft ? 'Continuar' : 'Escrever'}
      </button>
    </li>
  )
}
