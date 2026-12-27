import { useMemo, useState, type CSSProperties } from 'react'
import type { Book } from '@/domain/entities'
import { spineLook } from '@/domain/books'
import { MONTHS_LONG, readingStats } from '@/domain/journal'
import { todayISO } from '@/lib/format'
import { useCoverColor } from '../books/Spine'
import { PillSelect } from '../common/Toolbar'
import type { useReadingData } from './data'

const MAX = 9
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1)

/** A lombada deitada: a cor é a da capa (ou a que ela escolheu), e livro com mais páginas é mais largo. */
function Lying({ b, onOpen }: { b: Book; onOpen: (b: Book) => void }) {
  const c = useCoverColor(b.cover) ?? b.spine.color ?? spineLook(b).color
  return (
    <button type="button" className="pile-b" style={{ '--c': c, width: `${Math.max(52, Math.min(92, 44 + (b.pages ?? 280) / 11))}%` } as CSSProperties} onClick={() => onOpen(b)} title={b.title} aria-label={`Abrir ${b.title} no Diário de leitura`}>
      {b.title}
    </button>
  )
}

function Pile({ title, books, picker, onOpen, empty }: { title: string; books: Book[]; picker: React.ReactNode; onOpen: (b: Book) => void; empty: string }) {
  const [all, setAll] = useState(false)
  const shown = all ? books : books.slice(0, MAX)
  const pages = books.reduce((n, b) => n + (b.pages ?? 0), 0)
  return (
    <section className="card pile" aria-label={title}>
      <header>
        <h2>{title}</h2>
        {picker}
      </header>
      {books.length ? (
        <>
          {books.length > MAX && (
            <button type="button" className="pile-more" onClick={() => setAll(!all)}>
              {all ? 'mostrar menos' : `e mais ${books.length - MAX}`}
            </button>
          )}
          <div className="pile-books">
            {shown.map((b, i) => (
              <Lying key={`${b.id}-${i}`} b={b} onOpen={onOpen} />
            ))}
            <i className="pile-shelf" aria-hidden />
          </div>
          <small>
            {books.length} {books.length === 1 ? 'livro' : 'livros'}
            {pages > 0 && `, ${pages.toLocaleString('pt-BR')} páginas`}
          </small>
        </>
      ) : (
        <p className="m-0 text-sm text-muted">{empty}</p>
      )}
    </section>
  )
}

/** A pilha do mês e a do ano (28/12): os livros terminados, com o mês e o ano escolhidos em cada bloco. */
export function Piles({ d, onOpen }: { d: ReturnType<typeof useReadingData>; onOpen: (b: Book) => void }) {
  const today = todayISO()
  const [month, setMonth] = useState(today.slice(0, 7))
  const [year, setYear] = useState(today.slice(0, 4))
  const done = useMemo(() => {
    const by = new Map(d.books.map((b) => [b.id, b]))
    return [...readingStats(d.books, d.entries, {}).finishedBooks].sort((a, b) => b.date.localeCompare(a.date)).flatMap((r) => (by.has(r.bookId) ? [{ date: r.date, book: by.get(r.bookId)! }] : []))
  }, [d.books, d.entries])
  const months = [...new Set([today.slice(0, 7), ...done.map((x) => x.date.slice(0, 7))])].sort().reverse()
  const years = [...new Set([today.slice(0, 4), ...done.map((x) => x.date.slice(0, 4))])].sort().reverse()
  const name = (m: string) => `${cap(MONTHS_LONG[Number(m.slice(5)) - 1]!)}${m.slice(0, 4) === today.slice(0, 4) ? '' : ` de ${m.slice(0, 4)}`}`
  const inP = (p: string) => done.filter((x) => x.date.startsWith(p)).map((x) => x.book)
  return (
    <div className="piles">
      <Pile title="Pilha do mês" books={inP(month)} onOpen={onOpen} empty="Nenhum livro terminado neste mês." picker={<PillSelect label="Mês" value={month} onChange={setMonth} options={months.map((m) => ({ value: m, label: name(m) }))} />} />
      <Pile title="Pilha do ano" books={inP(year)} onOpen={onOpen} empty="Nenhum livro terminado neste ano." picker={<PillSelect label="Ano" value={year} onChange={setYear} options={years.map((y) => ({ value: y, label: y }))} />} />
    </div>
  )
}
