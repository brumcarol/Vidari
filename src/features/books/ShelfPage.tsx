import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Plus, Wrench } from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import { Button, Dialog, SelectField, PillGroup } from '@/design-system/components'
import { SHELF_ORNAMENTS, SHELF_POSES, type Book, type ShelfItem, type ShelfOrnamentKind, type ShelfPose } from '@/domain/entities'
import { ORNAMENT_LABELS, packShelves, SHELF_CONFIG, SHELF_FILTER_LABELS, SHELF_FILTERS, SHELF_POSE_LABELS, shelfBooks, shelfUnits, unitSize, WOODS, type ShelfFilter, type Wood } from '@/domain/books'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { PhotoField } from '../explore/PhotoField'
import { Poster } from '../watch/parts'
import { OrnamentArt, ShelfBook, ShelfStack, useSpineFonts } from './Spine'
import { ForeignView } from '../catalog/ForeignView'
import { bookItem, NO_DATES } from '../catalog/adapters'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { todayISO } from '@/lib/format'
import { SearchBox } from '../common/SearchBox'
import { matchesItem } from '@/lib/search'
import { DrawButton } from '../draw/DrawDialog'
import { useEditItem } from '../item/useOpenItem'

const IDS = ['board'] as const
type SView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { board: 'os livros de pé, inclinados ou deitados nas prateleiras' }, { board: 'Estante' }, { things: true })
const DEFAULTS: SView[] = ['board', 'covers', 'sheet']

const EMPTY: never[] = []

/** Largura útil da estante e a escala (px por cm): no celular os livros ficam um pouco menores. */
function useShelfWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setWidth(el.clientWidth)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return { ref, width }
}

