import { useState } from 'react'
import { useNavigate, useRouterState, useSearch } from '@tanstack/react-router'
import { BookOpen, CalendarRange, ChartColumn, LayoutGrid, NotebookPen, Star } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import type { Book } from '@/domain/entities'
import { cn } from '@/lib/cn'
import { BOOK_STATUS_LABELS, readingPct } from '@/domain/books'
import { inPeriod, isAllTime, MONTHS_LONG, periodYears, type PeriodSel } from '@/domain/journal'
import { todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { PeriodPicker } from '../common/PeriodPicker'
import { SearchBox } from '../common/SearchBox'
import { ToolbarTop } from '../common/Toolbar'
import { usePageViews, ViewsMenu, ViewTabs, type ViewOption } from '../common/PageViews'
import { HardBook } from '../books/HardBook'
import { EntryDialog } from '../books/ReadingDiary'
import { usePeek } from '../item/peek'
import { useCollection, useUpdate } from '@/data/hooks'
import { findReview } from '@/domain/watch'
import { useReadingData } from './data'
import { BookDiaryPage, firstPage, LAST_PAGE } from './BookSpread'
import type { ReadingPart, ReadingSearch } from './search'
import { Poster, Stars } from '../watch/parts'
import { Piles } from './Piles'
import { SavedQuotes } from './SavedQuotes'
import { activityDates, quotesOf } from './data'
import { QUOTE_FIELDS } from './BookArea'
import { EntryDialog as QuoteDialog } from '../watch/EntryDialog'
import { newId } from '@/lib/id'
import { AllTimeline, Stats } from './ReadingOverview'
import { ReviewsHub } from '../reviews/ReviewsHub'

type D = ReturnType<typeof useReadingData>
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Os livros do caderno: primeiro os que está lendo (o mexido por último na frente), depois os outros, do mais recente ao mais antigo. */
const inNotebook = (d: D) => {
  const last = (b: Book) => activityDates(b, d.byBook.get(b.id) ?? []).filter((x): x is string => !!x).sort().at(-1) ?? ''
  return [...d.diaryBooks].sort((a, b) => Number(b.status === 'lendo') - Number(a.status === 'lendo') || last(b).localeCompare(last(a)) || a.title.localeCompare(b.title, 'pt-BR'))
}

/**
 * Diário de leitura (27/12): o que está lendo agora em cima, para atualizar, e um caderno só com todos os livros.
 * O caderno é um fichário: passa as páginas de um livro e segue para as do próximo; ou se vê pelas capas.
 * Os livros, os registros, as frases e a avaliação são os da Biblioteca: nada é copiado.
 */
export function ReadingDiaryPage() {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const key = path.startsWith('/palavras') ? 'diario-leitura' : 'biblioteca-avaliacoes'
  const page = pageByKey(key)!
  const search = useSearch({ strict: false }) as ReadingSearch
  const navigate = useNavigate()
  const d = useReadingData()
  const book = search.livro ? d.books.find((b) => b.id === search.livro) : undefined
  const back = () => void navigate({ to: path as never, search: {} as never })
  const books = inNotebook(d)
  return (
    <>
      <PageHeader page={book ? { ...page, label: book.title } : search.parte === 'lendo' ? { ...page, label: 'Caderno' } : page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        {book ? (
          <Folder d={d} books={books.some((b) => b.id === book.id) ? books : [book, ...books]} current={book.id} onCurrent={(id) => void navigate({ to: path as never, search: { livro: id } as never, replace: true })} startWriting={search.escrever} onBack={back} />
        ) : search.parte === 'lendo' ? (
          <Notebook d={d} books={books} onBack={back} />
        ) : (
          <Home d={d} part={search.parte} onPart={(parte) => void navigate({ to: path as never, search: { parte } as never })} />
        )}
      </div>
    </>
  )
}

/** A subpágina Caderno (28/12): o fichário na página toda, com a busca e o período para achar um livro. */
function Notebook({ d, books: all, onBack }: { d: D; books: Book[]; onBack: () => void }) {
  const [at, setAt] = useState<string>()
  const f = useBookFilter(d)
  const books = all.filter(f.match)
  return (
    <section className="flex flex-col gap-4" aria-label="Meu caderno">
      <ToolbarTop>
        <SearchBox className="tb-search" label="Buscar no caderno" value={f.q} onChange={f.setQ} />
        <PeriodPicker value={f.period} onChange={f.setPeriod} years={f.years} />
      </ToolbarTop>
      {books.length ? <Folder d={d} books={books} current={at} onCurrent={setAt} onBack={onBack} /> : <NoBooks any={all.length > 0} />}
    </section>
  )
}

const NoBooks = ({ any }: { any: boolean }) => <p className="card m-0 p-4 text-sm text-muted">{any ? 'Nenhum livro com estes filtros.' : 'Quando você começar um livro (status “Lendo”), ele entra no caderno sozinho.'}</p>

/** A busca e o período dos livros do diário (o mesmo no caderno e nas capas). */
function useBookFilter(d: D) {
  const [period, setPeriod] = useState<PeriodSel>({})
  const [q, setQ] = useState('')
  const years = periodYears(d.entries.map((e) => e.date).concat(d.books.flatMap((b) => [b.startedOn, b.finishedOn].filter((x): x is string => !!x))), todayISO())
  const inTime = (b: Book) => isAllTime(period) || activityDates(b, d.byBook.get(b.id) ?? []).some((x) => inPeriod(x, period))
  const match = (b: Book) => inTime(b) && (!q.trim() || fold(`${b.title} ${b.author ?? ''} ${b.seriesName ?? ''}`).includes(fold(q.trim())))
  return { period, setPeriod, q, setQ, years, inTime, match }
}

/** O fichário: as páginas de um livro e, depois da última, as do próximo. O menu “Meus livros” fica encolhido do lado e abre ao passar a seta (no celular, a fileira de capas em cima). */
function Folder({ d, books, current, onCurrent, startWriting, onBack }: { d: D; books: Book[]; current?: string; onCurrent: (id: string) => void; startWriting?: boolean; onBack?: () => void }) {
  const i = Math.max(0, books.findIndex((b) => b.id === current))
  const shown = books[i]
  const [part, setPart] = useState<{ id?: string; n: number } | null>(startWriting ? { id: shown?.id, n: 1 } : null)
  if (!shown) return null
  const go = (b: Book, n: number) => (setPart({ id: b.id, n }), onCurrent(b.id))
  const prev = books[i - 1]
  const next = books[i + 1]
  return (
    <div className={cn('cdn', books.length < 2 && 'is-one')}>
      {books.length > 1 && (
        <aside className="cdn-menu" role="group" aria-label="Livros do fichário">
          <small>Meus livros</small>
          {books.map((b) => (
            <button key={b.id} type="button" aria-pressed={b.id === shown.id} aria-label={`Ir para ${b.title}`} title={b.title} onClick={() => go(b, firstPage(b))}>
              <HardBook book={b} />
              <span>
                <b>{b.title}</b>
                <small>{b.status === 'lendo' ? ['lendo', readingPct(b) != null && `${readingPct(b)}%`].filter(Boolean).join(', ') : b.finishedOn ? `lido em ${MONTHS_LONG[Number(b.finishedOn.slice(5, 7)) - 1]}` : BOOK_STATUS_LABELS[b.status]}</small>
              </span>
            </button>
          ))}
        </aside>
      )}
      <BookDiaryPage
        key={shown.id}
        startWriting={startWriting && part?.id === shown.id}
        book={shown}
        entries={d.byBook.get(shown.id) ?? []}
        onBack={onBack}
        pager={{
          page: part && part.id === shown.id ? part.n : firstPage(shown),
          onPage: (n) => setPart({ id: shown.id, n }),
          label: books.length > 1 ? `${shown.title}, livro ${i + 1} de ${books.length}` : shown.title,
          onPrevBook: prev && (() => go(prev, LAST_PAGE)),
          onNextBook: next && (() => go(next, 0)),
        }}
      />
    </div>
  )
}

type HV = 'covers' | 'hardbook' | 'timeline' | 'dashboard' | 'summary'
const HOME_VIEWS: ViewOption<HV>[] = [
  { id: 'covers', label: 'Capas', icon: LayoutGrid },
  { id: 'hardbook', label: 'Livro', icon: BookOpen },
  { id: 'timeline', label: 'Linha do tempo', icon: CalendarRange },
  { id: 'dashboard', label: 'Estatísticas', icon: ChartColumn },
  { id: 'summary', label: 'Para avaliar', icon: Star, hint: 'O que falta avaliar, com as sagas' },
]
const PART: Record<ReadingPart, HV> = { lendo: 'covers', capas: 'covers', livros: 'hardbook', linha: 'timeline', stats: 'dashboard', avaliacoes: 'summary' }
const PART_BY: Record<HV, ReadingPart> = { covers: 'capas', hardbook: 'livros', timeline: 'linha', dashboard: 'stats', summary: 'avaliacoes' }

/** A página (28/12): o cartão do Caderno, o que está lendo agora, as pilhas do mês e do ano e, embaixo, as leituras em capas, livros, linha do tempo e estatísticas. */
function Home({ d, part, onPart }: { d: D; part?: ReadingPart; onPart: (p: ReadingPart) => void }) {
  const open = usePeek((s) => s.open)
  const navigate = useNavigate()
  const path = useRouterState({ select: (s) => s.location.pathname })
  const views = usePageViews<HV>('diario-leitura-2812', 'books', HOME_VIEWS, ['covers', 'hardbook', 'timeline', 'dashboard'])
  const wanted = part ? PART[part] : null
  // um endereço que pede uma parte desligada no olho mostra essa parte assim mesmo
  const enabled = wanted && !views.enabled.includes(wanted) ? [...views.enabled, wanted] : views.enabled
  const cur = wanted ?? enabled[0]!
  const f = useBookFilter(d)
  const all = inNotebook(d)
  const books = all.filter(f.match)
  const notes = all.reduce((n, b) => n + (d.byBook.get(b.id)?.length ?? 0), 0)
  const toBook = (b: Book) => void navigate({ to: path as never, search: { livro: b.id } as never })
  return (
    <>
      <button type="button" className="cad" onClick={() => onPart('lendo')}>
        <NotebookPen aria-hidden />
        <span>
          <small>
            {all.length} {all.length === 1 ? 'livro' : 'livros'}
            {notes > 0 && `, ${notes} ${notes === 1 ? 'anotação' : 'anotações'}`}
          </small>
          <b>Caderno</b>
          <small>as folhas de cada leitura, para escrever e folhear</small>
        </span>
        <em>Abrir o caderno</em>
      </button>
      <NowReading d={d} onOpen={toBook} />
      <Piles d={d} onOpen={toBook} />
      <SavedQuotes d={d} onOpen={toBook} />
      <section className="flex flex-col gap-4" aria-label="Minhas leituras">
        <ToolbarTop tabs={<ViewTabs options={HOME_VIEWS} enabled={enabled} value={cur} onChange={(v) => onPart(PART_BY[v])} label="Jeito de ver as leituras" />}>
          {(cur === 'covers' || cur === 'hardbook') && <SearchBox className="tb-search" label="Buscar nas leituras" value={f.q} onChange={f.setQ} />}
          {cur !== 'summary' && <PeriodPicker value={f.period} onChange={f.setPeriod} years={f.years} />}
          <ViewsMenu pageLabel="Diário de leitura" options={HOME_VIEWS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
        </ToolbarTop>
        {(cur === 'covers' || cur === 'hardbook') && !books.length && <NoBooks any={all.length > 0} />}
        {(cur === 'covers' || cur === 'hardbook') && books.length > 0 && <Covers d={d} books={books} hard={cur === 'hardbook'} onOpen={(b) => open({ tipo: 'leitura', id: b.id })} />}
        {cur === 'timeline' && <AllTimeline books={d.diaryBooks.filter(f.inTime)} d={d} period={f.period} onOpen={toBook} />}
        {cur === 'dashboard' && <Stats d={d} books={d.diaryBooks.filter(f.inTime)} period={f.period} years={f.years} onOpen={toBook} />}
        {cur === 'summary' && <ReviewsHub scope={['livro', 'saga']} emptyPending="Nada pendente. Quando você marcar um livro como Lido, ou terminar todos os livros de uma saga, ele aparece aqui pedindo a avaliação." />}
      </section>
    </>
  )
}

/** As capas (ou os livros de capa dura) das leituras: nota, se está lendo e o que já tem escrito de cada livro. */
function Covers({ d, books, hard, onOpen }: { d: D; books: Book[]; hard: boolean; onOpen: (b: Book) => void }) {
  const reviews = useCollection('reviews').data ?? []
  return (
    <div className={cn('rdb-covers', hard && 'is-hard')}>
      {books.map((b) => {
        const entries = d.byBook.get(b.id) ?? []
        const days = new Set(entries.map((e) => e.date)).size
        const phrases = quotesOf(b, entries).length
        const review = findReview(reviews, { targetType: 'livro', targetId: b.id })
        const facts = [days && `${days} ${days === 1 ? 'dia anotado' : 'dias anotados'}`, phrases && `${phrases} ${phrases === 1 ? 'frase' : 'frases'}`, b.status === 'lido' && review?.status !== 'feita' && 'avaliação por escrever'].filter(Boolean)
        return (
          <button key={b.id} type="button" className="rdb-covercard" onClick={() => onOpen(b)} aria-label={`Abrir ${b.title} no Diário de leitura`}>
            {hard ? <HardBook book={b} /> : <Poster src={b.cover} title={b.title} className="poster-fill book-cover" />}
            <b>{b.title}</b>
            {b.rating != null && <Stars value={b.rating} />}
            {b.status === 'lendo' && <em>Lendo</em>}
            {facts.length > 0 && <small>{facts.join(', ')}</small>}
          </button>
        )
      })}
    </div>
  )
}

/** O começo do Diário de leitura: o livro de agora em destaque, para atualizar, e os outros em andamento. */
function NowReading({ d, onOpen: toBook }: { d: D; onOpen: (b: Book) => void }) {
  const update = useUpdate('books')
  const [entry, setEntry] = useState<Book | null>(null)
  const [phrase, setPhrase] = useState(false)
  const reading = d.books.filter((b) => b.status === 'lendo')
  const lastOf = (b: Book) => (d.byBook.get(b.id) ?? []).reduce((m, e) => (e.date > m ? e.date : m), b.startedOn ?? '')
  const [book, ...others] = [...reading].sort((a, b) => lastOf(b).localeCompare(lastOf(a)))
  const entries = book ? (d.byBook.get(book.id) ?? []) : []
  const pct = book ? readingPct(book) : null
  const last = book ? [...quotesOf(book, entries)].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))[0] : undefined
  const live = entry ? (d.books.find((b) => b.id === entry.id) ?? entry) : null
  const patch = (p: Partial<Book>) => book && update.mutate({ id: book.id, patch: p })
  return (
    <>
      {book ? (
        <section className="rd-feat" aria-label="Lendo agora">
          <button type="button" className="rd-cover-btn" onClick={() => toBook(book)} aria-label={`Abrir ${book.title} no Diário de leitura`}>
            <HardBook book={book} />
          </button>
          <div>
            <small>Lendo agora</small>
            <h2>{book.title}</h2>
            <p>{[book.author, book.currentPage ? `página ${book.currentPage}${book.pages ? ` de ${book.pages}` : ''}` : 'ainda sem página'].filter(Boolean).join(' · ')}</p>
            {pct != null && (
              <span className="rd-prog" role="progressbar" aria-label={`Progresso de ${book.title}: ${pct}%`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <i style={{ width: `${pct}%` }} />
              </span>
            )}
            {last && (
              <blockquote className="rdb-phrase">
                “{last.text}”<small>{last.page ? `a última frase que você guardou, página ${last.page}` : 'a última frase que você guardou'}</small>
              </blockquote>
            )}
            <div className="rd-feat-acts">
              <button type="button" className="btn btn-primary" onClick={() => setEntry(book)}>
                Registrar leitura
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setPhrase(true)}>
                Anotar uma frase
              </button>
            </div>
          </div>
          <QuoteDialog
            title="Nova frase"
            eyebrow={book.title}
            fields={QUOTE_FIELDS}
            value={null as never}
            open={phrase}
            onOpenChange={setPhrase}
            onSave={(v) => patch({ quotes: [...book.quotes, { id: newId().slice(0, 8), text: v.text ?? '', page: v.page || undefined, who: v.who || undefined, note: v.note || undefined, date: todayISO() }] })}
          />
        </section>
      ) : (
        <p className="m-0 text-muted">Nenhum livro em andamento. Quando você marcar um livro como “Lendo” na Biblioteca, ele aparece aqui.</p>
      )}
      {others.length > 0 && (
        <ul className="rd-also" aria-label="Também lendo">
          {others.map((b) => {
            const p = readingPct(b)
            return (
              <li key={b.id}>
                <button type="button" className="rd-also-open" onClick={() => toBook(b)} aria-label={`Abrir ${b.title} no Diário de leitura`}>
                  <HardBook book={b} />
                  <span>
                    <b>{b.title}</b>
                    <small>{b.currentPage ? `página ${b.currentPage}${b.pages ? ` de ${b.pages}` : ''}${p != null ? `, ${p}%` : ''}` : 'ainda sem página'}</small>
                  </span>
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEntry(b)} aria-label={`Registrar ${b.title}`}>
                  Registrar
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {live && <EntryDialog book={live} entries={d.byBook.get(live.id) ?? []} target={{ entry: null }} patch={(p) => update.mutate({ id: live.id, patch: p })} onClose={() => setEntry(null)} />}
    </>
  )
}

/** Para a paginazinha e a página lateral: o caderno do livro (a página grande é a do fichário). */
export function ReadingPeek({ id }: { id: string }) {
  const d = useReadingData()
  const b = d.books.find((x) => x.id === id)
  return b ? <BookDiaryPage book={b} entries={d.byBook.get(b.id) ?? []} compact /> : <p className="item-empty">Carregando…</p>
}
