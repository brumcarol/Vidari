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
import { ReviewMini, ReviewParts, ReviewWait } from '../reviews/ReviewFeature'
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
  const written = visited.filter((p) => !pending.includes(p))
  const itemCats = [...new Set(tried.map((i) => i.category).filter((c): c is string => !!c))].sort()
  const inTime = (d: string | null | undefined) => !when || (d ?? '').startsWith(when === 'mes' ? today.slice(0, 7) : today.slice(0, 4))
  const enough = (n: number | null | undefined) => !stars || (n ?? 0) >= Number(stars)
  const nameOf = (id: string | null | undefined) => places.find((p) => p.id === id)?.name ?? ''
  const okItem = (i: PlaceItem) => (!onlyFav || !!i.favorite) && (!cat || i.category === cat) && enough(i.rating) && inTime(i.triedOn) && matchesQuery([i.name, i.category, i.comments, i.pros, i.cons, nameOf(i.placeId)].filter(Boolean).join(' '), q)
  const okPlace = (p: Place) => !cat && (!onlyFav || !!p.favorite) && enough(placeScore(p).score) && inTime(lastDay(p)) && matchesQuery([deepText(p), deepText(reviewOf(p))].join(' '), q)
  const shownItems = tried.filter(okItem).sort((a, b) => (b.triedOn ?? '').localeCompare(a.triedOn ?? '') || b.updatedAt.localeCompare(a.updatedAt))
  const shownPlaces = (part === 'escrever' ? pending : written).filter(okPlace)
  const write = (p: Place) => setWriter(placeTarget(p, (id, rating) => updatePlace.mutate({ id, patch: { rating } })))
  const read = (id: string) => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'avaliacao', id } } as never)

  const itemCard = (i: PlaceItem) => (
    <ReviewMini
      key={i.id}
      d={{ name: i.name, kind: [i.category ?? 'Item', nameOf(i.placeId)].filter(Boolean).join(' · '), color: ITEM_COLOR, image: i.photo ?? i.photos[0], rating: i.rating, quote: i.comments, meta: [i.triedOn ? shortDate(i.triedOn) : null, i.pricePaid != null ? `paguei ${priceLabel(i.pricePaid)}` : null].filter(Boolean).join(' · ') }}
      onRead={() => read(itemReadId(i.id))}
      extra={<ItemFav item={i} />}
    />
  )
  const colorOf = (p: Place) => placeCatOf(cats, p.kind)?.color ?? '#b8486a'
  const seePlace = (p: Place) => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'lugar', id: p.id } } as never)
  const placeMini = (p: Place) => {
    const r = reviewOf(p)
    return <ReviewMini key={p.id} d={{ name: p.name, kind: [p.kind ?? 'Lugar', p.city].filter(Boolean).join(' · '), color: colorOf(p), image: p.photo ?? p.photos[0], rating: placeScore(p).score ?? r?.rating, quote: r?.answers.frase?.trim() || p.review.liked, meta: factsOf(p) }} onRead={() => (r ? read(r.id) : seePlace(p))} />
  }

  /** "fui em 12 de dez · 2 visitas · gastei R$ 95" */
  const factsOf = (p: Place) => {
    const spent = placeMoney(p, [], visitExpenses(p.id, expenses, links).spentOf).spent
    const n = (p.visits ?? []).length
    const day = lastDay(p)
    return [day ? `fui em ${shortDate(day)}` : null, n ? `${n} ${n === 1 ? 'visita' : 'visitas'}` : null, spent ? `gastei ${priceLabel(spent)}` : null].filter(Boolean).join(' · ')
  }

  const feature = (p: Place) => {
    const r = reviewOf(p)
    const sc = placeScore(p).score ?? r?.rating ?? null
    const quote = r?.answers.frase?.trim() || [...(p.visits ?? [])].sort((a, b) => b.date.localeCompare(a.date)).find((v) => v.experience)?.experience || p.review.liked
    return (
      <article className="xfeat" style={{ '--c': colorOf(p) } as React.CSSProperties} aria-label={`Avaliação de ${p.name}`}>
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
          <small>{factsOf(p)}</small>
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
            <button type="button" className="xfeat-btn" onClick={() => seePlace(p)} aria-label={`Ver ${p.name}`}>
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
    { id: 'tudo', label: 'Tudo', n: written.length + tried.length },
    { id: 'lugares', label: 'Lugares', n: written.length },
    { id: 'itens', label: 'Itens', n: tried.length },
  ]
  const nothing = part === 'tudo' ? !groups.length : part === 'itens' ? !shownItems.length : !shownPlaces.length
  return (
    <section className="flex flex-col gap-4" aria-label="Avaliações do Explorar">
      <ReviewParts done={written.length + tried.length} todo={pending.length} drafts={pending.filter((p) => reviewOf(p)).length} value={part === 'escrever' ? 'escrever' : 'escritas'} onPick={(v) => setPart(v === 'escrever' ? 'escrever' : 'tudo')} />
      <div className="xbar">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mostrar">
          {(part === 'escrever' ? [{ id: 'escrever' as Part, label: 'Tudo', n: pending.length }] : PARTS).map((p) => (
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
      {nothing && <p className={part !== 'escrever' && !written.length && !tried.length ? 'card m-0 text-sm text-muted' : 'item-empty'}>{part === 'escrever' && !pending.length ? 'Nada pendente. Quando você marcar um lugar como visitado, ele aparece aqui pedindo a avaliação.' : (part === 'escrever' ? pending : [...written, ...tried]).length ? 'Nada com esse filtro.' : 'As avaliações dos lugares e os itens que você marcar como “Já experimentei” aparecem aqui, com a sua nota.' + (part !== 'itens' && pending.length ? ` ${pending.length === 1 ? 'Um lugar visitado espera' : `${pending.length} lugares visitados esperam`} a sua avaliação: toque em “para escrever”.` : '')}</p>}
      {part === 'escrever' && shownPlaces.length > 0 && (
        <ul className="rv-waits" aria-label="Para escrever">
          {shownPlaces.map((p) => {
            const begun = !!reviewOf(p)
            return <ReviewWait key={p.id} d={{ name: p.name, kind: p.kind ?? 'Lugar', color: colorOf(p), image: p.photo ?? p.photos[0], meta: begun ? 'começada' : factsOf(p) }} draft={begun} onWrite={() => write(p)} onSee={() => seePlace(p)} />
          })}
        </ul>
      )}
      {part === 'lugares' && shownPlaces[0] && feature(shownPlaces[0])}
      {part === 'lugares' && shownPlaces.length > 1 && <ul className="rv-lines">{shownPlaces.slice(1).map(placeMini)}</ul>}
      {part === 'itens' && shownItems.length > 0 && (
        <ul className="rv-lines" aria-label="Itens avaliados">
          {shownItems.map(itemCard)}
        </ul>
      )}
      {groups.map((g, i) => (
        <section key={g.p?.id ?? 'sem'} className="flex flex-col gap-3" aria-label={g.p ? g.p.name : 'Sem lugar'}>
          {g.p && g.big && i === 0 ? (
            feature(g.p)
          ) : (
            <>
              <div className="pm-tt">
                <h2>{g.p?.name ?? 'Produtos sem lugar'}</h2>
                {g.p && !g.big && <span>{factsOf(g.p)}</span>}
              </div>
              {g.p && g.big && <ul className="rv-lines">{placeMini(g.p)}</ul>}
            </>
          )}
          {g.list.length > 0 && (
            <ul className="rv-lines is-in" aria-label={g.p ? `O que pedi em ${g.p.name}` : 'Itens sem lugar'}>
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
