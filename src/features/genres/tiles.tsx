import { familyIds, genreColor, subsOf } from '@/domain/genres'
import type { Book, Genre, Title } from '@/domain/entities'
import { cn } from '@/lib/cn'
import { usePeek } from '../item/peek'
import { Poster } from '../watch/parts'

export const subsLabel = (n: number) => (n === 0 ? 'sem subgêneros' : n === 1 ? '1 subgênero' : `${n} subgêneros`)

export type Cover = { src: string | null; title: string }
/** Três capas do gênero: primeiro as que têm imagem e as mais novas. */
export function coversOf(all: Genre[], g: Genre, titles: Title[], books: Book[]): Cover[] {
  const ids = familyIds(all, g.id)
  return [...titles.map((t) => ({ x: t, src: t.poster ?? null, done: t.status === 'finalizado' })), ...books.map((b) => ({ x: b, src: b.cover ?? null, done: b.status === 'lido' }))]
    .filter(({ x }) => !x.deletedAt && x.genreIds.some((i) => ids.has(i)))
    .sort((a, b) => Number(!!b.src) - Number(!!a.src) || Number(b.done) - Number(a.done) || b.x.updatedAt.localeCompare(a.x.updatedAt))
    .slice(0, 3)
    .map(({ x, src }) => ({ src, title: x.title }))
}

export function Fan({ covers }: { covers: Cover[] }) {
  if (!covers.length) return null
  return (
    <span className="gx-fan" aria-hidden>
      {covers.map((c, i) => (
        <Poster key={i} src={c.src} title={c.title} />
      ))}
    </span>
  )
}

/** Os blocos coloridos dos gêneros (23/12): os do mapa da página Gêneros, menores (`mini`) quando ficam dentro de um bloco. */
export function GenreTiles({ all, rows, titles, books, count, label, mini }: { all: Genre[]; rows: { g: Genre; n: number }[]; titles: Title[]; books: Book[]; count: (n: number) => string; label?: string; mini?: boolean }) {
  const peek = usePeek((x) => x.open)
  return (
    <ol className={cn('gx-map', `is-n${rows.length}`, mini && 'is-mini')} aria-label={label}>
      {rows.map(({ g, n }, i) => (
        <li key={g.id} style={{ '--c': genreColor(all, g) } as React.CSSProperties}>
          <button type="button" onClick={() => peek({ tipo: 'genero', id: g.id })}>
            <b>{g.name}</b>
            <small>{count(n)}</small>
            <small>{subsLabel(subsOf(all, g.id).length)}</small>
            {i < (mini ? 1 : 3) && <Fan covers={coversOf(all, g, titles, books)} />}
          </button>
        </li>
      ))}
    </ol>
  )
}
