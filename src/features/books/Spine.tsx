import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { usePhotoUrl } from '@/data/media'
import type { Book, ShelfItem, ShelfOrnamentKind } from '@/domain/entities'
import { bookDims, isLight, LEAN_DEG, SPINE_FONTS, spineLook } from '@/domain/books'
import { ensureFontLoaded } from '@/design-system/tokens/fonts'
import { coverColor } from '@/lib/image-color'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { PeekPencil } from '../calendar/ItemPencil'

/** Carrega as letras das lombadas (ficam guardadas junto com o app). */
export function useSpineFonts() {
  useEffect(() => {
    for (const f of SPINE_FONTS) void ensureFontLoaded(f.id)
  }, [])
}

/** A cor da capa, para a lombada sem cor escolhida (null quando a imagem não deixa ler). */
export function useCoverColor(cover: string | null | undefined) {
  const url = usePhotoUrl(cover)
  return useQuery({ queryKey: ['cover-color', cover ?? ''], enabled: !!url, staleTime: Infinity, gcTime: 60 * 60 * 1000, queryFn: () => coverColor(url!) }).data ?? null
}

/** A lombada desenhada (ou a foto da lombada), do tamanho de verdade. */
export function SpineFace({ book, w, h, lying = false }: { book: Book; w: number; h: number; lying?: boolean }) {
  const fromCover = useCoverColor(book.spine.color ? null : book.cover)
  const look = spineLook(book.spine.color || !fromCover ? book : { ...book, spine: { ...book.spine, color: fromCover } })
  const ink = book.spine.ink ?? (book.spine.color || fromCover ? (isLight(look.color) ? '#2b2233' : '#f6ecd8') : look.ink)
  const f = look.font
  const thin = (lying ? h : w) < 11
  // a letra cabe no espaço do nome: entre as nervuras do couro, ou a lombada menos a autora e o selo
  const room = lying ? w * 0.6 : look.finish === 'hard' ? h * 0.44 : h - 62
  const wide = 'upper' in f && f.upper ? 0.95 : 0.6
  const size = Math.max(6, Math.min(16, (lying ? h : w) * 0.52, room / (Math.max(8, book.title.length + 1) * wide)))
  const style = {
    '--spine': look.color,
    '--ink': ink,
    fontFamily: f.family,
    fontWeight: f.weight,
    fontStyle: 'italic' in f && f.italic ? 'italic' : undefined,
    fontSize: `${size}px`,
    textTransform: 'upper' in f && f.upper ? 'uppercase' : undefined,
    letterSpacing: 'upper' in f && f.upper ? '0.08em' : undefined,
  } as React.CSSProperties
  if (book.spine.photo)
    return (
      <span className={cn('spine', lying && 'is-lying', 'has-photo')} style={style}>
        <Photo src={book.spine.photo} alt="" className="spine-photo" />
        <span className="spine-ao" />
      </span>
    )
  const gold = isLight(look.color) ? ink : '#efe2d8'
  const author = !thin && book.author ? <span className="spine-author">{book.author.split(',')[0]}</span> : null
  return (
    <span className={cn('spine', `is-${look.finish}`, `is-${look.style}`, lying && 'is-lying')} style={{ ...style, '--gold': gold } as React.CSSProperties}>
      {look.style === 'art' && <span className="spine-band" aria-hidden />}
      {look.finish === 'hard' && !thin && <span className="spine-ribs" aria-hidden />}
      {look.style === 'cl' && look.finish !== 'hard' && !thin && (
        <>
          <span className="spine-rule is-a" aria-hidden />
          <span className="spine-rule is-b" aria-hidden />
        </>
      )}
      {look.style === 'mod' ? author : null}
      <span className={cn('spine-title', look.finish === 'hard' && !thin && !isLight(look.color) && 'is-foil')}>{book.title}</span>
      {look.style !== 'mod' ? author : null}
      {!thin && (
        <span className="spine-pub" aria-hidden>
          {look.style === 'mod' ? '◆' : '❦'}
        </span>
      )}
      <span className="spine-tex" aria-hidden />
      <span className="spine-ao" />
    </span>
  )
}

