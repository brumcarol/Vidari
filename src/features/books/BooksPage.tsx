import { useState } from 'react'
import { Columns3, Plus } from 'lucide-react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import { FavStar } from '../common/FavStar'
import { Button, EmptyState } from '@/design-system/components'
import type { CalendarData } from '@/domain/calendar'
import { BOOK_MEDIA, BOOK_STATUSES, type Book, type BookStatus, type Genre } from '@/domain/entities'
import { BOOK_MEDIA_LABELS, BOOK_STATUS_LABELS, bookCounts, bookStatusPatch, pagesADay, readingPct } from '@/domain/books'
import { familyIds, genrePair } from '@/domain/genres'
import { dayMonth, todayISO } from '@/lib/format'
import { DrawButton } from '../draw/DrawDialog'
import { PageHeader } from '../common/PageHeader'
import { StatStrip } from '../common/StatStrip'
import { ForeignView } from '../catalog/ForeignView'
import { bookItem } from '../catalog/adapters'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { FilterSelect, Poster, Stars, GenreFilter, genreFilterId, NO_GENRE, type GenreFilterValue } from '../watch/parts'
import { BookDialog } from './BookDialog'
import { BookPage } from './BookPage'
import { usePeek } from '../item/peek'
import { matchesItem } from '@/lib/search'
import { SearchBox } from '../common/SearchBox'

type Show = 'todos' | 'quero' | 'lendo' | 'lido'
const IDS = ['covers', 'table', 'list', 'kanban', 'byyear'] as const
type BView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { covers: 'as capas, como numa livraria', kanban: 'por status', table: 'cada linha na cor do gênero' }, { table: 'Planilha' })
const isOwn = (v: BView) => (IDS as readonly string[]).includes(v)
const DEFAULTS: BView[] = ['covers', 'table', 'list', 'kanban', 'byyear']
const EMPTY: never[] = []
const NO_DATES: CalendarData = { events: EMPTY, eventLogs: EMPTY, tasks: EMPTY, taskLogs: EMPTY, routine: EMPTY, routineLogs: EMPTY, habits: EMPTY, habitLogs: EMPTY }

export type BookSearch = { b?: string }
export const validateBookSearch = (s: Record<string, unknown>): BookSearch => ({ b: typeof s.b === 'string' ? s.b : undefined })

