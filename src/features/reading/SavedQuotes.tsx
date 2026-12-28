import { useState } from 'react'
import type { Book } from '@/domain/entities'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { HardBook } from '../books/HardBook'
import { dayIndex } from '../watch/WatchPage'
import { quotesOf, type useReadingData } from './data'

/** Citações guardadas (saíram da Biblioteca em 28/12): uma frase de cada vez, grande; a do dia primeiro, e “ver outra” passa para a próxima. */
export function SavedQuotes({ d, onOpen }: { d: ReturnType<typeof useReadingData>; onOpen: (b: Book) => void }) {
  const [step, setStep] = useState(0)
  const quotes = d.books.flatMap((b) => quotesOf(b, d.byBook.get(b.id) ?? []).filter((q) => q.text.trim()).map((q) => ({ b, q })))
  const cur = quotes[(dayIndex(todayISO(), quotes.length) + step) % quotes.length]
  return (
    <section className="card est" aria-label="Citações guardadas">
      <header>
        <h2>Citações guardadas</h2>
        {quotes.length > 1 && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStep((n) => n + 1)}>
            Ver outra frase
          </button>
        )}
      </header>
      {cur ? (
        <div className="big-quote">
          <button type="button" className="bq-cover" onClick={() => onOpen(cur.b)} aria-label={`Abrir ${cur.b.title}`}>
            <HardBook book={cur.b} />
          </button>
          <div>
            <p>{cur.b.title}</p>
            <blockquote className={cn(cur.q.text.length > 160 && 'is-long')}>“{cur.q.text}”</blockquote>
            {cur.q.page && <p>página {cur.q.page}</p>}
          </div>
        </div>
      ) : (
        <p className="m-0 text-sm text-muted">As frases que você guardar em cada livro aparecem aqui.</p>
      )}
    </section>
  )
}
