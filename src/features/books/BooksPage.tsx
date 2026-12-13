import { genrePick } from '../common/genrePick'
import { ItemKanban } from '../common/ItemKanban'
import { Capsule } from '../common/Capsule'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate, useInsert } from '@/data/hooks'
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
import { bookItem, genreText } from '../catalog/adapters'
import { ColorList, ColorRow } from '../common/ColorRow'
import { PickChip } from '../common/EditChips'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { FilterSelect, Poster, Stars, GenreFilter, genreFilterId, NO_GENRE, type GenreFilterValue } from '../watch/parts'
import { BookDialog } from './BookDialog'
import { BookPage } from './BookPage'
import { HardBook } from './HardBook'
import { SagaPage } from './SagaPage'
import { usePeek } from '../item/peek'
import { matchesItem } from '@/lib/search'
import { SearchBox } from '../common/SearchBox'
import { FavFilter } from '../common/FavFilter'
import { useEditItem } from '../item/useOpenItem'
import { PeekPencil } from '../calendar/ItemPencil'
import { NotionTable, textCol, type NCol, type NotionSettings } from '../common/NotionTable'
import { WithItemProps } from '../common/customProps'
import { ListStyleSwitch, listStyleOf } from '../common/ListStyle'
import { MyOrderScope, OwnGrid, useMyOrder } from '../common/MyOrder'

type Show = 'todos' | 'quero' | 'lendo' | 'lido'
/** cor da cápsula do status na tabela */
const STATUS_TONE: Record<BookStatus, string> = { quero: 'var(--v-muted)', lendo: 'var(--v-status-em-andamento)', lido: 'var(--v-status-concluido)', abandonado: 'var(--v-status-cancelado)' }
const IDS = ['covers', 'hardbook', 'table', 'list', 'kanban', 'byyear'] as const
type BView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { covers: 'as capas, como numa livraria', kanban: 'por status', table: 'cada linha na cor do gênero' }, { table: 'Planilha' }, { things: true, form: true })
const isOwn = (v: BView) => (IDS as readonly string[]).includes(v)
const DEFAULTS: BView[] = ['covers', 'hardbook', 'table', 'list', 'kanban', 'byyear']
const EMPTY: never[] = []
const NO_DATES: CalendarData = { events: EMPTY, eventLogs: EMPTY, tasks: EMPTY, taskLogs: EMPTY, routine: EMPTY, routineLogs: EMPTY, habits: EMPTY, habitLogs: EMPTY }

