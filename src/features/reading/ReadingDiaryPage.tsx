import { useMemo, useState, type CSSProperties } from 'react'
import { useNavigate, useRouterState, useSearch } from '@tanstack/react-router'
import { BookOpenText, CalendarRange, ChartColumn, LibraryBig, Plus, Star } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import type { Book } from '@/domain/entities'
import { readingPct } from '@/domain/books'
import { inPeriod, isAllTime, MONTHS_LONG, MONTHS_SHORT, periodLabel, periodMonths, periodYears, readingPoints, readingStats, type PeriodSel } from '@/domain/journal'
import { todayISO } from '@/lib/format'
import { Dialog } from '@/design-system/components'
import { PageHeader } from '../common/PageHeader'
import { PeriodPicker } from '../common/PeriodPicker'
import { usePageViews, ViewsMenu, ViewTabs, type ViewOption } from '../common/PageViews'
import { HardBook } from '../books/HardBook'
import { EntryDialog, type EntryTarget } from '../books/ReadingDiary'
import { ReviewsHub } from '../reviews/ReviewsHub'
import { activityDates, timelineOf, useReadingData } from './data'
import { BookArea, hm, longDate, TimelineCard } from './BookArea'
import type { ReadingPart, ReadingSearch } from './search'
import { useUpdate } from '@/data/hooks'

type V = 'reading' | 'books' | 'timeline' | 'stats' | 'reviews'
const OPTIONS: ViewOption<V>[] = [
  { id: 'reading', label: 'Lendo agora', icon: BookOpenText },
  { id: 'books', label: 'Livros', icon: LibraryBig },
  { id: 'timeline', label: 'Linha do tempo', icon: CalendarRange },
  { id: 'stats', label: 'Estatísticas', icon: ChartColumn },
  { id: 'reviews', label: 'Avaliações', icon: Star },
]
const ALL: V[] = OPTIONS.map((o) => o.id)
const PART_OF: Record<ReadingPart, V> = { lendo: 'reading', livros: 'books', linha: 'timeline', stats: 'stats', avaliacoes: 'reviews' }
const PART_BY: Record<V, ReadingPart> = { reading: 'lendo', books: 'livros', timeline: 'linha', stats: 'stats', reviews: 'avaliacoes' }
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/**
 * Diário de leitura (22/12): a mesma página em Palavras e em Biblioteca (antiga Avaliações dos livros).
 * Os livros, as frases, os registros e as avaliações são os da Biblioteca: nada é copiado.
 * As abas ficam guardadas numa chave só, então a ordem que ela escolher vale nos dois lugares.
 */
export function ReadingDiaryPage() {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const pageKey = path.startsWith('/palavras') ? 'diario-leitura' : 'biblioteca-avaliacoes'
  const page = pageByKey(pageKey)!
  const search = useSearch({ strict: false }) as ReadingSearch
  const navigate = useNavigate()
  const d = useReadingData()
  const go = (patch: Partial<ReadingSearch>) => void navigate({ to: page.path as never, search: ((s: ReadingSearch) => ({ ...s, ...patch })) as never })
  const book = search.livro ? d.books.find((b) => b.id === search.livro) : undefined
  if (book)
    return (
      <>
        <PageHeader page={{ ...page, label: book.title }} />
        <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
          <BookArea book={book} entries={d.byBook.get(book.id) ?? []} onBack={() => go({ livro: undefined })} />
        </div>
      </>
    )
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <Main d={d} search={search} go={go} />
      </div>
    </>
  )
}

type D = ReturnType<typeof useReadingData>

