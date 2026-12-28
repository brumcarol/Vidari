import type { SpiritNode } from '@/domain/entities'
import { cardArt } from '@/domain/cards'
import { Photo } from '../explore/PhotoField'

/** A carta: a foto dela, ou o desenho do baralho; sem nenhum dos dois, nada. */
export function CardImg({ n, className, alt = '' }: { n: SpiritNode; className?: string; alt?: string }) {
  if (n.image) return <Photo src={n.image} alt={alt} className={className} />
  const art = cardArt(n)
  return art ? <img src={art} alt={alt} className={className} loading="lazy" /> : null
}