/** ?b= abre a página do livro; ?saga= a página da saga (com ?v= o livro escolhido nela). */
export type BookSearch = { b?: string; saga?: string; v?: string }
export const validateBookSearch = (s: Record<string, unknown>): BookSearch => ({ b: typeof s.b === 'string' ? s.b : undefined, saga: typeof s.saga === 'string' ? s.saga : undefined, v: typeof s.v === 'string' ? s.v : undefined })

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
export function BooksPage() {  const order = useMyOrder('livros')
  const editItem = useEditItem()
  const page = pageByKey('biblioteca-livros')!
  const search = useSearch({ strict: false }) as BookSearch
  const navigate = useNavigate()
  const today = todayISO()
  const q = useCollection('books')
  const books = q.data ?? EMPTY
  const genres = useCollection('genres').data ?? EMPTY
  const update = useUpdate('books')
  const insertBook = useInsert('books')
  const [show, setShow] = useState<Show>('todos')
  const [genreF, setGenreF] = useState<GenreFilterValue>(NO_GENRE)
  const genre = genreFilterId(genreF)
  const [media, setMedia] = useState('')
  const [find, setFind] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [creating, setCreating] = useState(false)
  const views = usePageViews('biblioteca-livros', 'books', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<BView | null>(null)
  const view: BView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'covers')

  const go = (s: BookSearch) => void navigate({ to: page.path, search: s })
  const peek = usePeek((s) => s.open)
  const openBook = (b: Book) => peek({ tipo: 'livro', id: b.id })

  if (search.b) {
    const b = books.find((x) => x.id === search.b)
    if (b) return <WithItemProps tipo="livro" id={b.id}><BookPage book={b} onBack={() => go({})} onSaga={(saga) => void navigate({ to: '/biblioteca/sagas', search: { saga, v: b.id } } as never)} /></WithItemProps>
    if (!q.isLoading) return <Missing onBack={() => go({})} />
  }

  if (search.saga) return <SagaPage sagaId={search.saga} picked={search.v} onPick={(v) => void navigate({ to: page.path, search: { saga: search.saga, v }, replace: true })} onBack={() => go({})} onOpenBook={(b) => go({ b })} backLabel="Livros" />

  const counts = bookCounts(books)
  const gIds = genre ? familyIds(genres, genre) : null
  const shownBase = books
    .filter((b) => show === 'todos' || b.status === show)
    .filter((b) => !gIds || b.genreIds.some((id) => gIds.has(id)))
    .filter((b) => !media || b.bookFormat === media)
    .filter((b) => !onlyFav || b.favorite)
    .filter((b) => matchesItem(b, find, ...genres.filter((g) => b.genreIds.includes(g.id)).map((g) => g.name)))
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || (b.finishedOn ?? '').localeCompare(a.finishedOn ?? '') || b.position - a.position)
  const shown = order.apply(shownBase, (b) => b.id)
  const STATS: { key: Show; n: number; label: string }[] = [
    { key: 'todos', n: counts.todos, label: 'Todos os livros' },
    { key: 'quero', n: counts.quero, label: 'Quero ler' },
    { key: 'lendo', n: counts.lendo, label: 'Lendo' },
    { key: 'lido', n: counts.lido, label: 'Lidos' },
  ]
  const setStatus = (b: Book, s: BookStatus) => update.mutate({ id: b.id, patch: bookStatusPatch(b, s, today) })

  return (
    <MyOrderScope order={order}>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <StatStrip label="Contadores" buttons items={STATS.map((st) => ({ key: st.key, label: st.label, value: st.n, pct: counts.todos ? (st.n / counts.todos) * 100 : 0, pressed: show === st.key, onClick: () => setShow(st.key) }))} />

        <div className="page-toolbar">
          <ViewTabs label="Visualização dos livros" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel="Livros" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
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
            <FavFilter on={onlyFav} onChange={setOnlyFav} label="Só os livros favoritos" />
            <SearchBox className="ml-auto" label="Buscar em Livros" value={find} onChange={setFind} />
          </div>
        )}

        {!isOwn(view) ? (
          <ForeignView key={view} id={view} data={NO_DATES} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} items={shown.map((b) => bookItem(b, genres, () => openBook(b), () => editItem('livro', b.id)))} newItem={{ title: 'Novo livro', withDate: false, create: (v) => insertBook.mutate({ title: v.title, status: 'quero', genreIds: [], rating: null, currentPage: null, spine: {}, shelfPose: 'em_pe', stackOn: null, quotes: [], readingLog: [], position: Date.now() }) }} />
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
          <>
            <OwnGrid
              className="book-covers"
              label="Capas"
              items={shown}
              name={(b) => b.title}
              tail={
                <button type="button" className="book-add" onClick={() => setCreating(true)}>
                  <Plus aria-hidden /> livro
                </button>
              }
            >
              {(b) => <CoverItem b={b} onOpen={openBook} />}
            </OwnGrid>
          </>
        ) : view === 'hardbook' ? (
          <OwnGrid className="hb-grid" label="Livros de capa dura" items={shown} name={(b) => b.title}>
            {(b) => (
              <div className="hb-item">
                <button type="button" className="hb-open" onClick={() => openBook(b)} aria-label={`Abrir ${b.title}`}>
                  <HardBook book={b} color={genreText(genres, b.genreIds).color} />
                  <b className="line-clamp-2">{b.title}</b>
                  {b.author && <span className="hb-sub line-clamp-1">{b.author}</span>}
                </button>
              </div>
            )}
          </OwnGrid>
        ) : view === 'list' && listStyleOf(views.optionsOf('list')) === 'notion' ? (
          <>
            <ListStyleSwitch value="notion" onChange={(v) => views.setOptions('list', { listStyle: v })} />
            <BookTable layout="list" rows={shown} genres={genres} today={today} onOpen={openBook} onStatus={setStatus} stored={views.optionsOf('list').ntl as NotionSettings | undefined} onStore={(ntl) => views.setOptions('list', { ntl })} />
          </>
        ) : view === 'list' ? (
          <>
          <ListStyleSwitch value="cor" onChange={(v) => views.setOptions('list', { listStyle: v })} />
          <ColorList label="Lista de livros">
            {shown.map((b) => {
              const g = genreText(genres, b.genreIds)
              return (
                <ColorRow
                  key={b.id}
                  color={g.color ?? 'var(--v-brand)'}
                  title={b.title}
                  cover={b.cover}
                  onOpen={() => openBook(b)}
                  chips={[
                    <PickChip key="s" label={`Status de ${b.title}`} display={BOOK_STATUS_LABELS[b.status]} value={b.status} options={BOOK_STATUSES.map((x) => ({ value: x, label: BOOK_STATUS_LABELS[x] }))} onPick={(x) => setStatus(b, x)} />,
                    b.author,
                    g.text ? <Capsule key="g" text={g.text} fallback={g.color} /> : null,
                    b.pages ? `${b.pages} pág.` : null,
                    b.rating ? '★'.repeat(Math.round(b.rating)) : null,
                  ]}
                  extra={<PeekPencil tipo="livro" id={b.id} title={b.title} />}
                />
              )
            })}
          </ColorList>
          </>
        ) : view === 'kanban' ? (
          <ItemKanban
            label="Kanban por status"
            cols={BOOK_STATUSES.map((s) => ({ key: s, label: BOOK_STATUS_LABELS[s], color: STATUS_TONE[s] }))}
            onMove={(id, s) => {
              const b = shown.find((x) => x.id === id)
              if (b) setStatus(b, s)
            }}
            cards={shown.map((b) => {
              const g = genreText(genres, b.genreIds)
              return {
                id: b.id,
                status: b.status,
                title: b.title,
                color: g.color ?? 'var(--v-brand)',
                cover: b.cover ?? null,
                onOpen: () => openBook(b),
                pencil: <PeekPencil tipo="livro" id={b.id} title={b.title} />,
                chips: (
                  <>
                    <PickChip label={`Status de ${b.title}`} className="is-status" style={{ '--c': STATUS_TONE[b.status] } as React.CSSProperties} display={BOOK_STATUS_LABELS[b.status]} value={b.status} options={BOOK_STATUSES.map((x) => ({ value: x, label: BOOK_STATUS_LABELS[x], dot: STATUS_TONE[x] }))} onPick={(x) => setStatus(b, x)} />
                    {g.text && <Capsule text={g.text} fallback={g.color} />}
                  </>
                ),
              }
            })}
          />
        ) : view === 'byyear' ? (
          <ByYear books={shown} onOpen={openBook} />
        ) : (
          <BookTable rows={shown} genres={genres} today={today} onOpen={openBook} onStatus={setStatus} stored={views.optionsOf('table').nt as NotionSettings | undefined} onStore={(nt) => views.setOptions('table', { nt })} />
        )}
      </div>
      <BookDialog book={null} open={creating} onOpenChange={setCreating} onCreated={(id) => go({ b: id })} />
    </MyOrderScope>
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
    <PeekPencil tipo="livro" id={b.id} title={b.title} className="pencil-over" />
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