function Main({ d, search, go }: { d: D; search: ReadingSearch; go: (p: Partial<ReadingSearch>) => void }) {
  const today = todayISO()
  const views = usePageViews<V>('diario-leitura', 'books', OPTIONS, ALL)
  const wanted = search.parte ? PART_OF[search.parte] : null
  const cur = wanted && views.enabled.includes(wanted) ? wanted : views.enabled[0]!
  const [q, setQ] = useState('')
  const [period, setPeriod] = useState<PeriodSel>({})
  const [picking, setPicking] = useState(false)
  const [target, setTarget] = useState<{ book: Book; t: EntryTarget } | null>(null)
  const years = periodYears(d.entries.map((e) => e.date).concat(d.books.flatMap((b) => [b.startedOn, b.finishedOn].filter((x): x is string => !!x))), today)
  const match = (b: Book) => (!q.trim() || fold(`${b.title} ${b.author ?? ''} ${b.seriesName ?? ''}`).includes(fold(q.trim()))) && (isAllTime(period) || activityDates(b, d.byBook.get(b.id) ?? []).some((x) => inPeriod(x, period)))
  const books = d.diaryBooks.filter(match)
  const open = (b: Book) => go({ livro: b.id })
  const reading = d.books.filter((b) => b.status === 'lendo' && match(b))
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <ViewTabs options={OPTIONS} enabled={views.enabled} value={cur} onChange={(v) => go({ parte: PART_BY[v] })} label="Partes do Diário de leitura" />
        <ViewsMenu pageLabel="Diário de leitura" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
      </div>
      {cur !== 'reviews' && (
        <div className="filter-bar" role="group" aria-label="Buscar e filtrar">
          <input type="search" className="input input-sm jn-search" placeholder="Buscar livro, autora ou saga" aria-label="Buscar livro, autora ou saga" value={q} onChange={(e) => setQ(e.target.value)} />
          <PeriodPicker value={period} onChange={setPeriod} years={years} />
          <span className="flex-1" />
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setPicking(true)}>
            <Plus className="h-4 w-4" aria-hidden /> Registro de leitura
          </button>
        </div>
      )}
      {cur === 'reading' && <ReadingNow books={reading} d={d} onOpen={open} onAdd={(b) => setTarget({ book: b, t: { entry: null } })} />}
      {cur === 'books' && <BookGrid books={books} d={d} onOpen={open} />}
      {cur === 'timeline' && <AllTimeline books={books} d={d} period={period} onOpen={open} />}
      {cur === 'stats' && <Stats d={d} books={books} period={period} years={years} onOpen={open} />}
      {cur === 'reviews' && <ReviewsHub scope={['livro', 'saga']} emptyPending="Nada pendente. Quando você marcar um livro como Lido, ou terminar todos os livros de uma saga, ele aparece aqui pedindo a avaliação." />}
      {picking && <PickBook d={d} onClose={() => setPicking(false)} onPick={(b) => (setPicking(false), setTarget({ book: b, t: { entry: null } }))} />}
      {target && <EntryFor book={target.book} d={d} t={target.t} onClose={() => setTarget(null)} />}
    </>
  )
}

function EntryFor({ book, d, t, onClose }: { book: Book; d: D; t: EntryTarget; onClose: () => void }) {
  const update = useUpdate('books')
  const live = d.books.find((b) => b.id === book.id) ?? book
  return <EntryDialog book={live} entries={d.byBook.get(book.id) ?? []} target={t} patch={(p) => update.mutate({ id: book.id, patch: p })} onClose={onClose} />
}

function PickBook({ d, onClose, onPick }: { d: D; onClose: () => void; onPick: (b: Book) => void }) {
  const [q, setQ] = useState('')
  const order = { lendo: 0, quero: 1, lido: 2, abandonado: 3 } as Record<string, number>
  const list = [...d.books].filter((b) => !q.trim() || fold(`${b.title} ${b.author ?? ''}`).includes(fold(q.trim()))).sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9) || a.title.localeCompare(b.title, 'pt-BR')).slice(0, 40)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Registro de leitura" description="De qual livro? (os que você está lendo vêm primeiro)">
      <input type="search" className="input" autoFocus placeholder="Buscar livro" aria-label="Buscar livro" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="rd-pick">
        {list.map((b) => (
          <li key={b.id}>
            <button type="button" onClick={() => onPick(b)}>
              <b>{b.title}</b>
              <small>{[b.author, b.status === 'lendo' ? 'lendo' : b.status === 'lido' ? 'lido' : null].filter(Boolean).join(' · ')}</small>
            </button>
          </li>
        ))}
        {!list.length && <li className="text-sm text-muted">Nenhum livro. Cadastre em Biblioteca › Livros.</li>}
      </ul>
    </Dialog>
  )
}