/** A Estante: os livros no tamanho de verdade, com enfeites; os filtros escolhem quais (todos, lendo, quero ler, lidos). */
export function ShelfPage() {
  const editItem = useEditItem()
  const page = pageByKey('biblioteca-estante')!
  const navigate = useNavigate()
  useSpineFonts()
  const bq = useCollection('books')
  const items = useCollection('shelf_items').data ?? EMPTY
  const insertItem = useInsert('shelf_items')
  const updateItem = useUpdate('shelf_items')
  const config = items.find((i) => i.kind === SHELF_CONFIG) ?? null
  const ornaments = items.filter((i) => i.kind !== SHELF_CONFIG)
  const wood = ((config?.data.wood as Wood | undefined) ?? 'media') as Wood
  const [find, setFind] = useState('')
  const views = usePageViews('biblioteca-estante', 'books', OPTIONS, DEFAULTS)
  const stored = views.optionsOf('board').shelfFilter as ShelfFilter | undefined
  const filter: ShelfFilter = stored && SHELF_FILTERS.includes(stored) ? stored : 'todos'
  const all = (bq.data ?? EMPTY).filter((b) => matchesItem(b, find))
  const books = shelfBooks(all, filter)
  const count = (f: ShelfFilter) => shelfBooks(all, f).length
  const { ref, width } = useShelfWidth()
  const [arranging, setArranging] = useState(false)
  const [orn, setOrn] = useState<ShelfItem | 'novo' | null>(null)
  const genres = useCollection('genres').data ?? EMPTY
  const [picked, setPicked] = useState<SView | null>(null)
  const view: SView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'board')

  const scale = width && width < 560 ? 6 : 8
  const rowH = 31 * scale
  const inner = Math.max(0, width - 2 * 14)
  const rows = width ? packShelves(shelfUnits(books), ornaments, inner, scale, rowH - 6) : []
  const open = (b: Book) => void navigate({ to: '/biblioteca/livros', search: { b: b.id } })
  const setWood = (w: Wood) => (config ? updateItem.mutate({ id: config.id, patch: { data: { ...config.data, wood: w } } }) : insertItem.mutate({ kind: SHELF_CONFIG, shelf: 0, position: 0, size: 1, image: null, data: { wood: w } }))

  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <ViewTabs label="Visualização da estante" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto">
            <ViewsMenu pageLabel="Estante" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} />
          </div>
          <DrawButton kind="livro" />
        </div>
        <div className="filter-bar">
          <SearchBox label="Buscar na Estante" value={find} onChange={setFind} />
        </div>
        {view !== 'board' ? (
          <ForeignView key={view} id={view} data={NO_DATES} today={todayISO()} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} items={books.map((b) => bookItem(b, genres, () => open(b), () => editItem('livro', b.id)))} />
        ) : (
        <>
        <div className="page-toolbar">
          <span className="text-sm text-muted">
            {shelfCaption(filter, books.length)}
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
              Madeira
              <select className="select-sm" value={wood} onChange={(e) => setWood(e.target.value as Wood)}>
                {(Object.keys(WOODS) as Wood[]).map((w) => (
                  <option key={w} value={w}>
                    {WOODS[w]}
                  </option>
                ))}
              </select>
            </label>
            <Button size="sm" variant="secondary" onClick={() => setArranging((v) => !v)} aria-expanded={arranging}>
              <Wrench /> Arrumar a estante
            </Button>
            <Button size="sm" onClick={() => setOrn('novo')}>
              <Plus /> Enfeite
            </Button>
          </div>
        </div>

        {arranging && <Arrange books={books} onClose={() => setArranging(false)} />}

        <div className={cn('shelf-case', `wood-${wood}`)} aria-label="Estante">
          <svg width="0" height="0" className="absolute" aria-hidden>
            <filter id="shelf-grain">
              <feTurbulence type="fractalNoise" baseFrequency="0.9 0.35" numOctaves="3" seed="4" />
              <feColorMatrix values="0 0 0 0 .5  0 0 0 0 .45  0 0 0 0 .4  0 0 0 1.1 -.2" />
            </filter>
            <filter id="shelf-wood">
              <feTurbulence type="fractalNoise" baseFrequency="0.004 0.25" numOctaves="4" seed="9" />
              <feColorMatrix values="0 0 0 0 .35  0 0 0 0 .22  0 0 0 0 .12  0 0 0 1.4 -.3" />
            </filter>
          </svg>
          <div className="shelf-top" role="group" aria-label="Filtrar a estante">
            {SHELF_FILTERS.map((f) => (
              <button key={f} type="button" className="shelf-chip" aria-pressed={filter === f} onClick={() => views.setOptions('board', { shelfFilter: f })}>
                {SHELF_FILTER_LABELS[f]} ({count(f)})
              </button>
            ))}
          </div>
          {!books.length && <p className="shelf-empty">{filter === 'todos' ? 'Os livros que você cadastrar em Livros aparecem aqui sozinhos.' : `Nenhum livro em “${SHELF_FILTER_LABELS[filter]}”.`}</p>}
          <div ref={ref} className="shelf-inner">
            {rows.map((row, r) => (
              <div key={r} className="shelf-level">
                <div className="shelf-row" style={{ height: rowH }} role="list" aria-label={`Prateleira ${r + 1}`}>
                  {row.map((u) => {
                    if (u.type === 'book')
                      return (
                        <div key={u.book.id} role="listitem" className="contents">
                          <ShelfBook book={u.book} lean={u.lean} scale={scale} maxH={rowH - 6} onOpen={open} />
                        </div>
                      )
                    if (u.type === 'stack')
                      return (
                        <div key={u.books[0]!.id} role="listitem" className="contents">
                          <ShelfStack books={u.books} scale={scale} maxH={rowH - 6} onOpen={open} />
                        </div>
                      )
                    const s = unitSize(u, scale, rowH - 6)
                    return (
                      <div key={u.item.id} role="listitem" className="contents">
                        <button type="button" className="shelf-orn" style={{ width: s.w, height: s.h }} onClick={() => setOrn(u.item)} aria-label={`Enfeite: ${ORNAMENT_LABELS[u.item.kind as ShelfOrnamentKind] ?? u.item.kind}`}>
                          <OrnamentArt item={u.item} w={s.w - 16} h={s.h} />
                        </button>
                      </div>
                    )
                  })}
                  <svg className="shelf-tex" aria-hidden>
                    <rect width="100%" height="100%" filter="url(#shelf-grain)" />
                  </svg>
                </div>
                <div className="shelf-board">
                  <svg aria-hidden>
                    <rect width="100%" height="100%" filter="url(#shelf-wood)" />
                  </svg>
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className="m-0 text-xs text-muted">
          Passe o mouse (ou toque) num livro para ver o nome; tocar abre a página dele. Em “Arrumar a estante” você escolhe se cada livro fica em pé, inclinado ou deitado. A cor da lombada vem da capa; na página do livro dá para trocar a cor, a letra ou mandar uma foto da lombada de verdade.
        </p>
        </>
        )}
      </div>
      <OrnamentDialog item={orn === 'novo' ? null : orn} open={orn !== null} shelves={Math.max(rows.length, 3)} onOpenChange={(o) => !o && setOrn(null)} />
    </>
  )
}

