import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { MapPin, Pencil, Plus } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useCollection, useUpdate } from '@/data/hooks'
import type { Place, PlaceItem, Review } from '@/domain/entities'
import { placeCatOf, placeMoney, placeScore, visitExpenses } from '@/domain/places'
import { findReview } from '@/domain/watch'
import { deepText, matchesQuery } from '@/lib/search'
import { todayISO } from '@/lib/format'
import { FavFilter } from '../common/FavFilter'
import { SearchBox } from '../common/SearchBox'
import { priceLabel } from '../house/WishDialog'
import { noteLabel } from '../reviews/ReviewDiary'
import { itemReadId } from '../reviews/ReviewReadPage'
import { placeTarget, type ReviewSearch } from '../reviews/ReviewsHub'
import { FilterSelect, Stars } from '../watch/parts'
import { ReviewWriter, type WriterTarget } from '../watch/ReviewWriter'
import { Photo } from './PhotoField'
import { PlaceItemDialog, type PlaceItemDraft } from './PlaceItemDialog'
import { ITEM_COLOR } from './PlaceItemPage'
import { ItemFav } from './PlaceSections'
import { usePlaceCats } from './usePlaceCats'
import { shortDate } from './visit'

const EMPTY: never[] = []
type Part = 'tudo' | 'lugares' | 'itens' | 'escrever'

/**
 * Avaliações do Explorar (prévia aprovada em 22/12): cada lugar num cartão largo e, embaixo dele, o que ela
 * pediu ou comprou lá em cartões menores com foto. Os produtos sem lugar vêm no fim.
 */
