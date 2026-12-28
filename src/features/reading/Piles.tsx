import { useMemo, useState } from 'react'
import type { Book } from '@/domain/entities'
import { MONTHS_LONG, readingStats } from '@/domain/journal'
import { todayISO } from '@/lib/format'
import { SpineFace, useSpineFonts } from '../books/Spine'
import { PillSelect } from '../common/Toolbar'
import type { useReadingData } from './data'

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1)

/** Uma estante de verdade: os livros em pé, do tamanho de cada um, com a lombada; a prateleira de baixo só aparece quando enche a de cima. */
function Shelf({ title, books, picker, onOpen, empty }: { title: string; books: Book[]; picker: React.ReactNode; onOpen: (b: Book) => void; empty: string }) {
  const pages = books.reduce((n, b) => n + (b.pages ?? 0), 0)
  return (
    <section className="card est" aria-label={title}>
      <header>
        <h2>{title}</h2>
        {picker}
      </header>
      {books.length ? (
        <>
          <div className="est-books">
            {books.map((b, i) => {
              const w = Math.max(26, Math.min(46, Math.round((b.pages ?? 300) / 9)))
              const h = 128 + ((b.title.length * 7 + (b.pages ?? 300)) % 6) * 6
              return (
                <button key={`${b.id}-${i}`} type="button" className="est-b" style={{ width: w, height: h, '--h': `${h}px` } as React.CSSProperties} onClick={() => onOpen(b)} aria-label={`Abrir ${b.title}`} title={b.title}>
                  <SpineFace book={b} w={w} h={h} />
                </button>
              )
            })}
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

/** A estante do mês e a do ano (28/12): os livros terminados, com o mês e o ano escolhidos em cada bloco. */
export function Piles({ d, onOpen }: { d: ReturnType<typeof useReadingData>; onOpen: (b: Book) => void }) {
  useSpineFonts()
  const today = todayISO()
  const [month, setMonth] = useState(today.slice(0, 7))
  const [year, setYear] = useState(today.slice(0, 4))
  const done = useMemo(() => {
    const by = new Map(d.books.map((b) => [b.id, b]))
    return [...readingStats(d.books, d.entries, {}).finishedBooks].sort((a, b) => a.date.localeCompare(b.date)).flatMap((r) => (by.has(r.bookId) ? [{ date: r.date, book: by.get(r.bookId)! }] : []))
  }, [d.books, d.entries])
  const months = [...new Set([today.slice(0, 7), ...done.map((x) => x.date.slice(0, 7))])].sort().reverse()
  const years = [...new Set([today.slice(0, 4), ...done.map((x) => x.date.slice(0, 4))])].sort().reverse()
  const name = (m: string) => `${cap(MONTHS_LONG[Number(m.slice(5)) - 1]!)}${m.slice(0, 4) === today.slice(0, 4) ? '' : ` de ${m.slice(0, 4)}`}`
  const inP = (p: string) => done.filter((x) => x.date.startsWith(p)).map((x) => x.book)
  return (
    <div className="piles">
      <Shelf title="Estante do mês" books={inP(month)} onOpen={onOpen} empty="Nenhum livro terminado neste mês." picker={<PillSelect label="Mês" value={month} onChange={setMonth} options={months.map((m) => ({ value: m, label: name(m) }))} />} />
      <Shelf title="Estante do ano" books={inP(year)} onOpen={onOpen} empty="Nenhum livro terminado neste ano." picker={<PillSelect label="Ano" value={year} onChange={setYear} options={years.map((y) => ({ value: y, label: y }))} />} />
    </div>
  )
}
