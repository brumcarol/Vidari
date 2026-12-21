import { useContext, useMemo, useState } from 'react'
import { ReviewsSearchCtx } from '../reviews/searchCtx'
import { useNavigate } from '@tanstack/react-router'
import { MapPin, Plus } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useCollection } from '@/data/hooks'
import { YES_MAYBE_NO_LABELS, type PlaceItem } from '@/domain/entities'
import { placeMoney, placeScore, visitExpenses } from '@/domain/places'
import { SearchBox } from '../common/SearchBox'
import { FavFilter } from '../common/FavFilter'
import { ItemFav } from './PlaceSections'
import { priceLabel } from '../house/WishDialog'
import { Stars } from '../watch/parts'
import { Photo } from './PhotoField'
import { PlaceItemDialog, type PlaceItemDraft } from './PlaceItemDialog'
import { shortDate } from './visit'

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * Avaliações › Itens e produtos (13/12): pratos, bebidas, sobremesas e produtos que ela experimentou.
 * É o mesmo registro do cardápio do lugar (place_items), então aparece nos dois lugares sem duplicar.
 */
export function ItemReviews() {
  const items = useCollection('place_items').data ?? []
  const places = useCollection('places').data ?? []
  const navigate = useNavigate()
  const [ownQ, setQ] = useState('')
  // na página de Avaliações a busca é a de baixo (a mesma das reviews): sem barra repetida aqui
  const shared = useContext(ReviewsSearchCtx)
  const q = shared ?? ownQ
  const [cat, setCat] = useState('')
  const [placeId, setPlaceId] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [open, setOpen] = useState<PlaceItem | null>(null)
  const [draft, setDraft] = useState<PlaceItemDraft | null>(null)
  const placeName = (id: string | null | undefined) => (id ? (places.find((p) => p.id === id)?.name ?? null) : null)
  const tried = items.filter((i) => i.status === 'experimentei')
  const cats = useMemo(() => [...new Set(tried.map((i) => i.category).filter((c): c is string => !!c))].sort(), [tried])
  const withPlace = useMemo(() => [...new Set(tried.map((i) => i.placeId ?? ''))], [tried])
  const t = fold(q.trim())
  const shown = tried
    .filter((i) => !onlyFav || i.favorite)
    .filter((i) => (!cat || i.category === cat) && (!placeId || (placeId === '-' ? !i.placeId : i.placeId === placeId)))
    .filter((i) => !t || fold([i.name, i.category, i.comments, i.pros, i.cons, placeName(i.placeId)].filter(Boolean).join(' ')).includes(t))
    .sort((a, b) => (b.triedOn ?? '').localeCompare(a.triedOn ?? '') || b.updatedAt.localeCompare(a.updatedAt))

  return (
    <section className="flex flex-col gap-3" aria-label="Itens e produtos">
      <h2 className="m-0 font-display text-xl font-semibold">Itens e produtos</h2>
      <div className="flex flex-wrap items-center gap-2">
        <FavFilter on={onlyFav} onChange={setOnlyFav} label="Só os itens favoritos" />
        {shared === null && <SearchBox value={q} onChange={setQ} label="Buscar nos itens" />}
        <select className="select-sm" aria-label="Categoria do item" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">Todas as categorias</option>
          {cats.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select className="select-sm" aria-label="Lugar do item" value={placeId} onChange={(e) => setPlaceId(e.target.value)}>
          <option value="">Todos os lugares</option>
          {withPlace.map((id) => (
            <option key={id || '-'} value={id || '-'}>
              {id ? placeName(id) ?? 'Lugar excluído' : 'Sem lugar (produtos)'}
            </option>
          ))}
        </select>
        <Button size="sm" className="ml-auto" onClick={() => setDraft({ placeId: null, status: 'experimentei' })}>
          <Plus /> Item ou produto
        </Button>
      </div>
      {!shown.length ? (
        <p className="item-empty">{tried.length ? 'Nada com esse filtro.' : 'Os pratos, bebidas, sobremesas e produtos que você marcar como “Já experimentei” aparecem aqui com a sua nota. Ponha pelo cardápio de um lugar ou pelo botão “+ Item ou produto”.'}</p>
      ) : (
        <ul className="ireview-list" aria-label="Itens avaliados">
          {shown.map((i) => (
            <li key={i.id} className="ireview">
              <button type="button" className="ireview-pic" onClick={() => setOpen(i)} aria-label={`Abrir ${i.name}`}>
                <Photo src={i.photo} alt="" fallback={<span className="pitem-letter" aria-hidden>{i.name.slice(0, 1).toUpperCase()}</span>} />
              </button>
              <div className="ireview-body">
                <span className="flex items-start gap-2">
                  <button type="button" className="ireview-name flex-1" onClick={() => setOpen(i)}>
                    {i.name}
                  </button>
                  <ItemFav item={i} />
                </span>
                <span className="pitem-meta">
                  {i.category && <span>{i.category}</span>}
                  {i.triedOn && <span>{shortDate(i.triedOn)}</span>}
                  {i.pricePaid != null ? <span>paguei {priceLabel(i.pricePaid)}</span> : i.price != null ? <span>{priceLabel(i.price)} no cardápio</span> : null}
                </span>
                {i.placeId && placeName(i.placeId) && (
                  <button type="button" className="ireview-place" onClick={() => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'lugar', id: i.placeId! }, search: { aba: 'desejos' } } as never)}>
                    <MapPin aria-hidden /> {placeName(i.placeId)}
                  </button>
                )}
                {i.rating ? <Stars value={i.rating} /> : <small className="text-muted">sem nota</small>}
                {i.comments && <p className="m-0 text-sm">{i.comments}</p>}
                {(i.pros || i.cons) && (
                  <span className="ireview-pc">
                    {i.pros && <span>+ {i.pros}</span>}
                    {i.cons && <span>− {i.cons}</span>}
                  </span>
                )}
                {(i.buyAgain || i.recommend) && (
                  <span className="pitem-meta">
                    {i.buyAgain && <span>De novo: {YES_MAYBE_NO_LABELS[i.buyAgain]}</span>}
                    {i.recommend && <span>Recomendaria: {YES_MAYBE_NO_LABELS[i.recommend]}</span>}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <PlaceItemDialog item={open} draft={draft} onOpenChange={(o) => !o && (setOpen(null), setDraft(null))} />
    </section>
  )
}

/** Avaliações › Lugares: cada lugar visitado com foto, categoria, nota geral, datas das visitas, gastos e itens avaliados. */
export function PlaceReviewCards() {
  const places = useCollection('places').data ?? []
  const items = useCollection('place_items').data ?? []
  const links = useCollection('entity_links').data ?? []
  const expenses = useCollection('fin_expenses').data ?? []
  const navigate = useNavigate()
  const visited = places.filter((p) => p.status === 'visitado' || (p.visits ?? []).length).sort((a, b) => (b.visitedOn ?? '').localeCompare(a.visitedOn ?? ''))
  if (!visited.length) return null
  return (
    <section className="flex flex-col gap-2" aria-label="Seus lugares">
      <h2 className="m-0 font-display text-xl font-semibold">Seus lugares</h2>
      <div className="plrev-grid">
        {visited.map((p) => {
          const mine = items.filter((i) => i.placeId === p.id)
          const m = placeMoney(p, mine, visitExpenses(p.id, expenses, links).spentOf)
          const s = placeScore(p)
          const dates = [...(p.visits ?? [])].map((v) => v.date).sort().reverse()
          const rated = mine.filter((i) => i.status === 'experimentei').length
          return (
            <button key={p.id} type="button" className="plrev" onClick={() => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'lugar', id: p.id }, search: { aba: 'avaliacao' } } as never)} aria-label={`Avaliações de ${p.name}`}>
              <span className="plrev-pic">
                <Photo src={p.photo ?? p.photos[0]} alt="" fallback={<MapPin aria-hidden />} />
              </span>
              <span className="plrev-body">
                <b>{p.name}</b>
                <small className="text-muted">{[p.kind, p.city].filter(Boolean).join(' · ')}</small>
                {s.score ? <Stars value={s.score} /> : <small className="text-muted">sem nota</small>}
                <small className="text-muted">
                  {dates.length ? `${dates.length} ${dates.length === 1 ? 'visita' : 'visitas'} · última ${shortDate(dates[0]!)}` : p.visitedOn ? `fui em ${shortDate(p.visitedOn)}` : ''}
                  {m.spent ? ` · gastei ${priceLabel(m.spent)}` : ''}
                  {rated ? ` · ${rated} ${rated === 1 ? 'item avaliado' : 'itens avaliados'}` : ''}
                </small>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