/** Um livro em pé (ou inclinado) na prateleira: passar o mouse mostra o nome; tocar abre a página. */
export function ShelfBook({ book, lean, scale, maxH, onOpen }: { book: Book; lean: 0 | 1 | -1; scale: number; maxH: number; onOpen: (b: Book) => void }) {
  const d = bookDims(book)
  const w = Math.max(5, d.t * scale)
  const h = Math.min(maxH, d.h * scale)
  const slot = lean ? w + h * Math.sin((LEAN_DEG * Math.PI) / 180) : w
  return (
    <div className="shelf-slot" style={{ width: slot, height: h }}>
      <button
        type="button"
        className={cn('shelf-book', lean === 1 && 'lean-r', lean === -1 && 'lean-l')}
        style={{ width: w, height: h, '--deg': `${LEAN_DEG}deg` } as React.CSSProperties}
        onClick={() => onOpen(book)}
        aria-label={`${book.title}${book.author ? `, de ${book.author}` : ''}`}
      >
        <SpineFace book={book} w={w} h={h} />
        <span className="shelf-tip" aria-hidden>
          <b>{book.title}</b>
          {book.author && <span>{book.author}</span>}
        </span>
      </button>
      <PeekPencil tipo="livro" id={book.id} title={book.title} className="shelf-pencil" />
    </div>
  )
}

/** Pilha de livros deitados (o primeiro da lista fica embaixo). */
export function ShelfStack({ books, scale, maxH, onOpen }: { books: Book[]; scale: number; maxH: number; onOpen: (b: Book) => void }) {
  return (
    <div className="shelf-stack" role="group" aria-label={`Pilha com ${books.length} ${books.length === 1 ? 'livro' : 'livros'}`}>
      {[...books].reverse().map((b) => {
        const d = bookDims(b)
        const i = books.indexOf(b)
        const len = Math.min(maxH * 1.4, d.h * scale)
        const th = Math.max(5, d.t * scale)
        return (
          <div key={b.id} className="shelf-lie" style={{ marginLeft: (i % 2) * 6 }}>
            <button type="button" className="shelf-book is-lying" style={{ width: len, height: th }} onClick={() => onOpen(b)} aria-label={`${b.title}${b.author ? `, de ${b.author}` : ''}`}>
              <SpineFace book={b} w={len} h={th} lying />
              <span className="shelf-tip" aria-hidden>
                <b>{b.title}</b>
                {b.author && <span>{b.author}</span>}
              </span>
            </button>
            <PeekPencil tipo="livro" id={b.id} title={b.title} className="shelf-pencil" />
          </div>
        )
      })}
    </div>
  )
}

