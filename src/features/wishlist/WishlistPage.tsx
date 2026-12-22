import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, ExternalLink, Gift, Heart, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { Button, EmptyState, PillGroup, Segmented } from '@/design-system/components'
import { WISH_STATUS_LABELS, WISH_STATUSES, type WishStatus } from '@/domain/entities'
import { isBuiltinWishCat, wishAreaOfCat, wishCatIdOf, wishGroupOf, wishGroups } from '@/domain/wishlist'
import { PageHeader } from '../common/PageHeader'
import { priceLabel, WishDialog } from '../house/WishDialog'
import { WishItemDialog } from './WishItemDialog'
import { matchesItem } from '@/lib/search'
import { ForeignView } from '../catalog/ForeignView'
import { NO_DATES, wishItem } from '../catalog/adapters'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { CategoryDialog, type Category } from '../common/CategoryDialog'
import { CardMenu } from '../common/CardMenu'
import { monthLabel, ymOf } from '@/domain/finance'
import { Photo } from '../explore/PhotoField'
import { todayISO } from '@/lib/format'
import { useWishCats } from './useWishCats'
import { useEditItem } from '../item/useOpenItem'
import { SearchBox } from '../common/SearchBox'
import { MyOrderScope, useMyOrder } from '../common/MyOrder'
import { offerExpense } from '../links/ExpenseButton'

const EMPTY: never[] = []
// Beleza: os produtos "Quero comprar" (carrega só na Wishlist)
const BeautyWishSection = lazy(() => import('./BeautyWish').then((m) => ({ default: m.BeautyWishSection })))
const WardrobeWishSection = lazy(() => import('./WardrobeWish').then((m) => ({ default: m.WardrobeWishSection })))
const IDS = ['board'] as const
type WView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { board: 'um bloco por categoria, com foto, valor e loja' }, { board: 'Por categoria' }, { things: true, form: true })
const DEFAULTS: WView[] = ['board', 'sheet', 'covercards']