function ReadingNow({ books, d, onOpen, onAdd }: { books: Book[]; d: D; onOpen: (b: Book) => void; onAdd: (b: Book) => void }) {
  if (!books.length) return <p className="card m-0 p-4 text-sm text-muted">Nenhum livro em andamento. Quando você marcar um livro como “Lendo”, ele aparece aqui.</p>
  return (
    <div className="rd-now-list">
      {books.map((b) => {
        const ents = d.byBook.get(b.id) ?? []
        const last = [...ents].sort((x, y) => y.date.localeCompare(x.date))[0]
        const pct = readingPct(b)
        const pts = readingPoints(b, ents)
        return (
          <section key={b.id} className="card rd-now" aria-label={`Lendo agora: ${b.title}`}>
            <button type="button" className="rd-now-cover" onClick={() => onOpen(b)} aria-label={`Abrir ${b.title} no Diário de leitura`}>
              <HardBook book={b} />
            </button>
            <div className="rd-now-text">
              <span className="jn-kicker">LENDO AGORA</span>
              <h2 className="rd-now-title">{b.title}</h2>
              <p className="m-0 text-sm text-muted">{[b.author, b.startedOn ? `desde ${longDate(b.startedOn)}` : null].filter(Boolean).join(' · ')}</p>
              {pct != null && (
                <span className="rd-prog" role="progressbar" aria-label={`Progresso: ${pct}%`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <i style={{ width: `${pct}%` }} />
                </span>
              )}
              <p className="m-0 text-sm">
                {b.currentPage ? `Página ${b.currentPage}${b.pages ? ` de ${b.pages} · ${pct}%` : ''}` : 'Ainda sem página'} · {pts.reduce((s, p) => s + p.read, 0)} páginas registradas · {new Set(pts.map((p) => p.date)).size} dias
              </p>
              {last?.body && <p className="rd-now-last">“{last.body.slice(0, 200)}”</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => onAdd(b)}>
                  <Plus className="h-4 w-4" aria-hidden /> Registro
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpen(b)}>
                  Abrir o diário do livro
                </button>
              </div>
            </div>
          </section>
        )
      })}
    </div>
  )
}

function BookGrid({ books, d, onOpen }: { books: Book[]; d: D; onOpen: (b: Book) => void }) {
  if (!books.length) return <p className="card m-0 p-4 text-sm text-muted">Nenhum livro com estes filtros. Os livros que você está lendo, os lidos e os que têm registros aparecem aqui.</p>
  const order = { lendo: 0, lido: 1, quero: 2, abandonado: 3 } as Record<string, number>
  const sorted = [...books].sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9) || (b.finishedOn ?? b.startedOn ?? '').localeCompare(a.finishedOn ?? a.startedOn ?? ''))
  return (
    <div className="rd-grid">
      {sorted.map((b) => {
        const n = (d.byBook.get(b.id) ?? []).length
        return (
          <button key={b.id} type="button" className="rd-grid-item" onClick={() => onOpen(b)}>
            <HardBook book={b} />
            <b>{b.title}</b>
            <small>{[b.status === 'lendo' ? `lendo · ${readingPct(b) ?? 0}%` : b.status === 'lido' ? 'lido' : b.status === 'abandonado' ? 'parou' : 'quero ler', n ? `${n} ${n === 1 ? 'registro' : 'registros'}` : null].filter(Boolean).join(' · ')}</small>
          </button>
        )
      })}
    </div>
  )
}

function AllTimeline({ books, d, period, onOpen }: { books: Book[]; d: D; period: PeriodSel; onOpen: (b: Book) => void }) {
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

function Stats({ d, books, period, years, onOpen }: { d: D; books: Book[]; period: PeriodSel; years: string[]; onOpen: (b: Book) => void }) {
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
