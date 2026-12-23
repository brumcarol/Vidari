import { Check } from 'lucide-react'
import type { Book, Saga } from '@/domain/entities'
import { BOOK_STATUS_LABELS } from '@/domain/books'
import { cn } from '@/lib/cn'
import { usePeek } from '../item/peek'
import { Poster, Stars } from '../watch/parts'

export type ReadOrderRow = { saga: Saga; vols: Book[]; total: number; read: number }

/**
 * Sagas › Ordem de leitura (3.13): cada saga numa linha, com os livros em ordem (capa, número, nome e status),
 * o próximo a ler marcado e os volumes que ainda não estão na Biblioteca tracejados.
 */
export function ReadOrderView({ rows, onOpen }: { rows: ReadOrderRow[]; onOpen: (r: ReadOrderRow) => void }) {
  const peek = usePeek((s) => s.open)
  return (
    <div className="ro-list" aria-label="Sagas em ordem de leitura" role="list">
      {rows.map((r) => {
        const next = r.vols.find((b) => b.status === 'lendo') ?? r.vols.find((b) => b.status === 'quero') ?? null
        const missing = Math.max(0, Math.min(12, r.total - r.vols.length))
        const pct = r.total ? Math.round((r.read / r.total) * 100) : 0
        return (
          <section key={r.saga.id} role="listitem" className="ro-saga card" aria-label={r.saga.name}>
            <header className="ro-head">
              <button type="button" className="ro-title" onClick={() => onOpen(r)}>
                {r.saga.favorite ? '♥ ' : ''}
                {r.saga.name}
              </button>
              <span className="ro-sub">{[r.saga.author ?? r.vols.find((b) => b.author)?.author, `${r.read} de ${r.total} lidos`, `${pct}%`].filter(Boolean).join(' · ')}</span>
              <span className="ro-bar" aria-hidden>
                <span style={{ width: `${pct}%` }} />
              </span>
            </header>
            <ol className="ro-books" aria-label={`Livros de ${r.saga.name}, em ordem`}>
              {r.vols.map((b, i) => (
                <li key={b.id} className={cn('ro-book', `is-${b.status}`, b === next && 'is-next')}>
                  <button type="button" onClick={() => peek({ tipo: 'livro', id: b.id })} aria-label={`${b.seriesOrder ?? i + 1}. ${b.title}: ${b === next ? 'próximo' : BOOK_STATUS_LABELS[b.status]}`}>
                    <span className="ro-cover">
                      <Poster src={b.cover} title={b.title} />
                    </span>
                    <span className="ro-step">
                      <span className="ro-n">{b.status === 'lido' ? <Check aria-hidden /> : (b.seriesOrder ?? i + 1)}</span>
                    </span>
                    <span className="ro-name">{b.title}</span>
                    <span className="ro-state">{b === next ? (b.status === 'lendo' ? 'lendo agora' : 'próximo') : BOOK_STATUS_LABELS[b.status]}{b.status === 'lendo' && b.currentPage ? `, página ${b.currentPage}` : ''}</span>
                    {b.rating ? <Stars value={b.rating} className="stars-sm" /> : null}
                  </button>
                </li>
              ))}
              {Array.from({ length: missing }, (_, i) => (
                <li key={`falta-${i}`} className="ro-book is-missing" aria-label={`Volume ${r.vols.length + i + 1}: ainda não está na Biblioteca`}>
                  <span className="ro-cover" aria-hidden>
                    ?
                  </span>
                  <span className="ro-step">
                    <span className="ro-n">{r.vols.length + i + 1}</span>
                  </span>
                  <span className="ro-name">Volume {r.vols.length + i + 1}</span>
                  <span className="ro-state">ainda não está na Biblioteca</span>
                </li>
              ))}
            </ol>
          </section>
        )
      })}
    </div>
  )
}