export function PlaceReviews() {
  const places = useCollection('places').data ?? EMPTY
  const items = useCollection('place_items').data ?? EMPTY
  const reviews = useCollection('reviews').data ?? EMPTY
  const links = useCollection('entity_links').data ?? EMPTY
  const expenses = useCollection('fin_expenses').data ?? EMPTY
  const updatePlace = useUpdate('places')
  const { cats } = usePlaceCats()
  const navigate = useNavigate()
  const rs = useSearch({ strict: false }) as ReviewSearch
  const [part, setPart] = useState<Part>(rs.aba === 'escrever' ? 'escrever' : 'tudo')
  const [q, setQ] = useState('')
  const [stars, setStars] = useState('')
  const [when, setWhen] = useState('')
  const [cat, setCat] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [draft, setDraft] = useState<PlaceItemDraft | null>(null)
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const today = todayISO()

  const reviewOf = (p: Place) => findReview(reviews, { targetType: 'lugar', targetId: p.id }) as Review | null
  const lastDay = (p: Place) => [...(p.visits ?? []).map((v) => v.date), p.visitedOn ?? ''].sort().at(-1) || null
  const visited = places.filter((p) => p.status === 'visitado' || (p.visits ?? []).length).sort((a, b) => (lastDay(b) ?? '').localeCompare(lastDay(a) ?? ''))
  const tried = items.filter((i) => i.status === 'experimentei')
  const pending = visited.filter((p) => reviewOf(p)?.status !== 'feita')
  const itemCats = [...new Set(tried.map((i) => i.category).filter((c): c is string => !!c))].sort()
  const inTime = (d: string | null | undefined) => !when || (d ?? '').startsWith(when === 'mes' ? today.slice(0, 7) : today.slice(0, 4))
  const enough = (n: number | null | undefined) => !stars || (n ?? 0) >= Number(stars)
  const nameOf = (id: string | null | undefined) => places.find((p) => p.id === id)?.name ?? ''
  const okItem = (i: PlaceItem) => (!onlyFav || !!i.favorite) && (!cat || i.category === cat) && enough(i.rating) && inTime(i.triedOn) && matchesQuery([i.name, i.category, i.comments, i.pros, i.cons, nameOf(i.placeId)].filter(Boolean).join(' '), q)
  const okPlace = (p: Place) => !cat && (!onlyFav || !!p.favorite) && enough(placeScore(p).score) && inTime(lastDay(p)) && matchesQuery([deepText(p), deepText(reviewOf(p))].join(' '), q)
  const shownItems = tried.filter(okItem).sort((a, b) => (b.triedOn ?? '').localeCompare(a.triedOn ?? '') || b.updatedAt.localeCompare(a.updatedAt))
  const shownPlaces = (part === 'escrever' ? pending : visited).filter(okPlace)
  const write = (p: Place) => setWriter(placeTarget(p, (id, rating) => updatePlace.mutate({ id, patch: { rating } })))
  const read = (id: string) => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'avaliacao', id } } as never)

  const itemCard = (i: PlaceItem) => (
    <li key={i.id} className="xcard" style={{ '--c': ITEM_COLOR } as React.CSSProperties}>
      <button type="button" className="xcard-main" onClick={() => read(itemReadId(i.id))} aria-label={`Ler a avaliação de ${i.name}`}>
        <span className="xcard-pic">
          <Photo src={i.photo ?? i.photos[0]} alt="" fallback={<span aria-hidden>{i.name.slice(0, 1).toUpperCase()}</span>} />
        </span>
        <span className="xcard-t">
          <small className="xcard-k">{[i.category ?? 'Item', nameOf(i.placeId)].filter(Boolean).join(' · ')}</small>
          <b>{i.name}</b>
          {i.rating ? <Stars value={i.rating} /> : <small>sem nota</small>}
          {i.comments && <span className="xcard-q">“{i.comments}”</span>}
          <small>{[i.triedOn ? shortDate(i.triedOn) : null, i.pricePaid != null ? `paguei ${priceLabel(i.pricePaid)}` : null].filter(Boolean).join(' · ')}</small>
        </span>
      </button>
      <ItemFav item={i} className="xcard-fav" />
    </li>
  )

  const feature = (p: Place) => {
    const r = reviewOf(p)
    const sc = placeScore(p).score ?? r?.rating ?? null
    const spent = placeMoney(p, [], visitExpenses(p.id, expenses, links).spentOf).spent
    const n = (p.visits ?? []).length
    const day = lastDay(p)
    const quote = r?.answers.frase?.trim() || [...(p.visits ?? [])].sort((a, b) => b.date.localeCompare(a.date)).find((v) => v.experience)?.experience || p.review.liked
    return (
      <article className="xfeat" style={{ '--c': placeCatOf(cats, p.kind)?.color ?? '#b8486a' } as React.CSSProperties} aria-label={`Avaliação de ${p.name}`}>
        <span className="xfeat-pic">
          <Photo src={p.photo ?? p.photos[0]} alt="" fallback={<MapPin aria-hidden />} />
        </span>
        <div className="xfeat-t">
          <small>{[p.kind ?? 'Lugar', p.city].filter(Boolean).join(' · ')}</small>
          <h2>{p.name}</h2>
          {sc ? (
            <span className="flex items-center gap-2">
              <Stars value={sc} />
              <b>{noteLabel(sc)}</b>
            </span>
          ) : null}
          {quote && <p className="xfeat-q">“{quote}”</p>}
          <small>{[day ? `fui em ${shortDate(day)}` : null, n ? `${n} ${n === 1 ? 'visita' : 'visitas'}` : null, spent ? `gastei ${priceLabel(spent)}` : null].filter(Boolean).join(' · ')}</small>
          <span className="xfeat-acts">
            {r ? (
              <button type="button" className="xfeat-btn is-main" onClick={() => read(r.id)} aria-label={`Ler a avaliação de ${p.name}`}>
                Ler a avaliação
              </button>
            ) : null}
            {r?.status !== 'feita' && (
              <button type="button" className={r ? 'xfeat-btn' : 'xfeat-btn is-main'} onClick={() => write(p)} aria-label={`${r ? 'Continuar' : 'Escrever'}: ${p.name}`}>
                <Pencil aria-hidden /> {r ? 'Continuar' : 'Escrever'}
              </button>
            )}
            <button type="button" className="xfeat-btn" onClick={() => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'lugar', id: p.id } } as never)} aria-label={`Ver ${p.name}`}>
              Ver o lugar
            </button>
          </span>
        </div>
      </article>
    )
  }

  // “Tudo”: o lugar com as coisas dele; um lugar que não passa no filtro ainda aparece pelo nome, em cima dos itens
  const groups: { p: Place | null; big: boolean; list: PlaceItem[] }[] = []
  if (part === 'tudo') {
    for (const p of [...visited, ...places.filter((x) => !visited.includes(x))]) {
      const list = shownItems.filter((i) => i.placeId === p.id)
      const big = shownPlaces.includes(p)
      if (big || list.length) groups.push({ p, big, list })
    }
    const loose = shownItems.filter((i) => !places.some((p) => p.id === i.placeId))
    if (loose.length) groups.push({ p: null, big: false, list: loose })
  }
  const PARTS: { id: Part; label: string; n: number }[] = [
    { id: 'tudo', label: 'Tudo', n: visited.length + tried.length },
    { id: 'lugares', label: 'Lugares', n: visited.length },
    { id: 'itens', label: 'Itens', n: tried.length },
    { id: 'escrever', label: 'Para escrever', n: pending.length },
  ]
  const nothing = part === 'tudo' ? !groups.length : part === 'itens' ? !shownItems.length : !shownPlaces.length
  return (
    <section className="flex flex-col gap-4" aria-label="Avaliações do Explorar">
      <div className="xbar">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mostrar">
          {PARTS.map((p) => (
            <button key={p.id} type="button" className="chip" aria-pressed={part === p.id} onClick={() => setPart(p.id)}>
              {p.label} · {p.n}
            </button>
          ))}
        </div>
        <div className="xbar-find">
          <SearchBox className="tb-search" value={q} onChange={setQ} label="Buscar nas avaliações" />
          <Button size="sm" onClick={() => setDraft({ placeId: null, status: 'experimentei' })}>
            <Plus /> Item
          </Button>
        </div>
        <div className="xbar-filters">
          <FavFilter on={onlyFav} onChange={setOnlyFav} label="Só as favoritas" />
          {itemCats.length > 0 && part !== 'lugares' && part !== 'escrever' && <FilterSelect label="Categoria do item" value={cat} onChange={setCat} options={itemCats.map((c) => ({ value: c, label: c }))} />}
          <FilterSelect label="Nota" value={stars} onChange={setStars} options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: n === 5 ? '5 estrelas' : `${n} ou mais` }))} />
          <FilterSelect label="Quando" value={when} onChange={setWhen} options={[{ value: 'mes', label: 'Este mês' }, { value: 'ano', label: 'Este ano' }]} />
        </div>
      </div>
      {nothing && <p className="item-empty">{part === 'escrever' && !pending.length ? 'Nada pendente. Quando você marcar um lugar como visitado, ele aparece aqui pedindo a avaliação.' : visited.length + tried.length ? 'Nada com esse filtro.' : 'Quando você registrar uma visita ou marcar um item como “Já experimentei”, aparece aqui com a sua nota.'}</p>}
      {(part === 'lugares' || part === 'escrever') && shownPlaces.map((p) => <div key={p.id}>{feature(p)}</div>)}
      {part === 'itens' && shownItems.length > 0 && (
        <ul className="xcards" aria-label="Itens avaliados">
          {shownItems.map(itemCard)}
        </ul>
      )}
      {groups.map((g) => (
        <section key={g.p?.id ?? 'sem'} className="xgroup" aria-label={g.p ? g.p.name : 'Sem lugar'}>
          {g.p && g.big ? feature(g.p) : <h2 className="xgroup-h">{g.p?.name ?? 'Produtos sem lugar'}</h2>}
          {g.list.length > 0 && (
            <ul className="xcards" aria-label={g.p ? `O que pedi em ${g.p.name}` : 'Itens sem lugar'}>
              {g.list.map(itemCard)}
            </ul>
          )}
        </section>
      ))}
      <PlaceItemDialog item={null} draft={draft} onOpenChange={(o) => !o && setDraft(null)} />
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
    </section>
  )
}
