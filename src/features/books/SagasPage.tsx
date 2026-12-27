import { GroupList } from '../catalog/GroupList'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Navigate, useNavigate, useSearch } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import { Button, EmptyState } from '@/design-system/components'
import type { Book, Saga } from '@/domain/entities'
import { findReview } from '@/domain/watch'
import { SAGA_FILTER_LABELS, SAGA_FILTERS, SAGA_STATUS_LABELS, sagaBooks, sagaFinishedOn, sagaStats, sagaStatus, sagaTotal, type SagaFilter, type SagaStatus } from '@/domain/sagas'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { matchesQuery } from '@/lib/search'
import { PageHeader } from '../common/PageHeader'
import { SearchBox } from '../common/SearchBox'
import { FavFilter } from '../common/FavFilter'
import { FavStar } from '../common/FavStar'
import { ForeignView } from '../catalog/ForeignView'
import { NO_DATES } from '../catalog/adapters'
import type { GItem } from '../catalog/ItemViews'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { ColorList, ColorRow } from '../common/ColorRow'
import { NotionTable, textCol, type NotionSettings } from '../common/NotionTable'
import { EditPencil } from '../common/EditPencil'
import { Stars } from '../watch/parts'
import { SagaDialog } from './SagaPage'
import { usePeek } from '../item/peek'
import { ReadOrderView } from './ReadOrderView'
import { MyOrderScope, OwnGrid, useMyOrder } from '../common/MyOrder'
import { SpineFace, useSpineFonts } from './Spine'
import { bookDims } from '@/domain/books'

const IDS = ['collections', 'readorder', 'list', 'sheet'] as const
type SView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, {}, {}, { things: true })
const DEFAULTS: SView[] = ['collections', 'readorder', 'list', 'sheet']
const isOwn = (v: SView) => (IDS as readonly string[]).includes(v)
const EMPTY: never[] = []
const TONE: Record<SagaStatus, string> = { lendo: 'var(--v-status-em-andamento)', completa: 'var(--v-status-concluido)', comecar: 'var(--v-status-pendente)' }
const fmt = (n: number) => n.toLocaleString('pt-BR')

/** ?saga= abre a página da saga; ?v= o livro escolhido nela. */
export type SagasSearch = { saga?: string; v?: string }
export const validateSagasSearch = (s: Record<string, unknown>): SagasSearch => ({ saga: typeof s.saga === 'string' ? s.saga : undefined, v: typeof s.v === 'string' ? s.v : undefined })

interface Row {
  saga: Saga
  vols: Book[]
  total: number
  read: number
  status: SagaStatus
  pages: number
  pagesRead: number
  genre: string | null
  rating: number | null
  next: Book | null
  finished: string | null
}

