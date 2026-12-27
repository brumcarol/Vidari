import { useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ChevronRight, ExternalLink, Gift, Heart, NotebookPen, PackageCheck, Pencil, Plus, Shirt, Sparkles, Trash2 } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { Button, EmptyState } from '@/design-system/components'
import { WISH_STATUS_LABELS, WISH_STATUSES, wishOpen, type WishStatus } from '@/domain/entities'
import { monthLabel, ymOf } from '@/domain/finance'
import { findReview } from '@/domain/watch'
import { isBuiltinWishCat, wishAreaOfCat } from '@/domain/wishlist'
import { dayMonth, todayISO } from '@/lib/format'
import { matchesQuery } from '@/lib/search'
import { ForeignView } from '../catalog/ForeignView'
import { NO_DATES, wishItem } from '../catalog/adapters'
import type { GItem } from '../catalog/ItemViews'
import { allViewOptions, type AnyView } from '../catalog/options'
import { CardMenu } from '../common/CardMenu'
import { CatsButton, CatsEditor } from '../common/CatsEditor'
import { FavFilter } from '../common/FavFilter'
import { MyOrderScope, useMyOrder } from '../common/MyOrder'
import { PageHeader } from '../common/PageHeader'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { SearchBox } from '../common/SearchBox'
import { PartsHub } from '../common/SubpageHub'
import { groupRows } from '../common/TableGroups'
import { PillSelect, ToolbarTop } from '../common/Toolbar'
import { Photo } from '../explore/PhotoField'
import { priceLabel, WishDialog } from '../house/WishDialog'
import { usePreference } from '../prefs/usePreference'
import { wishTarget } from '../reviews/ReviewsHub'
import { ReviewWriter, type WriterTarget } from '../watch/ReviewWriter'
import { useWishCats } from './useWishCats'
import { useWishes, WISH_PRIOS, type Wish } from './useWishes'
import { WishBuyDialog } from './WishBuyDialog'

const IDS = ['board', 'moodboard', 'list', 'sheet', 'kanban'] as const
type WView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { board: 'com foto, valor e de onde veio' }, { board: 'Galeria', moodboard: 'Mural', sheet: 'Tabela', kanban: 'Quadro' }, { things: true, form: true })
const DEFAULTS: WView[] = [...IDS]

type By = 'cat' | 'prio' | 'status' | 'origem'
const BYS: { value: By; label: string }[] = [
  { value: 'cat', label: 'Categoria' },
  { value: 'prio', label: 'Prioridade' },
  { value: 'status', label: 'Status' },
  { value: 'origem', label: 'De onde veio' },
]
type StatusFilter = 'aberto' | WishStatus | 'tudo'
const sum = (l: Wish[]) => l.reduce((s, w) => s + (wishOpen(w) ? (w.price ?? 0) : 0), 0)
const PicIcon = { desejo: Gift, produto: Sparkles, peca: Shirt }

