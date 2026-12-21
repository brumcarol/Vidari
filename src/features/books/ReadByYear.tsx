import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useUpdate } from '@/data/hooks'
import type { Book } from '@/domain/entities'
import { finishedReads, readsYear } from '@/domain/books'
import { todayISO } from '@/lib/format'
import { Poster } from '../watch/parts'

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MONTHS_FULL = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/**
 * Biblioteca › “Lidos por ano”: as barras dos 12 meses com quantos livros ela terminou em cada (pela data de conclusão),
 * as setinhas para outros anos e, tocando num mês, só os livros dele (capa, início → conclusão e quantos dias levou).
 * Releituras (das “Vezes que li”) entram marcadas. Livros lidos sem data ficam no cantinho “Sem data”.
 */
export function ReadByYear({ books, onOpen }: { books: Book[]; onOpen: (b: Book) => void }) {
  const { reads, noDate } = useMemo(() => finishedReads(books), [books])
  const nowYear = Number(todayISO().slice(0, 4))
  const [year, setYear] = useState(() => (reads.length ? Math.max(...reads.map((r) => Number(r.date.slice(0, 4)))) : nowYear))
  const [month, setMonth] = useState<number | null>(null)
  const y = useMemo(() => readsYear(reads, year), [reads, year])
  const max = Math.max(1, ...y.counts)
  const first = y.years[0] ?? year
  const last = Math.max(nowYear, y.years[y.years.length - 1] ?? year)
  const list = month == null ? y.list : y.months[month]!
  const go = (d: number) => (setYear((v) => v + d), setMonth(null))

  return (
    <div className="rby">
      <section className="card rby-top" aria-label={`Lidos em ${year}`}>
        <div className="rby-head">
          <button type="button" className="icon-btn" aria-label="Ano anterior" disabled={year <= first} onClick={() => go(-1)}>
            <ChevronLeft aria-hidden />
          </button>
          <h2 className="rby-year">{year}</h2>
          <button type="button" className="icon-btn" aria-label="Próximo ano" disabled={year >= last} onClick={() => go(1)}>
            <ChevronRight aria-hidden />
          </button>
          <p className="rby-sum">
            {y.total ? (
              <>
                <b>
                  {y.total} {y.total === 1 ? 'livro lido' : 'livros lidos'}
                </b>{' '}
                · média {y.perMonth.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} por mês
                {y.best != null && ` · mês com mais: ${MONTHS_FULL[y.best]} (${y.counts[y.best]})`}
              </>
            ) : (
              'Nenhum livro terminado neste ano.'
            )}
          </p>
        </div>
        <div className="rby-bars" role="group" aria-label="Livros terminados por mês">
          {y.counts.map((n, m) => (
            <button key={m} type="button" className="rby-bar" aria-pressed={month === m} aria-label={`${MONTHS_FULL[m]}: ${n} ${n === 1 ? 'livro' : 'livros'}`} title={`${MONTHS_FULL[m]}: ${n} ${n === 1 ? 'livro' : 'livros'}`} disabled={!n} onClick={() => setMonth(month === m ? null : m)}>
              <span className="rby-n">{n || ''}</span>
              <span className="rby-col">
                <i style={{ height: `${(n / max) * 100}%` }} />
              </span>
              <span className="rby-m">{MONTHS[m]}</span>
            </button>
          ))}
        </div>
      </section>

      {y.total > 0 && (
        <section className="flex flex-col gap-2" aria-label={month == null ? `Todos de ${year}` : `${MONTHS_FULL[month]} de ${year}`}>
          <div className="flex flex-wrap items-baseline gap-2">
            <h3 className="m-0 font-display text-lg font-semibold first-letter:uppercase">{month == null ? `Todos de ${year}` : `${MONTHS_FULL[month]} de ${year}`}</h3>
            <span className="text-sm text-muted">
              {list.length} {list.length === 1 ? 'livro' : 'livros'}
            </span>
            {month != null && (
              <button type="button" className="link-btn" onClick={() => setMonth(null)}>
                ver o ano todo
              </button>
            )}
          </div>
          <ul className="rby-list">
            {[...list].reverse().map((r) => (
              <li key={r.key}>
                <button type="button" className="rby-item" onClick={() => onOpen(r.book)}>
                  <Poster src={r.book.cover} title={r.book.title} className="poster-sm" />
                  <span className="rby-info">
                    <b className="line-clamp-2">{r.book.title}</b>
                    {r.book.author && <small className="line-clamp-1">{r.book.author}</small>}
                    <small>
                      {r.startedOn ? `${dm(r.startedOn)} → ${dm(r.date)}` : `terminei ${dm(r.date)}`}
                      {r.days ? ` · ${r.days} ${r.days === 1 ? 'dia' : 'dias'}` : ''}
                    </small>
                    {r.reread && <span className="rby-tag">releitura</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {noDate.length > 0 && <NoDate books={noDate} onOpen={onOpen} />}
    </div>
  )
}

/** Os lidos sem data de conclusão: um botão para pôr a data (assim nada fica de fora sem ela saber). */
function NoDate({ books, onOpen }: { books: Book[]; onOpen: (b: Book) => void }) {
  const update = useUpdate('books')
  const [editing, setEditing] = useState<string | null>(null)
  return (
    <section className="card rby-nodate" aria-label="Sem data">
      <h3 className="m-0 text-base font-semibold">Sem data</h3>
      <p className="m-0 text-sm text-muted">Livros marcados como lidos sem a data de conclusão. Ponha a data para eles entrarem no ano certo.</p>
      <ul className="rby-nodate-list">
        {books.map((b) => (
          <li key={b.id}>
            <button type="button" className="pend-title text-left" onClick={() => onOpen(b)}>
              {b.title}
            </button>
            {editing === b.id ? (
              <input
                type="date"
                className="input input-sm"
                aria-label={`Data em que terminei ${b.title}`}
                autoFocus
                max={todayISO()}
                onChange={(e) => {
                  if (!e.target.value) return
                  update.mutate({ id: b.id, patch: { finishedOn: e.target.value } })
                  setEditing(null)
                }}
                onBlur={() => setEditing(null)}
              />
            ) : (
              <button type="button" className="link-btn" onClick={() => setEditing(b.id)}>
                Pôr a data
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