/** Sagas (subpágina da Biblioteca, prévia de 09/12): cada saga como uma caixinha de livros, com filtros, lista e planilha. */
export function SagasPage() {
  const page = pageByKey('biblioteca-sagas')!
  const search = useSearch({ strict: false }) as SagasSearch
  const navigate = useNavigate()
  const today = todayISO()
  const sq = useCollection('sagas')
  const books = useCollection('books').data ?? EMPTY
  const genres = useCollection('genres').data ?? EMPTY
  const reviews = useCollection('reviews').data ?? EMPTY
  const update = useUpdate('sagas')
  const views = usePageViews('biblioteca-sagas', 'sagas', OPTIONS, DEFAULTS)
  // “Minha ordem” das Sagas (3.14): o ⋮⋮ vale em todas as visualizações desta página e não mexe nos livros
  const order = useMyOrder('sagas')
  const [picked, setPicked] = useState<SView | null>(null)
  const view: SView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'collections')
  const filter = (SAGA_FILTERS as readonly string[]).includes(views.optionsOf('collections').sagaFilter as string) ? (views.optionsOf('collections').sagaFilter as SagaFilter) : 'todas'
  const setFilter = (f: SagaFilter) => views.setOptions('collections', { sagaFilter: f })
  const [find, setFind] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Saga | null>(null)
  const peek = usePeek((x) => x.open)

  // endereço antigo (?saga=): vai para a página grande da saga, em /ver/saga/<id>
  if (search.saga) return <Navigate to="/ver/$tipo/$id" params={{ tipo: 'saga', id: search.saga } as never} replace />

  const rows: Row[] = (sq.data ?? EMPTY)
    .filter((s) => !s.deletedAt)
    .map((saga) => {
      const vols = sagaBooks(books, saga.id)
      const st = sagaStats(vols, genres)
      return {
        saga,
        vols,
        total: sagaTotal(saga, vols),
        read: st.read,
        status: sagaStatus(saga, vols),
        pages: st.pages,
        pagesRead: st.pagesRead,
        genre: st.genre,
        rating: findReview(reviews, { targetType: 'saga', targetId: saga.id })?.rating ?? null,
        next: vols.find((b) => b.status === 'lendo') ?? null,
        finished: sagaFinishedOn(vols),
      }
    })
    .sort((a, b) => ['lendo', 'comecar', 'completa'].indexOf(a.status) - ['lendo', 'comecar', 'completa'].indexOf(b.status) || a.saga.name.localeCompare(b.saga.name, 'pt-BR'))
  const count = (f: SagaFilter) => (f === 'todas' ? rows.length : rows.filter((r) => r.status === f).length)
  const shown = order.apply(rows, (r) => r.saga.id).filter((r) => filter === 'todas' || r.status === filter).filter((r) => !onlyFav || r.saga.favorite).filter((r) => matchesQuery(`${r.saga.name} ${r.saga.author ?? ''} ${r.vols.map((b) => `${b.title} ${b.author ?? ''}`).join(' ')}`, find))
  const open = (r: Row) => peek({ tipo: 'saga', id: r.saga.id })
  const upNext = (r: Row) => r.vols.find((b) => b.status !== 'lido' && b.status !== 'abandonado') ?? null
  // lendo sem nenhum livro aberto agora (ex.: 2 de 3 lidos): diz qual é o próximo, em vez de “Para começar”
  const line = (r: Row) => (r.status === 'lendo' && r.next ? `Lendo o nº ${r.next.seriesOrder ?? r.vols.indexOf(r.next) + 1}` : r.status === 'lendo' ? (upNext(r) ? `Lendo · próximo: nº ${upNext(r)!.seriesOrder ?? r.vols.indexOf(upNext(r)!) + 1}` : `Lendo · próximo: nº ${r.vols.length + 1}`) : r.status === 'completa' ? (r.finished ? `terminou em ${r.finished.slice(5, 7)}/${r.finished.slice(0, 4)}` : 'Completa') : r.vols.some((b) => b.status === 'quero') ? `${r.vols.filter((b) => b.status === 'quero').length} na lista Quero ler` : 'Para começar')
  const gItem = (r: Row): GItem => ({
    key: r.saga.id,
    props: { scope: 'saga', id: r.saga.id },
    favorite: !!r.saga.favorite,
    title: r.saga.name,
    color: TONE[r.status],
    image: r.saga.cover ?? r.vols[0]?.cover ?? null,
    status: { label: SAGA_STATUS_LABELS[r.status], color: TONE[r.status] },
    facts: [...(r.saga.author ? [{ label: 'Autora', value: r.saga.author }] : []), { label: 'Livros', value: `${r.read} de ${r.total} lidos` }, ...(r.genre ? [{ label: 'Gênero', value: r.genre }] : [])],
    note: r.saga.synopsis ?? null,
    group: { key: r.status, label: SAGA_STATUS_LABELS[r.status], color: TONE[r.status] },
    onOpen: () => open(r),
  })

  return (
    <MyOrderScope order={order}>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <ViewTabs label="Visualização das sagas" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <FavFilter on={onlyFav} onChange={setOnlyFav} label="Só as sagas favoritas" />
            <SearchBox label="Buscar nas Sagas" value={find} onChange={setFind} />
            <ViewsMenu pageLabel="Sagas" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus /> Nova saga
            </Button>
          </div>
        </div>
        {rows.length > 0 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar as sagas">
            {SAGA_FILTERS.map((f) => (
              <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {SAGA_FILTER_LABELS[f]} <span className="opacity-70">{count(f)}</span>
              </button>
            ))}
          </div>
        )}

        {sq.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : shown.length === 0 ? (
          <div className="card">
            <EmptyState title={rows.length ? 'Nenhuma saga com este filtro' : 'Nenhuma saga ainda'}>
              <p className="m-0">Crie uma saga aqui, ou escolha a saga no Editar de um livro. Cada saga junta os livros em ordem, com o quanto você já leu e a avaliação dela.</p>
              {!rows.length && (
                <Button className="mt-3" onClick={() => setCreating(true)}>
                  Criar saga
                </Button>
              )}
            </EmptyState>
          </div>
        ) : !isOwn(view) ? (
          <ForeignView key={view} id={view} data={NO_DATES} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} items={shown.map(gItem)} />
        ) : view === 'collections' ? (
          <GroupList id="sagas" items={shown} name={(r) => r.saga.name} rowKey={(r) => r.saga.id} count={['saga', 'sagas']} facts={[{ label: 'Status', of: (r) => SAGA_STATUS_LABELS[r.status] }, { label: 'Autora', of: (r) => r.saga.author ?? r.vols.find((b) => b.author)?.author }, { label: 'Gênero', of: (r) => r.genre }, { label: 'Nota', of: (r) => r.rating }]}>
          {(list) => (
          <OwnGrid className="sg-grid" itemClass="sg-card" label="Sagas" items={list.map((r) => ({ ...r, id: r.saga.id }))} name={(r) => r.saga.name}>
            {(r) => (
              <>
                <button type="button" className="sg-card-open" onClick={() => open(r)} aria-label={`Abrir ${r.saga.name}`}>
                  <SagaBox row={r} />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <b className="sg-card-title">{r.saga.name}</b>
                    <span className="text-xs text-muted">{[r.saga.author ?? r.vols.find((b) => b.author)?.author, r.genre].filter(Boolean).join(' · ') || 'sem autora'}</span>
                  </span>
                  <span className="sg-steps" aria-hidden>
                    {Array.from({ length: Math.min(24, r.total) }, (_, i) => {
                      const b = r.vols[i]
                      return <i key={i} className={cn(b?.status === 'lido' && 'is-on', b?.status === 'lendo' && 'is-now')} />
                    })}
                  </span>
                  <span className="sg-card-meta">
                    <span>
                      {r.read} de {r.total} {r.total === 1 ? 'livro lido' : 'livros lidos'}
                    </span>
                    {r.rating ? <Stars value={r.rating} className="stars-sm" /> : <span>sem nota</span>}
                  </span>
                  <span className="sg-card-meta">
                    <span className="sg-pill" style={{ '--p': TONE[r.status] } as React.CSSProperties}>
                      {line(r)}
                    </span>
                    {r.pages > 0 && (
                      <span>
                        {fmt(r.pagesRead)} de {fmt(r.pages)} páginas
                      </span>
                    )}
                  </span>
                </button>
                <FavStar className="sg-card-fav" on={r.saga.favorite} label={r.saga.name} onChange={(favorite) => update.mutate({ id: r.saga.id, patch: { favorite } })} />
                <EditPencil title={r.saga.name} onClick={() => setEditing(r.saga)} className="pencil-over" />
              </>
            )}
          </OwnGrid>
          )}
          </GroupList>
        ) : view === 'readorder' ? (
          <ReadOrderView rows={shown} onOpen={(r) => peek({ tipo: 'saga', id: r.saga.id })} />
        ) : view === 'list' ? (
          <GroupList id="sagas" items={shown} name={(r) => r.saga.name} rowKey={(r) => r.saga.id} count={['saga', 'sagas']} facts={[{ label: 'Status', of: (r) => SAGA_STATUS_LABELS[r.status] }, { label: 'Autora', of: (r) => r.saga.author ?? r.vols.find((b) => b.author)?.author }, { label: 'Gênero', of: (r) => r.genre }, { label: 'Nota', of: (r) => r.rating }]}>
          {(list) => (
          <section aria-label="Sagas">
            <ColorList label="Sagas">
              {list.map((r) => (
                <ColorRow
                  key={r.saga.id}
                  color={TONE[r.status]}
                  title={r.saga.name}
                  cover={r.saga.cover ?? r.vols[0]?.cover ?? null}
                  onOpen={() => open(r)}
                  chips={[SAGA_STATUS_LABELS[r.status], `${r.read} de ${r.total} lidos`, r.saga.author ?? null, r.rating ? <span key="nota" className="c-row-chip"><Stars value={r.rating} className="stars-sm" /></span> : null]}
                  onEdit={() => setEditing(r.saga)}
                />
              ))}
            </ColorList>
          </section>
          )}
          </GroupList>
        ) : (
          <NotionTable
            props="saga"
            label="Sagas"
            layout="table"
            stored={views.optionsOf('sheet').nt as NotionSettings | undefined}
            onStore={(nt) => views.setOptions('sheet', { nt })}
            rows={shown}
            rowKey={(r) => r.saga.id}
            rowStyle={(r) => ({ '--p': TONE[r.status] }) as React.CSSProperties}
            searchText={(r) => `${r.saga.name} ${r.saga.author ?? ''}`}
            countLabel={(n) => (n === 1 ? '1 saga' : `${n} sagas`)}
            columns={[
              textCol<Row>('name', 'Saga', (r) => r.saga.name, {
                fixed: true,
                group: undefined,
                filter: undefined,
                cell: (r) => (
                  <button type="button" className="rv-open" onClick={() => open(r)}>
                    <b>{r.saga.name}</b>
                  </button>
                ),
              }),
              textCol<Row>('author', 'Autora', (r) => r.saga.author ?? ''),
              textCol<Row>('books', 'Livros', (r) => r.total, { group: undefined, filter: undefined }),
              textCol<Row>('read', 'Lidos', (r) => r.read, { group: undefined, filter: undefined }),
              textCol<Row>('pages', 'Páginas', (r) => (r.pages ? `${fmt(r.pagesRead)} de ${fmt(r.pages)}` : ''), { group: undefined, filter: undefined }),
              textCol<Row>('rating', 'Nota', (r) => r.rating, { cell: (r) => <Stars value={r.rating} className="stars-sm" /> }),
              textCol<Row>('status', 'Status', (r) => SAGA_STATUS_LABELS[r.status]),
            ]}
          />
        )}
      </div>
      <SagaDialog saga={null} open={creating} onOpenChange={setCreating} onCreated={(id) => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'saga', id: id } } as never)} />
      <SagaDialog saga={editing} open={!!editing} onOpenChange={(o) => !o && setEditing(null)} />
    </MyOrderScope>
  )
}

/**
 * A caixinha da saga: as lombadas dos livros de pé na prateleira; os que ainda não estão na Biblioteca tracejados.
 * A saga não tem capa: só as lombadas (23/12).
 */
function SagaBox({ row }: { row: Row }) {
  useSpineFonts()
  const missing = Math.min(8, row.total - row.vols.length)
  return (
    <span className="sg-box" aria-hidden>
      {row.vols.slice(0, 10).map((b) => {
        const d = bookDims(b)
        const w = Math.max(17, Math.round(d.t * 10.5))
        const h = Math.min(146, Math.round(d.h * 6.4))
        return (
          <span key={b.id} className="sg-box-spine" style={{ width: w, height: h }}>
            <SpineFace book={b} w={w} h={h} />
          </span>
        )
      })}
      {Array.from({ length: missing }, (_, i) => (
        <span key={`f${i}`} className="sg-box-ghost">
          <span>falta o {row.vols.length + i + 1}</span>
        </span>
      ))}
    </span>
  )
}