/** A frase em cima da estante: quantos livros e em que ordem. */
function shelfCaption(filter: ShelfFilter, n: number) {
  if (!n) return filter === 'lido' ? 'Os livros que você marcar como Lido aparecem aqui sozinhos.' : ''
  const livros = `${n} ${n === 1 ? 'livro' : 'livros'}`
  if (filter === 'lido') return `${n} ${n === 1 ? 'livro lido' : 'livros lidos'}, na ordem em que você leu`
  if (filter === 'todos') return `${livros}: primeiro os lidos, na ordem em que você leu, depois os que está lendo e os que quer ler`
  return livros
}

/** A posição de cada livro na estante: em pé, inclinado ou deitado (e em cima de quem). */
function Arrange({ books, onClose }: { books: Book[]; onClose: () => void }) {
  const update = useUpdate('books')
  const set = (b: Book, pose: ShelfPose) => update.mutate({ id: b.id, patch: { shelfPose: pose, stackOn: pose === 'deitado' ? b.stackOn : null } })
  return (
    <section className="card flex flex-col gap-2" aria-label="Arrumar a estante">
      <div className="flex items-center gap-2">
        <span className="lab">Arrumar a estante</span>
        <Button size="sm" variant="ghost" className="ml-auto" onClick={onClose}>
          Pronto
        </Button>
      </div>
      <p className="m-0 text-xs text-muted">Inclinado: o livro se apoia no vizinho, e a estante abre o espaço certo para ele. Deitado: forma uma pilha; escolha em cima de qual livro ele fica. A ordem continua sendo a da leitura; a pilha fica no lugar do primeiro livro dela.</p>
      {books.length === 0 && <p className="m-0 text-sm text-muted">Nenhum livro neste filtro.</p>}
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {books.map((b) => (
          <li key={b.id} className="arrange-row">
            <Poster src={b.cover} title={b.title} className="poster-xs" />
            <b className="min-w-0 flex-1 truncate text-sm">{b.title}</b>
            <div className="seg" role="group" aria-label={`Posição de ${b.title}`}>
              {SHELF_POSES.map((p) => (
                <button key={p} type="button" className="seg-btn" aria-pressed={b.shelfPose === p} onClick={() => set(b, p)}>
                  {SHELF_POSE_LABELS[p]}
                </button>
              ))}
            </div>
            {b.shelfPose === 'deitado' && (
              <select className="select-sm" aria-label={`${b.title} fica em cima de`} value={b.stackOn ?? ''} onChange={(e) => update.mutate({ id: b.id, patch: { stackOn: e.target.value || null } })}>
                <option value="">embaixo de tudo (começa a pilha)</option>
                {books
                  .filter((x) => x.id !== b.id && x.shelfPose === 'deitado')
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      em cima de: {x.title}
                    </option>
                  ))}
              </select>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

const SIZES = [
  { v: 0.7, label: 'Pequeno' },
  { v: 1, label: 'Médio' },
  { v: 1.35, label: 'Grande' },
]
const PLACES = [
  { v: 0, label: 'No começo' },
  { v: 0.5, label: 'No meio' },
  { v: 1, label: 'No fim' },
]

/** Criar ou mudar um enfeite: qual, em que prateleira, onde e de que tamanho. */
function OrnamentDialog({ item, open, shelves, onOpenChange }: { item: ShelfItem | null; open: boolean; shelves: number; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={item ? 'Mudar o enfeite' : 'Novo enfeite'} eyebrow="Biblioteca › Estante">
      {open && <OrnamentForm key={item?.id ?? 'novo'} item={item} shelves={shelves} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function OrnamentForm({ item, shelves, onDone }: { item: ShelfItem | null; shelves: number; onDone: () => void }) {
  const insert = useInsert('shelf_items')
  const update = useUpdate('shelf_items')
  const remove = useRemove('shelf_items')
  const uploaded = useRef<string[]>([])
  const [kind, setKind] = useState<ShelfOrnamentKind>((item?.kind as ShelfOrnamentKind) ?? 'vaso')
  const [image, setImage] = useState<string[]>(item?.image ? [item.image] : [])
  const [shelf, setShelf] = useState(String(item?.shelf ?? 0))
  const [place, setPlace] = useState(item?.position ?? 1)
  const [size, setSize] = useState(item?.size ?? 1)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => setError(null), [kind])
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (kind === 'foto' && !image[0]) return setError('Envie a foto do enfeite.')
    const data = { kind, image: kind === 'foto' ? (image[0] ?? null) : null, shelf: Number(shelf), position: place, size }
    if (item?.image && item.image !== data.image) void deletePhoto(item.image)
    if (item) update.mutate({ id: item.id, patch: data })
    else insert.mutate({ ...data, data: {} })
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <fieldset className="m-0 border-0 p-0">
        <legend className="field-label mb-1">Qual enfeite</legend>
        <PillGroup active={kind} className="flex flex-wrap gap-1.5">
          {SHELF_ORNAMENTS.map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>
              {ORNAMENT_LABELS[k]}
            </button>
          ))}
        </PillGroup>
      </fieldset>
      {kind === 'foto' && <PhotoField label="Foto do enfeite (de preferência sem fundo, em PNG)" value={image} onChange={setImage} folder="estante" max={1} onUploaded={(r) => uploaded.current.push(r)} />}
      <SelectField label="Prateleira" value={shelf} onChange={(e) => setShelf(e.target.value)} options={Array.from({ length: shelves + 1 }, (_, i) => ({ value: String(i), label: i === 0 ? '1ª (a de cima)' : `${i + 1}ª` }))} />
      <fieldset className="m-0 border-0 p-0">
        <legend className="field-label mb-1">Lugar na prateleira</legend>
        <PillGroup active={place} className="flex flex-wrap gap-1.5">
          {PLACES.map((p) => (
            <button key={p.v} type="button" className="chip" aria-pressed={place === p.v} onClick={() => setPlace(p.v)}>
              {p.label}
            </button>
          ))}
        </PillGroup>
      </fieldset>
      <fieldset className="m-0 border-0 p-0">
        <legend className="field-label mb-1">Tamanho</legend>
        <PillGroup active={size} className="flex flex-wrap gap-1.5">
          {SIZES.map((s) => (
            <button key={s.v} type="button" className="chip" aria-pressed={size === s.v} onClick={() => setSize(s.v)}>
              {s.label}
            </button>
          ))}
        </PillGroup>
      </fieldset>
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {item && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              remove.mutate(item, 'Enfeite tirado da estante')
              onDone()
            }}
          >
            Tirar da estante
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={() => {
            for (const r of uploaded.current) void deletePhoto(r)
            onDone()
          }}
        >
          Cancelar
        </Button>
        <Button type="submit">{item ? 'Salvar' : 'Pôr na estante'}</Button>
      </div>
    </form>
  )
}
