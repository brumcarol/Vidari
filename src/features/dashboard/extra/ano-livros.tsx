import { useCollection } from '@/data/hooks'
import { readingYear } from '@/domain/books'
import { fmtRating } from '@/domain/watch'
import { todayISO } from '@/lib/format'
import { XCard } from './shared'

function YearGrid({ cells }: { cells: { n: string; label: string }[] }) {
  return (
    <div className="xb-year">
      {cells.map((c) => (
        <div key={c.label}>
          <b>{c.n}</b>
          <small>{c.label}</small>
        </div>
      ))}
    </div>
  )
}

/** Meu ano em livros: lidos, páginas, nota média e os que estão em leitura. */
export function MeuAnoLeitura() {
  const year = todayISO().slice(0, 4)
  const books = useCollection('books').data ?? []
  const s = readingYear(books, year)
  const reading = books.filter((b) => b.status === 'lendo').length
  return (
    <XCard page="biblioteca" title={`Meu ano · ${year}`}>
      <YearGrid
        cells={[
          { n: String(s.lidos), label: s.lidos === 1 ? 'livro lido' : 'livros lidos' },
          { n: s.paginas.toLocaleString('pt-BR'), label: 'páginas' },
          { n: s.media != null ? fmtRating(s.media) : '—', label: 'nota média' },
          { n: String(reading), label: 'lendo agora' },
        ]}
      />
    </XCard>
  )
}
