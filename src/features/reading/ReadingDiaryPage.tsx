import { useState } from 'react'
import { Link, useNavigate, useRouterState, useSearch } from '@tanstack/react-router'
import { BookOpen, BookOpenText, CalendarRange, ChartColumn, ChevronLeft, ChevronRight, LayoutGrid, LibraryBig, Plus, Star } from 'lucide-react'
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
import { activityDates } from './data'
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
      {cur === 'progress' && <ReadingNow d={d} />}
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

/** Lendo agora: os livros com status “lendo”, em capas. Tocar abre a página do livro no diário, para registrar. */
function ReadingNow({ d }: { d: D }) {
  const navigate = useNavigate()
  const update = useUpdate('books')
  const [target, setTarget] = useState<{ book: Book; t: EntryTarget } | null>(null)
  const books = d.books.filter((b) => b.status === 'lendo')
  const live = target ? (d.books.find((b) => b.id === target.book.id) ?? target.book) : null
  return (
    <section className="flex flex-col gap-3" aria-label="Lendo agora">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="jn-h2 m-0">Lendo agora</h2>
        <Link to={'/biblioteca/livros' as never} className="btn btn-ghost btn-sm ml-auto">
          Na Biblioteca ›
        </Link>
      </div>
      {!books.length ? (
        <p className="card m-0 p-4 text-sm text-muted">Nenhum livro em andamento. Quando você marcar um livro como “Lendo” na Biblioteca, ele aparece aqui para você ir registrando.</p>
      ) : (
        <div className="rd-grid">
          {books.map((b) => {
            const pct = readingPct(b)
            return (
              <div key={b.id} className="rd-grid-item is-reading">
                <button type="button" className="rd-cover-btn" onClick={() => void navigate({ to: LENDO as never, search: { livro: b.id } as never })} aria-label={`Abrir ${b.title} no Diário de leitura`}>
                  <HardBook book={b} />
                </button>
                <b>{b.title}</b>
                <small>{b.currentPage ? `pág. ${b.currentPage}${b.pages ? ` de ${b.pages}` : ''}` : 'ainda sem página'}</small>
                {pct != null && (
                  <span className="rd-prog" role="progressbar" aria-label={`Progresso de ${b.title}: ${pct}%`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                    <i style={{ width: `${pct}%` }} />
                  </span>
                )}
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setTarget({ book: b, t: { entry: null } })}>
                  <Plus className="h-4 w-4" aria-hidden /> Registro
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
  { id: 'hardbook', label: 'Capas', icon: LayoutGrid },
  { id: 'diary', label: 'Folhear', icon: BookOpen },
]

/** Meu diário: só os livros terminados, em capas (abre como ela escolher no olho) ou folheando um por um. */
function MyDiary({ d }: { d: D }) {
  const today = todayISO()
  const views = usePageViews<MV>('diario-leitura-meu', 'books', MY_VIEWS, ['hardbook', 'diary'])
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
              <button type="button" className="jn-round" onClick={() => setAt(i - 1)} disabled={i === 0} aria-label="Livro anterior">
                <ChevronLeft aria-hidden />
              </button>
              <span className="text-sm text-muted">
                {shown.title} · {i + 1} de {books.length}
              </span>
              <button type="button" className="jn-round" onClick={() => setAt(i + 1)} disabled={i >= books.length - 1} aria-label="Próximo livro">
                <ChevronRight aria-hidden />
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
