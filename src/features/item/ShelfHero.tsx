import type { CSSProperties, ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { ItemHero, type PeekInfo } from './ItemShell'
import { useInPeek, useInSide } from './peek'

/**
 * A faixa de cima no padrão da página do livro (Etapa 2, E): na cor do item, com a capa grande, o tipo, o nome,
 * os dados, os botões e (se houver) o andamento. Na paginazinha, fica a faixa padrão das outras coisas.
 */
export function ShelfHero({ bc, back, kind, title, sub, media, buttons, extra, peek, wide }: { bc: string; back: { label: string; onClick: () => void }; kind: ReactNode; title: string; sub?: ReactNode; media: ReactNode; buttons: ReactNode; extra?: ReactNode; peek: { media: ReactNode; actions: ReactNode; info: PeekInfo; subtitle?: ReactNode }; /** capa retangular em pé (pôster): coluna mais estreita */ wide?: boolean }) {
  const inPeek = useInPeek()
  const inSide = useInSide()
  if (inPeek || inSide) return <ItemHero back={back} kind={kind} title={title} subtitle={'subtitle' in peek ? peek.subtitle : sub} media={peek.media} actions={peek.actions} peekInfo={peek.info} />
  return (
    <header className="bk-hero mu-hero" style={{ '--bc': bc } as CSSProperties}>
      <button type="button" className="item-back bk-back" onClick={back.onClick}>
        <ArrowLeft aria-hidden /> {back.label}
      </button>
      <div className={wide ? 'mu-hero-in' : 'mu-hero-in is-poster'}>
        <div className="mu-hero-media">{media}</div>
        <div className="bk-hero-text">
          <span className="bk-kind">{kind}</span>
          <h1 className="bk-title">{title}</h1>
          {sub && <p className="bk-sub mu-sub">{sub}</p>}
          {extra}
          <div className="bk-btns">{buttons}</div>
        </div>
      </div>
    </header>
  )
}

/** O andamento na faixa (ex.: “T2 E4 · 45%”), com a barrinha. */
export function HeroProgress({ label, pct, aria }: { label: ReactNode; pct: number; aria: string }) {
  const v = Math.max(0, Math.min(100, Math.round(pct)))
  return (
    <div className="sh-prog">
      <span>{label}</span>
      <div className="sh-prog-bar" role="progressbar" aria-label={aria} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
        <i style={{ width: `${v}%` }} />
      </div>
    </div>
  )
}