function BookTable({ rows, genres, today, onOpen, onStatus, stored, onStore, layout }: { rows: Book[]; genres: Genre[]; today: string; onOpen: (b: Book) => void; onStatus: (b: Book, s: BookStatus) => void; stored?: NotionSettings; onStore: (s: NotionSettings) => void; layout?: 'table' | 'list' }) {
  const pair = (b: Book) => genrePair(genres, b.genreIds)
  const updateBook = useUpdate('books')
  const columns: NCol<Book>[] = [
    textCol('title', 'Título', (b) => b.title, {
      fixed: true,
      group: undefined,
      filter: undefined,
      cell: (b) => (
        <span className="flex min-w-0 items-start gap-1.5">
          <button type="button" className="pend-title text-left" onClick={() => onOpen(b)}>
            {b.title}
          </button>
          <PeekPencil tipo="livro" id={b.id} title={b.title} />
        </span>
      ),
    }),
    textCol('author', 'Autora', (b) => b.author),
    textCol('genre', 'Gênero', (b) => [pair(b).genre?.name, pair(b).sub?.name].filter(Boolean).join(' › '), { chipColor: (b) => genreText(genres, b.genreIds).color, pick: genrePick<Book>(genres, 'livro', (b, ids) => updateBook.mutate({ id: b.id, patch: { genreIds: ids } })) }),
    textCol('pages', 'Pág.', (b) => b.pages, { group: undefined, filter: undefined }),
    textCol('status', 'Status', (b) => BOOK_STATUS_LABELS[b.status], {
      cell: (b) => (
        <PickChip label={`Status de ${b.title}`} className="is-status" style={{ '--c': STATUS_TONE[b.status] } as React.CSSProperties} display={BOOK_STATUS_LABELS[b.status]} value={b.status} options={BOOK_STATUSES.map((x) => ({ value: x, label: BOOK_STATUS_LABELS[x], dot: STATUS_TONE[x] }))} onPick={(x) => onStatus(b, x)} />
      ),
    }),
    textCol('rating', 'Nota', (b) => b.rating, { cell: (b) => (b.rating ? <Stars value={b.rating} className="stars-sm" /> : <span className="nt-empty">—</span>), isEmpty: (b) => !b.rating }),
    ...EXTRA_COLS.map((c) => textCol<Book>(c.id, c.label, (b) => (c.cell(b, today) === '—' ? '' : String(c.cell(b, today))), { hiddenByDefault: true })),
  ]
  return (
    <NotionTable
      props="livro"
      label="Livros"
      rows={rows}
      columns={columns}
      rowKey={(b) => b.id}
      rowStyle={(b) => ({ '--p': genreText(genres, b.genreIds).color ?? 'var(--v-brand)' }) as React.CSSProperties}
      searchText={(b) => [b.title, b.author, b.publisher, b.seriesName, pair(b).genre?.name].filter(Boolean).join(' ')}
      countLabel={(n) => (n === 1 ? '1 livro' : `${n} livros`)}
      stored={stored}
      onStore={onStore}
      layout={layout}
    />
  )
}
