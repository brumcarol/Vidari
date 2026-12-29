import type { CSSProperties, ReactNode } from 'react'
import type { SpiritNode } from '@/domain/entities'
import type { BookInfo } from '@/domain/spirit-catalog'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { Glyph } from './ui'

export type Look = { style?: 'moldura' | 'couro' | 'imagem' | 'liso'; c1?: string; c2?: string; paper?: string; motto?: string; size?: 'p' | 'm' | 'g' }
export const lookOf = (n: SpiritNode | undefined) => (n?.look ?? {}) as Look
export const bookVars = (info: Pick<BookInfo, 'c1' | 'c2' | 'paper'>, look: Look) => ({ '--b1': look.c1 ?? info.c1, '--b2': look.c2 ?? info.c2, '--paper': look.paper ?? info.paper }) as CSSProperties
/** Os símbolos com que os livros nasceram; quem não trocou ganha o pentagrama ou as três luas (29/12). */
const BORN = new Set(['pentagram', 'moon', 'rose', 'flame'])
export const coverIcon = (info: Pick<BookInfo, 'icon'>, node?: SpiritNode) => (node?.icon && !BORN.has(node.icon) ? node.icon : info.icon)

/** A capa: um livro de capa dura, como os da Biblioteca (lombada, folhas e a capa de trás). A mesma na estante, no menu do livro e no sumário. */
export function BookCover({ info, node, size = 'm', children }: { info: Pick<BookInfo, 'c1' | 'c2' | 'paper' | 'icon' | 'name'>; node?: SpiritNode; size?: 'p' | 'm' | 'g'; children?: ReactNode }) {
  const look = lookOf(node)
  return (
    <span className={cn('hc sb-book', `is-${size}`)} style={{ ...bookVars(info, look), '--c': look.c1 ?? info.c1 } as CSSProperties}>
      <span className="hc-back" />
      <span className="hc-pages" />
      <span className="hc-cover">
        <span className={cn('sb-cover', `is-${size}`, `is-${look.style ?? 'moldura'}`, node?.image && 'has-img')}>
          {node?.image && <Photo src={node.image} alt="" className="sb-cover-img" />}
          <span className="sb-cover-in">
            <Glyph name={coverIcon(info, node)} className="sb-cover-sym" />
            {size !== 'p' && <b>{node?.title ?? info.name}</b>}
            {size !== 'p' && node?.subtitle && <small>{node.subtitle}</small>}
          </span>
        </span>
      </span>
      <span className="hc-spine" />
      {children}
    </span>
  )
}
