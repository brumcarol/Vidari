import { useMemo, useState, type CSSProperties } from 'react'
import type { Book } from '@/domain/entities'
import { inPeriod, isAllTime, MONTHS_LONG, MONTHS_SHORT, periodLabel, periodMonths, readingStats, type PeriodSel } from '@/domain/journal'
import { todayISO } from '@/lib/format'
import { PeriodPicker } from '../common/PeriodPicker'
import { timelineOf, type useReadingData } from './data'
import { hm, longDate, TimelineCard } from './BookArea'

type D = ReturnType<typeof useReadingData>

/** Diário de leitura: a linha do tempo de todos os livros e os números por período. */
export function AllTimeline({ books, d, period, onOpen }: { books: Book[]; d: D; period: PeriodSel; onOpen: (b: Book) => void }) {
  const items = useMemo(() => books.flatMap((b) => timelineOf(b, d.byBook.get(b.id) ?? [])).filter((it) => inPeriod(it.date, period)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 300), [books, d, period])
  if (!items.length) return <p className="card m-0 p-4 text-sm text-muted">Nada neste período ainda.</p>
  return (
    <ol className="rd-tl" aria-label="Linha do tempo de todas as leituras">
      {items.map((it, i) => (
        <TimelineCard key={`${it.kind}-${it.book.id}-${i}`} it={it} onBook={() => onOpen(it.book)} />
      ))}
    </ol>
  )
}

export function Stats({ d, books, period, years, onOpen }: { d: D; books: Book[]; period: PeriodSel; years: string[]; onOpen: (b: Book) => void }) {
  const ids = new Set(books.map((b) => b.id))
  const ents = d.entries.filter((e) => ids.has(e.bookId))
  const s = readingStats(books, ents, period)
  const months = periodMonths(period, years.slice(0, 1)).slice(-24)
  const vals = months.map((m) => s.perMonth[m] ?? 0)
  const top = Math.max(1, ...vals)
  const [a, setA] = useState<PeriodSel>({ [String(Number(todayISO().slice(0, 4)) - 1)]: [] })
  const [b, setB] = useState<PeriodSel>({ [todayISO().slice(0, 4)]: [] })
  const sa = readingStats(books, ents, a)
  const sb = readingStats(books, ents, b)
  const byId = new Map(d.books.map((x) => [x.id, x]))
  const rows: [string, (x: typeof sa) => string | number][] = [
    ['Livros começados', (x) => x.started],
    ['Livros terminados', (x) => x.finished],
    ['Páginas lidas', (x) => x.pages],
    ['Dias com leitura', (x) => x.days],
    ['Tempo de leitura', (x) => (x.minutes ? hm(x.minutes) : '—')],
    ['Releituras', (x) => x.rereads],
    ['Frases guardadas', (x) => x.quotes],
  ]
  return (
    <div className="flex flex-col gap-5">
      <p className="m-0 text-sm text-muted">{isAllTime(period) ? 'Todo o histórico.' : `Período: ${periodLabel(period)}.`} As páginas contam pelos registros (de uma página até outra).</p>
      <div className="jn-tiles">
        <div className="jn-tile is-hl">
          <b>{s.finished}</b>
          <small>livros terminados</small>
        </div>
        <div className="jn-tile">
          <b>{s.started}</b>
          <small>leituras começadas</small>
        </div>
        <div className="jn-tile">
          <b>{s.pages}</b>
          <small>páginas lidas</small>
        </div>
        <div className="jn-tile">
          <b>{s.days}</b>
          <small>dias com leitura</small>
        </div>
        <div className="jn-tile">
          <b>{s.minutes ? hm(s.minutes) : '—'}</b>
          <small>tempo de leitura</small>
        </div>
        <div className="jn-tile">
          <b>{s.rereads}</b>
          <small>releituras</small>
        </div>
      </div>
      <div className="jn-retro-grid">
        <section className="card jn-side" aria-label="Páginas por mês">
          <h3 className="jn-h3">Páginas por mês</h3>
          <div className="jn-cols" role="img" aria-label={months.map((m, i) => `${MONTHS_SHORT[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}: ${vals[i]}`).join(', ')}>
            {months.map((m, i) => (
              <div key={m} title={`${MONTHS_LONG[Number(m.slice(5)) - 1]} de ${m.slice(0, 4)}: ${vals[i]} páginas`}>
                <small>{vals[i] || ''}</small>
                <i style={{ height: `${(vals[i]! / top) * 100}%` }} />
                <span>{MONTHS_SHORT[Number(m.slice(5)) - 1]}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="card jn-side" aria-label="Livros terminados no período">
          <h3 className="jn-h3">Terminados no período</h3>
          {s.finishedBooks.length ? (
            <ul className="rd-done">
              {[...s.finishedBooks].sort((x, y) => y.date.localeCompare(x.date)).map((r) => {
                const bk = byId.get(r.bookId)
                return bk ? (
                  <li key={`${r.bookId}-${r.date}`}>
                    <button type="button" onClick={() => onOpen(bk)}>
                      <b>{bk.title}</b>
                      <small>
                        {longDate(r.date)}
                        {r.n > 1 ? ` · ${r.n}ª leitura` : ''}
                      </small>
                    </button>
                  </li>
                ) : null
              })}
            </ul>
          ) : (
            <p className="m-0 text-sm text-muted">Nenhum livro terminado neste período.</p>
          )}
        </section>
      </div>
      <section className="card jn-side" aria-label="Comparar períodos">
        <h3 className="jn-h3">Comparar</h3>
        <p className="m-0 text-sm text-muted">Meses do mesmo ano, dezembro de um ano e de outro, dois anos inteiros… cada lado com o seu período.</p>
        <div className="flex flex-wrap gap-2">
          <PeriodPicker label="Período A" value={a} onChange={setA} years={years} />
          <PeriodPicker label="Período B" value={b} onChange={setB} years={years} />
        </div>
        <table className="jn-cmp">
          <caption className="sr-only">Comparação entre dois períodos</caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">O quê</span>
              </th>
              <th scope="col">A · {periodLabel(a)}</th>
              <th scope="col">B · {periodLabel(b)}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([k, f]) => {
              const x = f(sa)
              const y = f(sb)
              const nx = typeof x === 'number' ? x : 0
              const ny = typeof y === 'number' ? y : 0
              return (
                <tr key={k}>
                  <th scope="row">{k}</th>
                  <td>
                    {typeof x === 'number' && <span className="jn-cmp-bar is-a" style={{ width: `${(nx / Math.max(1, nx, ny)) * 100}%` } as CSSProperties} aria-hidden />}
                    <b>{x}</b>
                  </td>
                  <td>
                    {typeof y === 'number' && <span className="jn-cmp-bar is-b" style={{ width: `${(ny / Math.max(1, nx, ny)) * 100}%` } as CSSProperties} aria-hidden />}
                    <b>{y}</b>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>
    </div>
  )
}