/** Os enfeites, desenhados em SVG (ou a foto dela). */
export function OrnamentArt({ item, w, h }: { item: ShelfItem; w: number; h: number }) {
  const kind = item.kind as ShelfOrnamentKind
  if (kind === 'foto')
    return (
      <span className="shelf-photo" style={{ width: w, height: h }}>
        <Photo src={item.image} alt="" />
      </span>
    )
  const art: Record<Exclude<ShelfOrnamentKind, 'foto'>, React.ReactNode> = {
    vaso: (
      <svg viewBox="0 0 64 128" width={w} height={h} aria-hidden>
        <defs>
          <linearGradient id="vaso-g" x1="0" x2="1">
            <stop offset="0" stopColor="#8f78a6" />
            <stop offset=".42" stopColor="#f3ecf8" />
            <stop offset=".62" stopColor="#d8cbe6" />
            <stop offset="1" stopColor="#7d6595" />
          </linearGradient>
        </defs>
        <path d="M32 70 C30 55 22 48 14 44 M32 70 C34 52 44 44 52 40 M32 70 L32 40" stroke="#4a6b3e" strokeWidth="2" fill="none" />
        <ellipse cx="18" cy="56" rx="7" ry="3" fill="#6f9460" transform="rotate(-30 18 56)" />
        <ellipse cx="46" cy="54" rx="7" ry="3" fill="#6f9460" transform="rotate(30 46 54)" />
        {[
          [14, 40, '#f0a0bd', '#c95f86'],
          [32, 32, '#fbd3e1', '#e28aab'],
          [52, 36, '#f4b3cb', '#d9789d'],
          [24, 48, '#fff3f7', '#e9b9cb'],
          [42, 46, '#e98fb2', '#b84a76'],
        ].map(([x, y, a, b], i) => (
          <g key={i}>
            <circle cx={x as number} cy={y as number} r="8" fill={b as string} />
            <circle cx={(x as number) - 1.5} cy={(y as number) - 1.5} r="5" fill={a as string} />
            <circle cx={x as number} cy={y as number} r="1.6" fill="#f7d77a" />
          </g>
        ))}
        <path d="M20 68 h24 l-2 6 c6 10 8 24 6 40 c-1 7-6 12-16 12 s-15-5-16-12 c-2-16 0-30 6-40z" fill="url(#vaso-g)" />
        <ellipse cx="32" cy="68" rx="12" ry="2.5" fill="#6d5a82" opacity=".5" />
      </svg>
    ),
    vela: (
      <svg viewBox="0 0 40 100" width={w} height={h} aria-hidden className="shelf-candle">
        <defs>
          <radialGradient id="vela-f" cx=".5" cy=".7" r=".6">
            <stop offset="0" stopColor="#fffbe0" />
            <stop offset=".55" stopColor="#f7c04f" />
            <stop offset="1" stopColor="#e07a1f" />
          </radialGradient>
          <linearGradient id="vela-c" x1="0" x2="1">
            <stop offset="0" stopColor="#d9c8ab" />
            <stop offset=".4" stopColor="#fff8ec" />
            <stop offset=".7" stopColor="#efe2cc" />
            <stop offset="1" stopColor="#cdb995" />
          </linearGradient>
        </defs>
        <circle cx="20" cy="16" r="14" fill="#f7c04f" opacity=".18" className="shelf-glow" />
        <path className="shelf-flame" d="M20 4 C25 12 25 19 20 22 C15 19 15 12 20 4z" fill="url(#vela-f)" />
        <rect x="19.2" y="21" width="1.6" height="5" fill="#3a2a1d" />
        <rect x="6" y="26" width="28" height="70" rx="3" fill="url(#vela-c)" />
        <path d="M6 30 c4 3 6-1 9 2 s5 6 8 1 s7-2 11 0" stroke="#fffaf0" strokeWidth="2" fill="none" opacity=".8" />
        <rect x="4" y="94" width="32" height="5" rx="2" fill="#b08d57" />
      </svg>
    ),
    cristais: (
      <svg viewBox="0 0 46 62" width={w} height={h} aria-hidden>
        <defs>
          <linearGradient id="cr-a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fbf3ff" />
            <stop offset=".4" stopColor="#c9a6e4" />
            <stop offset=".75" stopColor="#8e62b3" />
            <stop offset="1" stopColor="#e6d2f6" />
          </linearGradient>
          <linearGradient id="cr-b" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff4f8" />
            <stop offset=".45" stopColor="#e9a7c6" />
            <stop offset="1" stopColor="#b45f8c" />
          </linearGradient>
        </defs>
        <polygon points="14,0 25,16 22,62 6,62 3,16" fill="url(#cr-a)" />
        <polygon points="14,0 14,62 6,62 3,16" fill="#fff" opacity=".18" />
        <polygon points="34,24 43,34 41,62 28,62 26,34" fill="url(#cr-b)" />
        <polygon points="34,24 34,62 28,62 26,34" fill="#fff" opacity=".2" />
      </svg>
    ),
    planta: (
      <svg viewBox="0 0 60 92" width={w} height={h} aria-hidden>
        <defs>
          <linearGradient id="pl-v" x1="0" x2="1">
            <stop offset="0" stopColor="#a5623c" />
            <stop offset=".45" stopColor="#d99268" />
            <stop offset="1" stopColor="#8f4f2e" />
          </linearGradient>
        </defs>
        {[
          [30, 50, 0],
          [30, 50, -38],
          [30, 50, 38],
          [30, 50, -70],
          [30, 50, 70],
        ].map(([x, y, r], i) => (
          <ellipse key={i} cx={x} cy={(y as number) - 18} rx="7" ry="20" fill={i ? '#6f9a62' : '#86b177'} transform={`rotate(${r} ${x} ${y})`} />
        ))}
        <path d="M12 52 h36 l-4 36 c0 2-2 4-4 4 h-20 c-2 0-4-2-4-4z" fill="url(#pl-v)" />
        <rect x="10" y="50" width="40" height="6" rx="2" fill="#b8714a" />
      </svg>
    ),
  }
  return art[kind] ?? art.vaso
}