/** As colunas que ela liga e desliga na tabela. */
const EXTRA_COLS = [
  { id: 'publisher', label: 'Editora', cell: (b: Book) => b.publisher ?? '—' },
  { id: 'year', label: 'Ano', cell: (b: Book) => b.year ?? '—' },
  { id: 'media', label: 'Tipo', cell: (b: Book) => (b.bookFormat ? BOOK_MEDIA_LABELS[b.bookFormat] : '—') },
  { id: 'language', label: 'Idioma', cell: (b: Book) => b.language ?? '—' },
  { id: 'series', label: 'Série', cell: (b: Book) => (b.seriesName ? `${b.seriesName}${b.seriesOrder ? ` #${b.seriesOrder}` : ''}` : '—') },
  { id: 'bought', label: 'Onde comprei', cell: (b: Book) => b.boughtAt ?? '—' },
  { id: 'started', label: 'Comecei', cell: (b: Book) => (b.startedOn ? dayMonth(b.startedOn) : '—') },
  { id: 'finished', label: 'Terminei', cell: (b: Book) => (b.finishedOn ? dayMonth(b.finishedOn) : '—') },
  { id: 'perday', label: 'Páginas por dia', cell: (b: Book, today: string) => pagesADay(b, today) ?? '—' },
  { id: 'lent', label: 'Emprestado para', cell: (b: Book) => b.lentTo ?? '—' },
] as const

/** Livros: contadores, capas e as outras visualizações. Com ?b= abre a página do livro. */
export function BooksPage() {
  const page = pageByKey('biblioteca-livros')!
  const search = useSearch({ strict: false }) as BookSearch
  const navigate = useNavigate()
  const today = todayISO()
  const q = useCollection('books')
  const books = q.data ?? EMPTY
  const genres = useCollection('genres').data ?? EMPTY
  const update = useUpdate('books')
  const [show, setShow] = useState<Show>('todos')
  const [genreF, setGenreF] = useState<GenreFilterValue>(NO_GENRE)
  const genre = genreFilterId(genreF)
  const [media, setMedia] = useState('')
  const [find, setFind] = useState('')
  const [creating, setCreating] = useState(false)
  const views = usePageViews('biblioteca-livros', 'books', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<BView | null>(null)
  const view: BView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'covers')

  const go = (s: BookSearch) => void navigate({ to: page.path, search: s })
  const peek = usePeek((s) => s.open)
  const openBook = (b: Book) => peek({ tipo: 'livro', id: b.id })

  if (search.b) {
    const b = books.find((x) => x.id === search.b)
    if (b) return <BookPage book={b} onBack={() => go({})} />
    if (!q.isLoading) return <Missing onBack={() => go({})} />
  }

  const counts = bookCounts(books)
  const gIds = genre ? familyIds(genres, genre) : null
  const shown = books
    .filter((b) => show === 'todos' || b.status === show)
    .filter((b) => !gIds || b.genreIds.some((id) => gIds.has(id)))
    .filter((b) => !media || b.bookFormat === media)
    .filter((b) => matchesItem(b, find, ...genres.filter((g) => b.genreIds.includes(g.id)).map((g) => g.name)))
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || (b.finishedOn ?? '').localeCompare(a.finishedOn ?? '') || b.position - a.position)
  const STATS: { key: Show; n: number; label: string }[] = [
    { key: 'todos', n: counts.todos, label: 'Todos os livros' },
    { key: 'quero', n: counts.quero, label: 'Quero ler' },
    { key: 'lendo', n: counts.lendo, label: 'Lendo' },
    { key: 'lido', n: counts.lido, label: 'Lidos' },
  ]
  const setStatus = (b: Book, s: BookStatus) => update.mutate({ id: b.id, patch: bookStatusPatch(b, s, today) })
  const cols = (views.optionsOf('table').cols as string[] | undefined) ?? []

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <StatStrip label="Contadores" buttons items={STATS.map((st) => ({ key: st.key, label: st.label, value: st.n, pct: counts.todos ? (st.n / counts.todos) * 100 : 0, pressed: show === st.key, onClick: () => setShow(st.key) }))} />

        <div className="page-toolbar">
          <ViewTabs label="Visualização dos livros" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel="Livros" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} />
            <DrawButton kind="livro" />
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus /> Novo livro
            </Button>
          </div>
        </div>
        {books.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <GenreFilter genres={genres} kind={'livro'} value={genreF} onChange={setGenreF} />
            <FilterSelect label="Tipo" value={media} onChange={setMedia} options={BOOK_MEDIA.map((m) => ({ value: m, label: BOOK_MEDIA_LABELS[m] }))} />
            {view === 'table' && <ColumnsMenu cols={cols} onChange={(c) => views.setOptions('table', { cols: c })} />}
            <SearchBox className="ml-auto" label="Buscar em Livros" value={find} onChange={setFind} />
          </div>
        )}

        {!isOwn(view) ? (
          <ForeignView key={view} id={view} data={NO_DATES} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} items={shown.map((b) => bookItem(b, genres, () => openBook(b)))} />
        ) : q.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : shown.length === 0 ? (
          <div className="card">
            <EmptyState title={books.length ? 'Nada aqui com este filtro' : 'Nenhum livro ainda'}>
              <p className="m-0">Guarde os livros que quer ler, os que está lendo e os que já leu. Dá para buscar os dados pelo ISBN ou pelo título. Os lidos vão sozinhos para a Estante.</p>
              <Button className="mt-3" onClick={() => setCreating(true)}>
                Adicionar livro
              </Button>
            </EmptyState>
          </div>
        ) : view === 'covers' ? (
          <ul className="book-covers" aria-label="Capas">
            {shown.map((b) => (
              <li key={b.id}>
                <CoverItem b={b} onOpen={openBook} />
              </li>
            ))}
            <li>
              <button type="button" className="book-add" onClick={() => setCreating(true)}>
                <Plus aria-hidden /> livro
              </button>
            </li>
          </ul>
        ) : view === 'list' ? (
          <ul className="card m-0 flex list-none flex-col gap-1 p-2" aria-label="Lista de livros">
            {shown.map((b) => {
              const { genre: g } = genrePair(genres, b.genreIds)
              return (
                <li key={b.id}>
                  <button type="button" className="review-row" onClick={() => openBook(b)}>
                    <Poster src={b.cover} title={b.title} className="poster-xs" />
                    <span className="flex min-w-0 flex-1 flex-col text-left">
                      <b className="truncate text-sm">{b.title}</b>
                      <span className="truncate text-xs text-muted">{[b.author, g?.name, b.pages ? `${b.pages} pág.` : null].filter(Boolean).join(' · ')}</span>
                    </span>
                    <span className="flex flex-col items-end gap-0.5">
                      <span className="tag">{BOOK_STATUS_LABELS[b.status]}</span>
                      <Stars value={b.rating} className="stars-sm" />
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : view === 'kanban' ? (
          <div className="title-kanban" aria-label="Kanban por status">
            {BOOK_STATUSES.map((s) => {
              const col = shown.filter((b) => b.status === s)
              return (
                <section key={s} className="title-kanban-col" aria-label={BOOK_STATUS_LABELS[s]}>
                  <h2 className="title-kanban-head">
                    {BOOK_STATUS_LABELS[s]} <span className="text-muted">{col.length}</span>
                  </h2>
                  {col.map((b) => (
                    <div key={b.id} className="title-kanban-card">
                      <Poster src={b.cover} title={b.title} className="poster-xs" />
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <button type="button" className="pend-title text-left" onClick={() => openBook(b)}>
                          {b.title}
                        </button>
                        <select className="cell-select" aria-label={`Status de ${b.title}`} value={b.status} onChange={(e) => setStatus(b, e.target.value as BookStatus)}>
                          {BOOK_STATUSES.map((x) => (
                            <option key={x} value={x}>
                              {BOOK_STATUS_LABELS[x]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </section>
              )
            })}
          </div>
        ) : view === 'byyear' ? (
          <ByYear books={shown} onOpen={openBook} />
        ) : (
          <BookTable rows={shown} genres={genres} cols={cols} today={today} onOpen={openBook} onStatus={setStatus} />
        )}
      </div>
      <BookDialog book={null} open={creating} onOpenChange={setCreating} onCreated={(id) => go({ b: id })} />
    </>
  )
}

const STATUS_ORDER: Record<BookStatus, number> = { lendo: 0, quero: 1, lido: 2, abandonado: 3 }

function Missing({ onBack }: { onBack: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <div className="card">
        <EmptyState title="Este livro não existe mais">
          <p className="m-0">Ele pode ter sido excluído (fica na Lixeira por 30 dias).</p>
          <Button className="mt-3" onClick={onBack}>
            Voltar
          </Button>
        </EmptyState>
      </div>
    </div>
  )
}

/** A capa com a nota (lidos) ou o andamento (lendo), como numa estante de livraria. */
function CoverItem({ b, onOpen }: { b: Book; onOpen: (b: Book) => void }) {
  const pct = readingPct(b)
  const update = useUpdate('books')
  return (
    <div className="has-star">
      <FavStar className="card-star" on={!!b.favorite} label={b.title} onChange={(favorite) => update.mutate({ id: b.id, patch: { favorite } })} />
    <button type="button" className="book-cover-item" onClick={() => onOpen(b)} aria-label={`Abrir ${b.title}`}>
      <Poster src={b.cover} title={b.title} className="poster-fill book-cover" />
      <span className="line-clamp-2 text-sm font-semibold">{b.title}</span>
      {b.status === 'lido' && b.rating ? <Stars value={b.rating} className="stars-sm" /> : null}
      <span className="text-xs text-muted">{b.status === 'lendo' && pct !== null ? `Lendo · ${pct}%` : BOOK_STATUS_LABELS[b.status]}</span>
      {b.status === 'lendo' && pct !== null && (
        <span className="goal-bar" style={{ '--p': 'var(--v-brand)' } as React.CSSProperties} aria-hidden>
          <i style={{ width: `${pct}%` }} />
        </span>
      )}
    </button>
    </div>
  )
}

/** Os lidos de cada ano (os outros ficam em "Sem data"). */
function ByYear({ books, onOpen }: { books: Book[]; onOpen: (b: Book) => void }) {
  const groups = new Map<string, Book[]>()
  for (const b of books) {
    const y = b.status === 'lido' && b.finishedOn ? b.finishedOn.slice(0, 4) : b.status === 'lido' ? 'Lidos sem data' : 'Ainda não lidos'
    groups.set(y, [...(groups.get(y) ?? []), b])
  }
  const keys = [...groups.keys()].sort((a, b) => (/^\d/.test(a) && /^\d/.test(b) ? b.localeCompare(a) : /^\d/.test(a) ? -1 : /^\d/.test(b) ? 1 : a.localeCompare(b)))
  return (
    <div className="flex flex-col gap-4">
      {keys.map((k) => {
        const list = groups.get(k)!
        const pages = list.reduce((n, b) => n + (b.pages ?? 0), 0)
        return (
          <section key={k} className="card flex flex-col gap-3" aria-label={k}>
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="m-0 text-xl font-semibold">{k}</h2>
              <span className="text-xs text-muted">
                {list.length} {list.length === 1 ? 'livro' : 'livros'}
                {/^\d/.test(k) && pages ? ` · ${pages.toLocaleString('pt-BR')} páginas` : ''}
              </span>
            </div>
            <ul className="book-covers is-small">
              {list.map((b) => (
                <li key={b.id}>
                  <CoverItem b={b} onOpen={onOpen} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function ColumnsMenu({ cols, onChange }: { cols: string[]; onChange: (c: string[]) => void }) {
  return (
    <details className="cols-menu">
      <summary className="btn btn-ghost btn-sm">
        <Columns3 aria-hidden /> Colunas
      </summary>
      <div className="cols-menu-pop" role="group" aria-label="Colunas da tabela">
        {EXTRA_COLS.map((c) => (
          <label key={c.id} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={cols.includes(c.id)} onChange={(e) => onChange(e.target.checked ? [...cols, c.id] : cols.filter((x) => x !== c.id))} />
            {c.label}
          </label>
        ))}
      </div>
    </details>
  )
}

function BookTable({ rows, genres, cols, today, onOpen, onStatus }: { rows: Book[]; genres: Genre[]; cols: string[]; today: string; onOpen: (b: Book) => void; onStatus: (b: Book, s: BookStatus) => void }) {
  const extra = EXTRA_COLS.filter((c) => cols.includes(c.id))
  return (
    <section className="card min-w-0">
      <div className="overflow-x-auto">
        <table className="pend-table">
          <thead>
            <tr>
              <th scope="col">Título</th>
              <th scope="col">Autora</th>
              <th scope="col">Gênero</th>
              <th scope="col">Pág.</th>
              <th scope="col">Status</th>
              <th scope="col">Nota</th>
              {extra.map((c) => (
                <th key={c.id} scope="col">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => {
              const { genre, sub } = genrePair(genres, b.genreIds)
              return (
                <tr key={b.id}>
                  <td>
                    <button type="button" className="pend-title text-left" onClick={() => onOpen(b)}>
                      {b.title}
                    </button>
                  </td>
                  <td>{b.author ?? '—'}</td>
                  <td>{[genre?.name, sub?.name].filter(Boolean).join(' › ') || '—'}</td>
                  <td>{b.pages ?? '—'}</td>
                  <td>
                    <select className="cell-select" aria-label={`Status de ${b.title}`} value={b.status} onChange={(e) => onStatus(b, e.target.value as BookStatus)}>
                      {BOOK_STATUSES.map((x) => (
                        <option key={x} value={x}>
                          {BOOK_STATUS_LABELS[x]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>{b.rating ? <Stars value={b.rating} className="stars-sm" /> : '—'}</td>
                  {extra.map((c) => (
                    <td key={c.id}>{c.cell(b, today)}</td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