/** Wishlist (em Finanças): tudo o que você quer comprar, nas suas categorias. Tocar num item abre a página dele. */
export function WishlistPage() {
  const editItem = useEditItem()
  const page = pageByKey('wishlist')!
  const q = useCollection('wishlist_items')
  const items = q.data ?? EMPTY
  const hobbies = useCollection('hobbies').data ?? EMPTY
  const update = useUpdate('wishlist_items')
  const insert = useInsert('wishlist_items')
  const remove = useRemove('wishlist_items')
  const { cats, add, edit, remove: removeCat } = useWishCats()
  const [status, setStatus] = useState<WishStatus | 'tudo'>('quero')
  const [cat, setCat] = useState('tudo')
  const [search, setSearch] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [editingCat, setEditingCat] = useState<Category | 'nova' | null>(null)
  const views = usePageViews('wishlist', 'wishlist_items', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<WView | null>(null)
  const view: WView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'board')

  const catOf = (area: string | null | undefined) => wishCatIdOf(wishGroupOf(area, hobbies, cats))
  const colorOf = (area: string | null | undefined) => cats.find((c) => c.id === catOf(area))?.color ?? 'var(--v-brand)'
  const order = useMyOrder('desejos')
  const shownBase = items.filter((w) => (status === 'tudo' || w.status === status) && (!onlyFav || w.favorite) && matchesItem(w, search))
  const shown = order.apply(shownBase, (w) => w.id)
  const groups = wishGroups(shown, hobbies, cats).filter((g) => cat === 'tudo' || wishCatIdOf(g) === cat)
  const counts = Object.fromEntries(cats.map((c) => [c.id, items.filter((w) => w.status !== 'comprado' && catOf(w.area) === c.id).length]))
  const toBuy = groups.reduce((s, g) => s + g.toBuy, 0)
  const newArea = cat === 'tudo' ? null : wishAreaOfCat(cat)
  const toggle = (id: string, done: boolean) => {
    update.mutate({ id, patch: { status: done ? 'comprado' : 'quero' } })
    const w = items.find((x) => x.id === id)
    // M1: comprado com preço → oferece lançar o gasto (ela confere antes)
    if (done && w) offerExpense(`${w.title}: comprado.`, { description: [w.title, w.store].filter(Boolean).join(' · '), amount: w.price, kind: 'compras', from: { type: 'desejo', id: w.id } })
  }

  return (
    <MyOrderScope order={order}>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <ViewTabs label="Visualização da Wishlist" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SearchBox label="Buscar na Wishlist" value={search} onChange={setSearch} />
            <ViewsMenu pageLabel="Wishlist" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus /> Novo desejo
            </Button>
          </div>
        </div>
        {/* 22/12 (prévia aprovada): categoria num menu, status numa régua, favoritos com nome e o total à direita */}
        <div className="filter-bar wish-filters">
          <CategoryMenu cats={cats} value={cat} onChange={setCat} onEdit={(c) => setEditingCat(c)} onNew={() => setEditingCat('nova')} counts={counts} />
          <Segmented label="Status" value={status} onChange={setStatus} options={[...WISH_STATUSES.map((s) => ({ value: s, label: WISH_STATUS_LABELS[s] })), { value: 'tudo' as const, label: 'Todos' }]} />
          <button type="button" className={onlyFav ? 'chip chip-sm wish-fav is-on' : 'chip chip-sm wish-fav'} aria-pressed={onlyFav} onClick={() => setOnlyFav(!onlyFav)}>
            <Star aria-hidden fill={onlyFav ? 'currentColor' : 'none'} /> Só favoritos
          </button>
          {toBuy > 0 && <span className="ml-auto text-sm font-semibold text-muted">{priceLabel(toBuy)} a comprar</span>}
        </div>

        {view !== 'board' ? (
          <ForeignView
            key={view}
            id={view}
            data={NO_DATES}
            today={todayISO()}
            options={views.optionsOf(view)}
            setOptions={(p) => views.setOptions(view, p)}
            items={groups.flatMap((g) => g.items).map((w) => wishItem(w, hobbies, () => setOpenId(w.id), (done) => toggle(w.id, done), cats, () => editItem('desejo', w.id)))}
            newItem={{ title: 'Novo desejo', withDate: false, create: (v) => insert.mutate({ title: v.title, status: 'quero', area: newArea, position: 0 }) }}
          />
        ) : q.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : groups.length === 0 ? (
          <div className="card">
            <EmptyState title={items.length ? 'Nada aqui com este filtro' : 'Nenhum desejo ainda'}>
              <p className="m-0">Anote o que você quer comprar, com foto, valor, loja e link. Os da Casa e dos Hobbies aparecem também nas páginas deles.</p>
              <Button className="mt-3" onClick={() => setCreating(true)}>
                Adicionar desejo
              </Button>
            </EmptyState>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {groups.map((g) => {
              const color = colorOf(g.items[0]?.area)
              return (
                <section key={g.key} className="wish-section" style={{ '--c': color } as React.CSSProperties} aria-label={g.kind === 'hobby' ? `Hobby: ${g.label}` : g.label}>
                  <div className="wish-section-head">
                    <i className="cat-dot" aria-hidden />
                    <h2>{g.kind === 'hobby' ? `Hobby · ${g.label}` : g.label}</h2>
                    <span className="text-xs text-muted">
                      {g.items.length} {g.items.length === 1 ? 'item' : 'itens'}
                      {g.toBuy > 0 ? ` · ${priceLabel(g.toBuy)}` : ''}
                    </span>
                  </div>
                  <ul className="wish-cards">
                    {g.items.map((w) => (
                      <li key={w.id} className={w.status === 'comprado' ? 'wish-card is-done' : 'wish-card'}>
                        <button type="button" className="wish-card-photo" onClick={() => setOpenId(w.id)} aria-label={`Abrir ${w.title}`}>
                          {w.image ? <Photo src={w.image} alt="" /> : <Gift aria-hidden />}
                        </button>
                        <span className={`wish-card-status is-${w.status}`}>{WISH_STATUS_LABELS[w.status]}</span>
                        <button type="button" className="fd-heart is-sm" aria-pressed={!!w.favorite} aria-label={w.favorite ? `Tirar ${w.title} dos favoritos` : `Favoritar ${w.title}`} onClick={() => update.mutate({ id: w.id, patch: { favorite: !w.favorite } })}>
                          <Heart aria-hidden className="h-4 w-4" fill={w.favorite ? 'currentColor' : 'none'} />
                        </button>
                        <div className="wish-card-body">
                          <button type="button" className="wish-row-title text-left" onClick={() => setOpenId(w.id)}>
                            {w.title}
                          </button>
                          {(w.store || w.plannedFor) && <small className="wish-card-meta">{[w.store, w.plannedFor ? `comprar em ${monthLabel(ymOf(w.plannedFor)).toLowerCase()}` : null].filter(Boolean).join(' · ')}</small>}
                          <div className="wish-card-foot">
                            {w.price != null && <b className="wish-price">{priceLabel(w.price)}</b>}
                            {w.url && (
                              <a className="wish-link" href={w.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir o link de ${w.title}`}>
                                <ExternalLink aria-hidden />
                              </a>
                            )}
                            <span className="ml-auto" />
                            {w.status === 'comprado' ? (
                              <button type="button" className="chip chip-sm" onClick={() => toggle(w.id, false)} aria-label={`Desfazer: comprei ${w.title}`}>
                                ✓ Comprado
                              </button>
                            ) : (
                              <Button size="sm" variant="secondary" onClick={() => toggle(w.id, true)} aria-label={`Comprei ${w.title}`}>
                                <Check aria-hidden /> Comprei
                              </Button>
                            )}
                            <CardMenu label={`Mais opções de ${w.title}`}>
                              <button type="button" className="card-menu-item" onClick={() => editItem('desejo', w.id)}>
                                <Pencil aria-hidden /> Editar
                              </button>
                              <span className="text-xs font-semibold text-muted">Mover para</span>
                              <div className="flex flex-wrap gap-1">
                                {cats
                                  .filter((c) => c.id !== 'hobby' && c.id !== catOf(w.area))
                                  .map((c) => (
                                    <button key={c.id} type="button" className="chip chip-sm" onClick={() => update.mutate({ id: w.id, patch: { area: wishAreaOfCat(c.id) } })}>
                                      {c.name}
                                    </button>
                                  ))}
                              </div>
                              <button type="button" className="card-menu-item is-danger" onClick={() => remove.mutate(w, 'Desejo excluído')}>
                                <Trash2 aria-hidden /> Excluir
                              </button>
                            </CardMenu>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        )}
        {/* Beleza: os produtos "Quero comprar" (sem duplicar: o registro é o do produto) */}
        {view === 'board' && (status === 'quero' || status === 'tudo') && cat === 'tudo' && (
          <Suspense fallback={null}>
            <BeautyWishSection search={search} onlyFav={onlyFav} />
            <WardrobeWishSection search={search} onlyFav={onlyFav} />
          </Suspense>
        )}
      </div>
      <WishItemDialog itemId={openId} onClose={() => setOpenId(null)} />
      <WishDialog item={null} creating={creating} area={newArea} onOpenChange={(o) => !o && setCreating(false)} />
      <CategoryDialog
        open={!!editingCat}
        cat={editingCat === 'nova' ? null : editingCat}
        eyebrow="Wishlist"
        taken={cats.map((c) => c.name)}
        onSave={(c) => (editingCat === 'nova' ? setCat(add(c)) : editingCat && edit(editingCat.id, c))}
        onDelete={editingCat && editingCat !== 'nova' && !isBuiltinWishCat(editingCat.id) ? () => (removeCat(editingCat.id), setCat('tudo')) : undefined}
        onClose={() => setEditingCat(null)}
      />
    </MyOrderScope>
  )
}

/** O menu “Categoria: Todas ▾”: escolher a categoria; “Editar categorias…” deixa tocar numa para editar; “+ Nova categoria”. */
function CategoryMenu({ cats, value, onChange, onEdit, onNew, counts }: { cats: Category[]; value: string; onChange: (id: string) => void; onEdit: (c: Category) => void; onNew: () => void; counts: Record<string, number> }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  const current = cats.find((c) => c.id === value)
  const pick = (c: Category | null) => {
    if (editing && c) onEdit(c)
    else onChange(c?.id ?? 'tudo')
    setOpen(false)
    setEditing(false)
  }
  return (
    <div className="card-menu wish-cat-menu" ref={ref}>
      <button type="button" className="chip chip-sm" aria-expanded={open} onClick={() => setOpen(!open)}>
        {current && <i className="cat-dot" style={{ '--c': current.color } as React.CSSProperties} aria-hidden />}
        Categoria: <b>{current?.name ?? 'Todas'}</b> <ChevronDown aria-hidden className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div className="card-menu-pop wish-cat-pop" style={{ left: 0, right: 'auto' }}>
          <PillGroup active={editing ? '' : value} className="flex w-full flex-col gap-0.5" role="group" aria-label="Categorias">
            {!editing && (
              <button type="button" className="wish-cat-opt" aria-pressed={value === 'tudo'} onClick={() => pick(null)}>
                Todas
              </button>
            )}
            {cats.map((c) => (
              <button key={c.id} type="button" className="wish-cat-opt" style={{ '--c': c.color } as React.CSSProperties} aria-pressed={!editing && value === c.id} onClick={() => pick(c)} aria-label={editing ? `Editar a categoria ${c.name}` : undefined}>
                <i className="cat-dot" aria-hidden /> {c.name}
                {editing ? <Pencil aria-hidden className="ml-auto h-3.5 w-3.5" /> : counts[c.id] ? <small className="ml-auto text-muted">{counts[c.id]}</small> : null}
              </button>
            ))}
          </PillGroup>
          <hr className="wish-cat-sep" />
          <button type="button" className="card-menu-item" aria-pressed={editing} onClick={() => setEditing(!editing)}>
            {editing ? 'Pronto' : '✎ Editar categorias…'}
          </button>
          <button
            type="button"
            className="card-menu-item"
            onClick={() => {
              setOpen(false)
              onNew()
            }}
          >
            + Nova categoria
          </button>
        </div>
      )}
    </div>
  )
}
