import { useState } from 'react'
import { Link, useNavigate, useRouterState, useSearch } from '@tanstack/react-router'
import { BookOpen, BookOpenText, CalendarRange, ChartColumn, ChevronLeft, ChevronRight, LayoutGrid, LibraryBig, Star } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import type { Book } from '@/domain/entities'
import { readingPct } from '@/domain/books'
import { inPeriod, isAllTime, periodYears, type PeriodSel } from '@/domain/journal'
import { todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { PeriodPicker } from '../common/PeriodPicker'
import { SubpageHub } from '../common/SubpageHub'
import { ToolbarRow, ToolbarTop } from '../common/Toolbar'
import { usePageViews, ViewsMenu, ViewTabs, type ViewOption } from '../common/PageViews'
import { HardBook } from '../books/HardBook'
import { EntryDialog, type EntryTarget } from '../books/ReadingDiary'
import { usePeek } from '../item/peek'
import { useUpdate } from '@/data/hooks'
import { useReadingData } from './data'
import { BookDiaryPage } from './BookSpread'
import type { ReadingPart, ReadingSearch } from './search'
import { Stars } from '../watch/parts'
import { activityDates, quotesOf } from './data'
import { QUOTE_FIELDS } from './BookArea'
import { EntryDialog as QuoteDialog } from '../watch/EntryDialog'
import { newId } from '@/lib/id'
import { AllTimeline, Stats } from './ReadingOverview'
import { ReviewsHub } from '../reviews/ReviewsHub'

type D = ReturnType<typeof useReadingData>
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const MEU = '/palavras/diario-de-leitura/meu-diario'
const LENDO = '/palavras/diario-de-leitura/lendo-agora'
/** Os livros do “Meu diário”: só os terminados, do mais recente ao mais antigo. */
const finished = (d: D) => d.books.filter((b) => b.status === 'lido').sort((a, b) => (b.finishedOn ?? '').localeCompare(a.finishedOn ?? '') || a.title.localeCompare(b.title, 'pt-BR'))

/**
 * Diário de leitura (22/12, como o caderno dela): Lendo agora (as capas do que está lendo, para ir registrando)
 * e Meu diário (só os terminados, em capas ou folheando). Cada livro tem a sua página no diário: o caderno aberto.
 * Os livros, os registros, as frases e a avaliação são os da Biblioteca: nada é copiado.
 */
export function ReadingDiaryPage() {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const key = path.endsWith('/meu-diario') ? 'diario-leitura-meu' : path.endsWith('/lendo-agora') ? 'diario-leitura-lendo' : path.startsWith('/palavras') ? 'diario-leitura' : 'biblioteca-avaliacoes'
  const page = pageByKey(key)!
  const search = useSearch({ strict: false }) as ReadingSearch
  const navigate = useNavigate()
  const d = useReadingData()
  const book = search.livro ? d.books.find((b) => b.id === search.livro) : undefined
  const back = () => void navigate({ to: path as never, search: {} as never })
  return (
    <>
      <PageHeader page={book ? { ...page, label: book.title } : page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        {book ? (
          <BookDiaryPage book={book} entries={d.byBook.get(book.id) ?? []} onBack={back} backLabel={key === 'diario-leitura-meu' ? 'Meu diário' : key === 'diario-leitura-lendo' ? 'Lendo agora' : 'Diário de leitura'} />
        ) : key === 'diario-leitura-meu' ? (
          <MyDiary d={d} />
        ) : key === 'diario-leitura-lendo' ? (
          <ReadingNow d={d} />
        ) : (
          <Home d={d} part={search.parte} onPart={(parte) => void navigate({ to: path as never, search: { parte } as never })} />
        )}
      </div>
    </>
  )
}

type HV = 'progress' | 'covers' | 'timeline' | 'dashboard' | 'summary'
const HOME_VIEWS: ViewOption<HV>[] = [
  { id: 'progress', label: 'Lendo agora', icon: BookOpenText },
  { id: 'covers', label: 'Últimos do diário', icon: LibraryBig },
  { id: 'timeline', label: 'Linha do tempo', icon: CalendarRange },
  { id: 'dashboard', label: 'Estatísticas', icon: ChartColumn },
  { id: 'summary', label: 'Avaliações', icon: Star },
]
const PART: Record<ReadingPart, HV> = { lendo: 'progress', livros: 'covers', linha: 'timeline', stats: 'dashboard', avaliacoes: 'summary' }
const PART_BY: Record<HV, ReadingPart> = { progress: 'lendo', covers: 'livros', timeline: 'linha', dashboard: 'stats', summary: 'avaliacoes' }

/** A página principal: os cartões das duas partes e, embaixo, a régua (lendo, últimos, linha do tempo, números, avaliações). */
function Home({ d, part, onPart }: { d: D; part?: ReadingPart; onPart: (p: ReadingPart) => void }) {
  const today = todayISO()
  const reading = d.books.filter((b) => b.status === 'lendo')
  const done = finished(d)
  const open = usePeek((s) => s.open)
  const navigate = useNavigate()
  const views = usePageViews<HV>('diario-leitura', 'books', HOME_VIEWS, HOME_VIEWS.map((o) => o.id))
  const wanted = part ? PART[part] : null
  const cur = wanted && views.enabled.includes(wanted) ? wanted : views.enabled[0]!
  const [period, setPeriod] = useState<PeriodSel>({})
  const years = periodYears(d.entries.map((e) => e.date).concat(d.books.flatMap((b) => [b.startedOn, b.finishedOn].filter((x): x is string => !!x))), today)
  const books = d.diaryBooks.filter((b) => isAllTime(period) || activityDates(b, d.byBook.get(b.id) ?? []).some((x) => inPeriod(x, period)))
  const toBook = (b: Book) => void navigate({ to: (b.status === 'lendo' ? LENDO : MEU) as never, search: { livro: b.id } as never })
  return (
    <>
      <SubpageHub parent="diario-leitura" label="Partes do Diário de leitura" info={{ 'diario-leitura-lendo': reading.length ? `${reading.length} ${reading.length === 1 ? 'livro' : 'livros'}` : 'nenhum agora', 'diario-leitura-meu': `${done.length} ${done.length === 1 ? 'livro' : 'livros'}` }} />
      <ToolbarTop tabs={<ViewTabs options={HOME_VIEWS} enabled={views.enabled} value={cur} onChange={(v) => onPart(PART_BY[v])} label="Partes do Diário de leitura" />}>
        <ViewsMenu pageLabel="Diário de leitura" options={HOME_VIEWS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
      </ToolbarTop>
      {(cur === 'timeline' || cur === 'dashboard') && (
        <ToolbarRow>
          <PeriodPicker value={period} onChange={setPeriod} years={years} />
        </ToolbarRow>
      )}
      {cur === 'progress' && <NowAndLast d={d} done={done} onOpen={(b) => open({ tipo: 'leitura', id: b.id })} />}
      {cur === 'covers' &&
        (done.length ? (
          <section className="flex flex-col gap-3" aria-label="Os últimos do diário">
            <Link to={MEU as never} className="ml-auto text-sm text-brand">
              Ver todos no Meu diário ›
            </Link>
            <Covers books={done.slice(0, 12)} onOpen={(b) => open({ tipo: 'leitura', id: b.id })} />
          </section>
        ) : (
          <p className="card m-0 p-4 text-sm text-muted">Quando você terminar um livro (status “Lido”), ele entra no seu diário.</p>
        ))}
      {cur === 'timeline' && <AllTimeline books={books} d={d} period={period} onOpen={toBook} />}
      {cur === 'dashboard' && <Stats d={d} books={books} period={period} years={years} onOpen={toBook} />}
      {cur === 'summary' && <ReviewsHub scope={['livro', 'saga']} emptyPending="Nada pendente. Quando você marcar um livro como Lido, ou terminar todos os livros de uma saga, ele aparece aqui pedindo a avaliação." />}
    </>
  )
}

/** Capas de livro de verdade (capa dura), com o nome embaixo. */
function Covers({ books, onOpen }: { books: Book[]; onOpen: (b: Book) => void }) {
  return (
    <div className="rd-grid">
      {books.map((b) => (
        <button key={b.id} type="button" className="rd-grid-item" onClick={() => onOpen(b)} aria-label={`Abrir ${b.title} no Diário de leitura`}>
          <HardBook book={b} />
          <b>{b.title}</b>
          <small>{[b.author, b.finishedOn ? b.finishedOn.split('-').reverse().join('/') : null].filter(Boolean).join(' · ')}</small>
        </button>
      ))}
    </div>
  )
}

/** O começo do Diário de leitura: o livro de agora em destaque, os outros em andamento e os três últimos terminados. */
function NowAndLast({ d, done, onOpen }: { d: D; done: Book[]; onOpen: (b: Book) => void }) {
  const navigate = useNavigate()
  const update = useUpdate('books')
  const [entry, setEntry] = useState(false)
  const [phrase, setPhrase] = useState(false)
  const reading = d.books.filter((b) => b.status === 'lendo')
  const lastOf = (b: Book) => (d.byBook.get(b.id) ?? []).reduce((m, e) => (e.date > m ? e.date : m), b.startedOn ?? '')
  const [book, ...others] = [...reading].sort((a, b) => lastOf(b).localeCompare(lastOf(a)))
  const entries = book ? (d.byBook.get(book.id) ?? []) : []
  const pct = book ? readingPct(book) : null
  const last = book ? [...quotesOf(book, entries)].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))[0] : undefined
  const patch = (p: Partial<Book>) => book && update.mutate({ id: book.id, patch: p })
  const toBook = (b: Book) => void navigate({ to: LENDO as never, search: { livro: b.id } as never })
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
              <button type="button" className="btn btn-primary" onClick={() => setEntry(true)}>
                Registrar leitura
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setPhrase(true)}>
                Anotar uma frase
              </button>
            </div>
            {others.length > 0 && (
              <p className="rd-feat-more">
                Também lendo:{' '}
                {others.map((b) => (
                  <button key={b.id} type="button" onClick={() => toBook(b)}>
                    {b.title}
                  </button>
                ))}
              </p>
            )}
          </div>
          <EntryDialog book={book} entries={entries} target={entry ? { entry: null } : null} patch={patch} onClose={() => setEntry(false)} />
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
      {done.length > 0 && (
        <section className="flex flex-col gap-3" aria-label="Os últimos terminados">
          <div className="pm-tt">
            <h2>Últimos do diário</h2>
            <Link to={MEU as never}>ver todos ›</Link>
          </div>
          <div className="rd-last">
            {done.slice(0, 3).map((b) => (
              <button key={b.id} type="button" onClick={() => onOpen(b)} aria-label={`Abrir ${b.title} no Diário de leitura`}>
                <HardBook book={b} />
                <span>
                  <b>{b.title}</b>
                  {b.rating != null && <Stars value={b.rating} />}
                  <small>{quotesOf(b, d.byBook.get(b.id) ?? [])[0] ? `“${quotesOf(b, d.byBook.get(b.id) ?? [])[0]!.text.slice(0, 90)}”` : b.author}</small>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  )
}

/** Lendo agora: os livros com status “lendo”, em capas. Tocar abre a página do livro no diário, para registrar. */
function ReadingNow({ d }: { d: D }) {
  const navigate = useNavigate()
  const update = useUpdate('books')
  const [target, setTarget] = useState<{ book: Book; t: EntryTarget } | null>(null)
  const books = d.books.filter((b) => b.status === 'lendo')
  const live = target ? (d.books.find((b) => b.id === target.book.id) ?? target.book) : null
  return (
    <section className="flex flex-col gap-3" aria-label="Lendo agora">
      <div className="pm-tt">
        <span>
          {books.length} {books.length === 1 ? 'livro' : 'livros'} em andamento
        </span>
        <Link to={'/biblioteca/livros' as never}>Na Biblioteca ›</Link>
      </div>
      {!books.length ? (
        <p className="card m-0 p-4 text-sm text-muted">Nenhum livro em andamento. Quando você marcar um livro como “Lendo” na Biblioteca, ele aparece aqui para você ir registrando.</p>
      ) : (
        <div className="rd-grid is-now">
          {books.map((b) => {
            const pct = readingPct(b)
            return (
              <div key={b.id} className="rd-grid-item is-reading">
                <button type="button" className="rd-cover-btn" onClick={() => void navigate({ to: LENDO as never, search: { livro: b.id } as never })} aria-label={`Abrir ${b.title} no Diário de leitura`}>
                  <HardBook book={b} />
                </button>
                <b>{b.title}</b>
                <small>{b.currentPage ? `página ${b.currentPage}${b.pages ? ` de ${b.pages}` : ''}` : 'ainda sem página'}</small>
                {pct != null && (
                  <span className="rd-prog" role="progressbar" aria-label={`Progresso de ${b.title}: ${pct}%`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                    <i style={{ width: `${pct}%` }} />
                  </span>
                )}
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setTarget({ book: b, t: { entry: null } })} aria-label={`Registrar ${b.title}`}>
                  Registrar
                </button>
              </div>
            )
          })}
        </div>
      )}
      {live && target && <EntryDialog book={live} entries={d.byBook.get(live.id) ?? []} target={target.t} patch={(p) => update.mutate({ id: live.id, patch: p })} onClose={() => setTarget(null)} />}
    </section>
  )
}

type MV = 'hardbook' | 'diary'
const MY_VIEWS: ViewOption<MV>[] = [
  { id: 'diary', label: 'Folhear', icon: BookOpen },
  { id: 'hardbook', label: 'Capas', icon: LayoutGrid },
]

/** Meu diário: só os livros terminados, em capas (abre como ela escolher no olho) ou folheando um por um. */
function MyDiary({ d }: { d: D }) {
  const today = todayISO()
  const views = usePageViews<MV>('diario-leitura-meu-2', 'books', MY_VIEWS, ['diary', 'hardbook'], 'diario-leitura-meu')
  const [view, setView] = useState<MV | null>(null)
  const cur = view && views.enabled.includes(view) ? view : views.enabled[0]!
  const [q, setQ] = useState('')
  const [period, setPeriod] = useState<PeriodSel>({})
  const [at, setAt] = useState(0)
  const open = usePeek((s) => s.open)
  const all = finished(d)
  const years = periodYears(all.map((b) => b.finishedOn).filter((x): x is string => !!x), today)
  const books = all.filter((b) => (!q.trim() || fold(`${b.title} ${b.author ?? ''} ${b.seriesName ?? ''}`).includes(fold(q.trim()))) && (isAllTime(period) || (!!b.finishedOn && inPeriod(b.finishedOn, period))))
  const i = Math.min(at, Math.max(0, books.length - 1))
  const shown = books[i]
  return (
    <>
      <ToolbarTop tabs={<ViewTabs options={MY_VIEWS} enabled={views.enabled} value={cur} onChange={setView} label="Jeito de ver o Meu diário" />}>
        <ViewsMenu pageLabel="Meu diário" options={MY_VIEWS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
      </ToolbarTop>
      <ToolbarRow>
        <PeriodPicker value={period} onChange={(p) => (setPeriod(p), setAt(0))} years={years} label="Terminados em" />
        <input type="search" className="input input-sm jn-search ml-auto" placeholder="Buscar no diário" aria-label="Buscar no diário" value={q} onChange={(e) => (setQ(e.target.value), setAt(0))} />
      </ToolbarRow>
      {!books.length ? (
        <p className="card m-0 p-4 text-sm text-muted">{all.length ? 'Nenhum livro terminado com estes filtros.' : 'Quando você terminar um livro (status “Lido”), ele entra no seu diário.'}</p>
      ) : cur === 'hardbook' ? (
        <Covers books={books} onOpen={(b) => open({ tipo: 'leitura', id: b.id })} />
      ) : (
        shown && (
          <>
            <div className="jn-nbbar" role="group" aria-label="Folhear os livros">
              <button type="button" className="jn-turn" onClick={() => setAt(i - 1)} disabled={i === 0} aria-label="Livro anterior">
                <ChevronLeft aria-hidden /> <span>livro anterior</span>
              </button>
              <span className="text-sm text-muted">
                {shown.title} · {i + 1} de {books.length}
              </span>
              <button type="button" className="jn-turn" onClick={() => setAt(i + 1)} disabled={i >= books.length - 1} aria-label="Próximo livro">
                <span>próximo livro</span> <ChevronRight aria-hidden />
              </button>
            </div>
            <BookDiaryPage key={shown.id} book={shown} entries={d.byBook.get(shown.id) ?? []} />
          </>
        )
      )}
    </>
  )
}

/** Para a paginazinha e a página lateral: o caderno do livro (a página grande é a do Meu diário). */
export function ReadingPeek({ id }: { id: string }) {
  const d = useReadingData()
  const b = d.books.find((x) => x.id === id)
  return b ? <BookDiaryPage book={b} entries={d.byBook.get(b.id) ?? []} compact /> : <p className="item-empty">Carregando…</p>
}