/** Wishlist (em Finanças): tudo o que ela quer, de todas as páginas do app, com o que está a caminho e as avaliações (prévia de 23/12). */
export function WishlistPage() {
  const page = pageByKey('wishlist')!
  const navigate = useNavigate()
  const wishes = useWishes()
  const hobbies = useCollection('hobbies').data ?? []
  const reviews = useCollection('reviews').data ?? []
  const update = useUpdate('wishlist_items')
  const insert = useInsert('wishlist_items')
  const { cats, saveAll } = useWishCats()
  const { value: pref, save } = usePreference<{ by: By } & Record<string, unknown>>('wishlist-agrupar', { by: 'prio' })
  const by = BYS.some((b) => b.value === pref.by) ? pref.by : 'prio'
  const [status, setStatus] = useState<StatusFilter>('aberto')
  const [cat, setCat] = useState('tudo')
  const [search, setSearch] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [creating, setCreating] = useState(false)
  const [buying, setBuying] = useState<Wish | null>(null)
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const [catsOpen, setCatsOpen] = useState(false)
  const views = usePageViews('wishlist', 'wishlist_items', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<WView | null>(null)
  const view: WView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'board')
  const listRef = useRef<HTMLDivElement>(null)

  const all = wishes.list
  const open = wishes.open
  const coming = all.filter((w) => w.status === 'caminho').sort((a, b) => (a.arrivesOn ?? '9').localeCompare(b.arrivesOn ?? '9'))
  const reviewOf = (w: Wish) => (w.src === 'desejo' ? findReview(reviews, { targetType: 'desejo', targetId: w.id }) : null)
  const bought = all.filter((w) => w.src === 'desejo' && w.status === 'comprado')
  const written = bought.filter((w) => reviewOf(w)?.status === 'feita').length
  const order = useMyOrder('desejos')
  const shown = order.apply(
    all
      .filter((w) => (status === 'tudo' || (status === 'aberto' ? w.status !== 'comprado' : w.status === status)) && (cat === 'tudo' || w.cat.id === cat) && (!onlyFav || w.favorite) && matchesQuery([w.title, w.store, w.notes, w.cat.label, w.origin.label].filter(Boolean).join(' '), search))
      .sort((a, b) => (a.wish?.position ?? 0) - (b.wish?.position ?? 0)),
    (w) => w.id,
  )
  const catRank = (id: string) => (id === 'beleza' ? 98 : id === 'roupas' ? 99 : cats.findIndex((c) => c.id === id))
  const groups = groupRows(shown, {
    key: by,
    label: BYS.find((b) => b.value === by)!.label,
    get: (w) =>
      by === 'cat'
        ? { key: w.cat.key, label: w.cat.label, order: catRank(w.cat.id) }
        : by === 'prio'
          ? { key: w.prio, label: WISH_PRIOS.find((p) => p.value === w.prio)!.label, order: WISH_PRIOS.findIndex((p) => p.value === w.prio) }
          : by === 'status'
            ? { key: w.status, label: WISH_STATUS_LABELS[w.status], order: WISH_STATUSES.indexOf(w.status) }
            : w.origin.label,
  })
  const counts = Object.fromEntries(cats.map((c) => [c.id, all.filter((w) => w.status !== 'comprado' && w.cat.id === c.id).length]))
  const newArea = cat === 'tudo' ? null : wishAreaOfCat(cat)
  const total = sum(open)
  const pics = [...open].filter((w) => w.image).sort((a, b) => Number(b.favorite) - Number(a.favorite) || WISH_PRIOS.findIndex((p) => p.value === a.prio) - WISH_PRIOS.findIndex((p) => p.value === b.prio)).slice(0, 4)
  const toggle = (w: Wish, done: boolean) => (done ? setBuying(w) : wishes.undo(w))
  const write = (w: Wish) => {
    const r = reviewOf(w)
    if (r?.status === 'feita') return void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'avaliacao', id: r.id } } as never)
    setWriter(wishTarget(w))
  }
  const gItem = (w: Wish): GItem => {
    if (w.wish) return wishItem(w.wish, hobbies, w.open, (done) => toggle(w, done), cats, w.edit)
    const facts = [w.price != null ? { label: 'Preço', value: priceLabel(w.price) } : null, w.store ? { label: 'Loja', value: w.store } : null, { label: 'De onde', value: w.origin.label }]
    return { key: w.key, title: w.title, color: w.cat.color, image: w.image, status: { label: WISH_STATUS_LABELS[w.status] }, facts: facts.filter((f) => !!f), note: w.notes, group: w.cat, done: false, onToggle: (done) => toggle(w, done), onOpen: w.open, onEdit: w.edit }
  }

  const card = (w: Wish) => {
    const Pic = PicIcon[w.src]
    const done = w.status === 'comprado'
    const tag = done ? 'Comprado' : w.status === 'caminho' ? 'A caminho' : w.prio === 'agora' ? 'Comprar agora' : w.status === 'pesquisando' ? 'Pesquisando' : null
    return (
      <li key={w.key} className={done ? 'wsh-card is-done' : 'wsh-card'} style={{ '--c': w.cat.color } as React.CSSProperties}>
        <button type="button" className="wsh-pic" onClick={w.open} aria-label={`Abrir ${w.title}`}>
          {w.image ? <Photo src={w.image} alt="" /> : <Pic aria-hidden />}
        </button>
        {tag && <span className={`wsh-tag is-${w.status === 'caminho' || done ? w.status : w.prio === 'agora' ? 'agora' : 'quero'}`}>{tag}</span>}
        <button type="button" className="fd-heart is-sm" aria-pressed={w.favorite} aria-label={w.favorite ? `Tirar ${w.title} dos favoritos` : `Favoritar ${w.title}`} onClick={w.fav}>
          <Heart aria-hidden className="h-4 w-4" fill={w.favorite ? 'currentColor' : 'none'} />
        </button>
        <div className="wsh-body">
          <button type="button" className="wsh-name" onClick={w.open}>
            {w.title}
          </button>
          <button type="button" className="wsh-from" onClick={w.origin.go} aria-label={`${w.title}: abrir ${w.origin.label}`}>
            {w.origin.label === 'Wishlist' ? w.cat.label : `veio de ${w.origin.label}`}
          </button>
          {(w.store || w.plannedFor) && <small>{[w.store, w.plannedFor ? `comprar em ${monthLabel(ymOf(w.plannedFor)).toLowerCase()}` : null].filter(Boolean).join(' · ')}</small>}
          <div className="wsh-foot">
            {w.price != null && <b>{priceLabel(w.price)}</b>}
            {w.status === 'caminho' ? (
              <button type="button" className="wsh-act" onClick={() => wishes.arrived(w)} aria-label={`Chegou ${w.title}`}>
                <PackageCheck aria-hidden /> Chegou
              </button>
            ) : done ? (
              <button type="button" className="wsh-act" onClick={() => write(w)} aria-label={`${reviewOf(w)?.status === 'feita' ? 'Ver a avaliação de' : 'Avaliar'} ${w.title}`}>
                <NotebookPen aria-hidden /> {reviewOf(w)?.status === 'feita' ? 'Avaliação' : 'Avaliar'}
              </button>
            ) : (
              <button type="button" className="wsh-act" onClick={() => setBuying(w)} aria-label={`Comprei ${w.title}`}>
                Comprei
              </button>
            )}
            <CardMenu label={`Mais opções de ${w.title}`}>
              <button type="button" className="card-menu-item" onClick={w.edit}>
                <Pencil aria-hidden /> Editar
              </button>
              {w.url && (
                <a className="card-menu-item" href={w.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink aria-hidden /> Abrir o link
                </a>
              )}
              {!wishOpen(w) && (
                <button type="button" className="card-menu-item" onClick={() => wishes.undo(w)}>
                  <Gift aria-hidden /> Voltar para Quero
                </button>
              )}
              {w.wish && (
                <>
                  <span className="text-xs font-semibold text-muted">Prioridade</span>
                  <div className="flex flex-wrap gap-1">
                    {WISH_PRIOS.filter((p) => p.value !== w.prio).map((p) => (
                      <button key={p.value} type="button" className="chip chip-sm" onClick={() => update.mutate({ id: w.id, patch: { priority: p.value === 'agora' ? 'alta' : p.value === 'umdia' ? 'baixa' : 'media' } })}>
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-muted">Mover para</span>
                  <div className="flex flex-wrap gap-1">
                    {cats
                      .filter((c) => c.id !== 'hobby' && c.id !== w.cat.id)
                      .map((c) => (
                        <button key={c.id} type="button" className="chip chip-sm" onClick={() => update.mutate({ id: w.id, patch: { area: wishAreaOfCat(c.id) } })}>
                          {c.name}
                        </button>
                      ))}
                  </div>
                  <button type="button" className="card-menu-item is-danger" onClick={() => wishes.remove(w)}>
                    <Trash2 aria-hidden /> Excluir
                  </button>
                </>
              )}
            </CardMenu>
          </div>
        </div>
      </li>
    )
  }

  return (
    <MyOrderScope order={order}>
      <PageHeader page={{ ...page, summary: 'Tudo o que você quer, de todas as páginas do app.' }}>
        <div className="wsh-top">
          <p>
            <b>{total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</b>
            <small>{open.length === 1 ? '1 desejo em aberto' : `${open.length} desejos em aberto`}</small>
          </p>
          {pics.length > 0 && (
            <div className="wsh-pics">
              {pics.map((w) => (
                <button key={w.key} type="button" onClick={w.open} aria-label={`Ver ${w.title}`}>
                  <Photo src={w.image!} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
      </PageHeader>
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <PartsHub
          label="Partes da Wishlist"
          parts={[
            { key: 'desejos', label: 'Desejos', icon: 'gift', color: 'var(--v-brand)', info: `${open.length} em aberto`, onOpen: () => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) },
            { key: 'avaliacoes', label: 'Avaliações', icon: 'notebook-pen', color: '#9a3560', info: `${written} ${written === 1 ? 'escrita' : 'escritas'}, ${bought.length - written} para escrever`, onOpen: () => void navigate({ to: '/pilares/financas/wishlist/avaliacoes' } as never) },
          ]}
        />
        {coming.length > 0 && (
          <section className="card wsh-way" aria-label="Esperando chegar">
            <header>
              <h2>Esperando chegar</h2>
              <small>{coming.length} a caminho</small>
            </header>
            <ul>
              {coming.map((w) => {
                const Pic = PicIcon[w.src]
                return (
                  <li key={w.key}>
                    <span className="wsh-mini" style={{ '--c': w.cat.color } as React.CSSProperties}>{w.image ? <Photo src={w.image} alt="" /> : <Pic aria-hidden />}</span>
                    <button type="button" className="wsh-line" onClick={w.open}>
                      <b>{w.title}</b>
                      <small className={w.arrivesOn && w.arrivesOn < todayISO() ? 'is-late' : undefined}>{[w.boughtOn ? `comprado dia ${dayMonth(w.boughtOn)}` : null, w.arrivesOn ? (w.arrivesOn < todayISO() ? `era para chegar até ${dayMonth(w.arrivesOn)}` : `chega até ${dayMonth(w.arrivesOn)}`) : null].filter(Boolean).join(', ') || 'sem data para chegar'}</small>
                    </button>
                    <Button size="sm" onClick={() => wishes.arrived(w)} aria-label={`${w.title} chegou`}>
                      <PackageCheck aria-hidden /> Chegou
                    </Button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
        <div ref={listRef} className="scroll-mt-20">
          <ToolbarTop tabs={<ViewTabs label="Visualização da Wishlist" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />}>
            <SearchBox label="Buscar na Wishlist" value={search} onChange={setSearch} />
            <ViewsMenu pageLabel="Wishlist" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus /> Novo desejo
            </Button>
          </ToolbarTop>
        </div>
        <div className="wsh-bar">
          {view === 'board' && (
            <div className="wsh-by" role="group" aria-label="Agrupar por">
              <span>Agrupar por</span>
              {BYS.map((b) => (
                <button key={b.value} type="button" aria-pressed={by === b.value} onClick={() => save({ by: b.value })}>
                  {b.label}
                </button>
              ))}
            </div>
          )}
          <div className="wsh-filters">
            <PillSelect label="Categoria" value={cat} neutral="tudo" onChange={setCat} options={[{ value: 'tudo', label: 'todas' }, ...cats.map((c) => ({ value: c.id, label: counts[c.id] ? `${c.name} (${counts[c.id]})` : c.name }))]} />
            <CatsButton onClick={() => setCatsOpen(true)} />
            <PillSelect label="Status" value={status} neutral="aberto" onChange={setStatus} options={[{ value: 'aberto', label: 'em aberto' }, ...WISH_STATUSES.map((s) => ({ value: s, label: WISH_STATUS_LABELS[s].toLowerCase() })), { value: 'tudo', label: 'todos' }]} />
            <FavFilter on={onlyFav} onChange={setOnlyFav} />
          </div>
        </div>

        {view !== 'board' ? (
          <ForeignView
            key={view}
            id={view}
            data={NO_DATES}
            today={todayISO()}
            options={views.optionsOf(view)}
            setOptions={(p) => views.setOptions(view, p)}
            items={shown.map(gItem)}
            newItem={{ title: 'Novo desejo', withDate: false, create: (v) => insert.mutate({ title: v.title, status: 'quero', area: newArea, position: 0 }) }}
          />
        ) : wishes.loading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : shown.length === 0 ? (
          <div className="card">
            <EmptyState title={all.length ? 'Nada aqui com este filtro' : 'Nenhum desejo ainda'}>
              <p className="m-0">Anote o que você quer comprar, com foto, valor, loja e link. O que você marcar em “Quero comprar” na Beleza e no Guarda-roupa aparece aqui sozinho.</p>
              <Button className="mt-3" onClick={() => setCreating(true)}>
                Adicionar desejo
              </Button>
            </EmptyState>
          </div>
        ) : (
          groups.map((g) => (
            <section key={g.key} className="wsh-group" aria-label={g.label}>
              <header>
                <h2>{g.label}</h2>
                <small>
                  {g.rows.length} {g.rows.length === 1 ? 'item' : 'itens'}
                  {sum(g.rows) > 0 ? `, ${priceLabel(sum(g.rows))}` : ''}
                </small>
                {by === 'origem' && g.label !== 'Wishlist' && (
                  <button type="button" onClick={g.rows[0]!.origin.go}>
                    abrir <ChevronRight aria-hidden />
                  </button>
                )}
              </header>
              <ul className="wsh-cards">{g.rows.map(card)}</ul>
            </section>
          ))
        )}
      </div>
      <WishDialog item={null} creating={creating} area={newArea} onOpenChange={(o) => !o && setCreating(false)} />
      <WishBuyDialog wish={buying} wishes={wishes} onClose={() => setBuying(null)} />
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
      {catsOpen && (
        <CatsEditor
          page="Wishlist"
          hint="O que era de uma categoria que você tirar vai para Outros."
          rows={cats.map((c) => ({ ...c, locked: isBuiltinWishCat(c.id) }))}
          count={(id) => `${counts[id] ?? 0} ${counts[id] === 1 ? 'desejo' : 'desejos'}`}
          onSave={(l) => (saveAll(l.map((r) => ({ id: r.id, name: r.name, color: r.color ?? '#8b6bb8' }))), !l.some((r) => r.id === cat) && setCat('tudo'))}
          onClose={() => setCatsOpen(false)}
        />
      )}
    </MyOrderScope>
  )
}
