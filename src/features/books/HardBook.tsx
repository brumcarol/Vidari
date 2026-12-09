import type { Book, Saga } from '@/domain/entities'
import { isLight, spineLook } from '@/domain/books'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { useCoverColor, useSpineFonts } from './Spine'

/**
 * O livro de capa dura: a capa (a foto, ou a cor com o nome), a lombada inteira do lado,
 * as folhas e a capa de trás embaixo. A fitinha sai de dentro só dos livros que ela está lendo.
 */
export function HardBook({ book, color, className }: { book: HardLike; color?: string | null; className?: string }) {
  useSpineFonts()
  const fromCover = useCoverColor(book.cover)
  const c = fromCover ?? book.spine.color ?? color ?? spineLook(book).color
  const ink = isLight(c) ? '#2b2233' : '#fff'
  return (
    <span className={cn('hc', className)} style={{ '--c': c, '--hc-ink': ink } as React.CSSProperties} aria-hidden>
      <span className="hc-back" />
      <span className="hc-pages" />
      <span className="hc-cover">
        <Photo
          src={book.cover}
          alt=""
          className="hc-photo"
          fallback={
            <span className="hc-art">
              {book.author ? <small>{book.author.split(',')[0]}</small> : <small />}
              <svg viewBox="0 0 60 40">
                <path d="M30 4c6 10 18 12 26 10-8 6-18 6-26 0-8 6-18 6-26 0 8 2 20 0 26-10zM30 20v16M22 30h16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
              </svg>
              <b>{book.title}</b>
            </span>
          }
        />
      </span>
      <span className="hc-spine" />
      {book.status === 'lendo' && <i className="hc-rib" />}
    </span>
  )
}

export type HardLike = Pick<Book, 'id' | 'title' | 'author' | 'cover' | 'spine' | 'coverType' | 'status'>

/** A saga como um livro de capa dura: a capa dela, ou a do primeiro livro. */
export function sagaAsBook(sg: Pick<Saga, 'id' | 'name' | 'author' | 'cover'>, first?: Book | null): HardLike {
  return { id: sg.id, title: sg.name, author: sg.author ?? first?.author ?? null, cover: sg.cover ?? first?.cover ?? null, spine: first?.spine ?? {}, coverType: 'capa_dura', status: 'lido' }
}
