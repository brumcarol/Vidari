import type { ReactNode } from 'react'
import { MapPin, Pencil } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useCollection } from '@/data/hooks'
import type { Review } from '@/domain/entities'
import { answeredList } from '@/domain/review-questions'
import { placeScore, visitLines } from '@/domain/places'
import { reviewLabel } from '@/domain/watch'
import { dateWithWeekday, localDayOf } from '@/lib/format'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { priceLabel } from '../house/WishDialog'
import { Stars } from '../watch/parts'
import { LinkChips } from './MeLembra'

const EMPTY: never[] = []
const ASPECT_NAMES: Record<string, string> = { historia: 'História', personagens: 'Personagens', visual: 'Visual', trilha: 'Trilha sonora', final: 'Final', escrita: 'Escrita', ritmo: 'Ritmo', ambiente: 'Ambiente', atendimento: 'Atendimento', qualidade: 'Comida e qualidade', preco: 'Preço' }
export const noteLabel = (n: number) => n.toLocaleString('pt-BR')

export type DiaryItem = { id: string; name: string; photo: string | null | undefined; price: number | null | undefined; rating: number | null | undefined }
export interface DiaryData {
  label: string
  eyebrow?: string
  name: string
  image?: string | null
  /** o que aparece sem foto (nas receitas, o prato) */
  fallback?: ReactNode
  /** capa em pé (filme, livro) ou foto larga (lugar, item, álbum) */
  tall?: boolean
  rating?: number | null
  sub?: string | null
  feelings?: string[]
  aspects?: [string, number][]
  quote?: string | null
  qa: { q: string; a: string }[]
  ordered?: DiaryItem[]
  links?: Review['links']
}

/** Um item pedido, em bloco com foto, valor e nota. */
export function OrderedBlock({ item, sub, onOpen }: { item: DiaryItem; sub?: ReactNode; onOpen?: () => void }) {
  const inner = (
    <>
      <span className="oitem-pic">
        <Photo src={item.photo} alt="" fallback={<span aria-hidden>{item.name.slice(0, 1).toUpperCase()}</span>} />
      </span>
      <span className="oitem-t">
        <b>{item.name}</b>
        {(sub || item.price != null) && <small>{sub ?? priceLabel(item.price)}</small>}
        <Stars value={item.rating} />
      </span>
    </>
  )
  return onOpen ? (
    <button type="button" className="oitem" onClick={onOpen} aria-label={`Abrir ${item.name}`}>
      {inner}
    </button>
  ) : (
    <div className="oitem">{inner}</div>
  )
}

/** Ler uma avaliação: página de diário em duas partes (prévia aprovada em 22/12). Vale para tudo que ela avalia. */
export function ReviewDiary({ d, onEdit, editLabel = 'Editar', onOpenItem, actions }: { d: DiaryData; onEdit?: () => void; editLabel?: string; onOpenItem?: (id: string) => void; actions?: ReactNode }) {
  return (
    <article className="rdiary" aria-label={d.label}>
      <aside className="rdiary-l">
        <span className={cn('rdiary-pic', d.tall && 'is-tall', !d.image && !d.fallback && 'is-empty')}>
          <Photo src={d.image} alt="" fallback={d.fallback ?? (d.tall ? <span aria-hidden>{d.name}</span> : <MapPin aria-hidden />)} />
        </span>
        {d.rating ? (
          <>
            <b className="rdiary-n">{noteLabel(d.rating)}</b>
            <Stars value={d.rating} />
          </>
        ) : null}
        <h2>{d.name}</h2>
        {d.sub && <small>{d.sub}</small>}
        {!!d.feelings?.length && (
          <div className="rdiary-feel" aria-label="Como me senti">
            {d.feelings.map((f) => (
              <span key={f}>{f}</span>
            ))}
          </div>
        )}
        {!!d.aspects?.length && (
          <div className="rdiary-asps" aria-label="Notas por aspecto">
            {d.aspects.map(([k, v]) => (
              <div key={k} className="rdiary-asp">
                <span>{ASPECT_NAMES[k] ?? k}</span>
                <i aria-hidden>
                  <u style={{ width: `${v * 20}%` }} />
                </i>
                <b>{noteLabel(v)}</b>
              </div>
            ))}
          </div>
        )}
      </aside>
      <div className="rdiary-r">
        <header>
          <span className="rdiary-eye">{d.eyebrow ?? 'Minha avaliação'}</span>
          <span className="ml-auto flex flex-wrap gap-2">
            {actions}
            {onEdit && (
              <Button size="sm" variant="secondary" onClick={onEdit}>
                <Pencil /> {editLabel}
              </Button>
            )}
          </span>
        </header>
        {d.quote && <p className="rdiary-q">“{d.quote.trim()}”</p>}
        {d.qa.map((x) => (
          <section key={x.q}>
            <h3>{x.q}</h3>
            <p>{x.a}</p>
          </section>
        ))}
        {!d.quote && !d.qa.length && <p className="text-muted">Ainda sem respostas escritas. Toque em {editLabel} para contar como foi.</p>}
        {!!d.ordered?.length && (
          <section>
            <h3>O que pedi</h3>
            <div className="oitems">
              {d.ordered.map((i) => (
                <OrderedBlock key={i.id} item={i} onOpen={onOpenItem && (() => onOpenItem(i.id))} />
              ))}
            </div>
          </section>
        )}
        {!!d.links?.length && (
          <section>
            <h3>Me lembra</h3>
            <LinkChips links={d.links} />
          </section>
        )}
      </div>
    </article>
  )
}

/** A avaliação guiada pronta para ler: a capa, o nome e o resto vêm da coisa avaliada. */
export function useReviewDiary(): (r: Review, heading?: string) => DiaryData {
  const titles = useCollection('titles').data ?? EMPTY
  const franchises = useCollection('franchises').data ?? EMPTY
  const books = useCollection('books').data ?? EMPTY
  const sagas = useCollection('sagas').data ?? EMPTY
  const albums = useCollection('music_albums').data ?? EMPTY
  const places = useCollection('places').data ?? EMPTY
  const items = useCollection('place_items').data ?? EMPTY
  const wishes = useCollection('wishlist_items').data ?? EMPTY
  const shop = useCollection('shop_items').data ?? EMPTY
  return (r, heading) => {
    const qa = answeredList(r.targetType, r.answers)
    const lead = qa.find((x) => x.a === r.answers.frase) ?? qa.find((x) => x.a.length <= 180) ?? null
    const day = r.finishedOn ?? (r.updatedAt ? localDayOf(r.updatedAt) : null)
    let when = day ? dateWithWeekday(day) : null
    let name: string
    let image: string | null | undefined
    let ordered: DiaryItem[] | undefined
    let by: string | null | undefined
    let rating = r.rating
    const tall = !['lugar', 'album', 'desejo', 'compra'].includes(r.targetType)
    if (r.targetType === 'livro') {
      const b = books.find((x) => x.id === r.targetId)
      name = b?.title ?? 'Livro'
      image = b?.cover
      by = b?.author
    } else if (r.targetType === 'saga') {
      const s = sagas.find((x) => x.id === r.targetId)
      name = s?.name ?? 'Saga'
      image = s?.cover ?? books.find((b) => b.sagaId === r.targetId)?.cover
      by = s?.author
    } else if (r.targetType === 'album') {
      const a = albums.find((x) => x.id === r.targetId)
      name = a?.title ?? 'Álbum'
      image = a?.cover
      by = a?.artist
    } else if (r.targetType === 'desejo') {
      const w = wishes.find((x) => x.id === r.targetId)
      name = w?.title ?? 'Desejo'
      image = w?.image
      by = w?.store
    } else if (r.targetType === 'compra') {
      const c = shop.find((x) => x.id === r.targetId)
      name = c?.name ?? 'Compra'
      image = c?.image
      by = c?.boughtStore ?? c?.store
    } else if (r.targetType === 'lugar') {
      const p = places.find((x) => x.id === r.targetId)
      name = p?.name ?? 'Lugar'
      image = p?.photo ?? p?.photos[0]
      const visits = [...(p?.visits ?? [])].sort((a, b) => b.date.localeCompare(a.date))
      const last = visits[0]
      if (last) when = [dateWithWeekday(last.date), last.withWhom ? `com ${last.withWhom}` : null].filter(Boolean).join(', ')
      rating = r.rating ?? (p ? placeScore(p).score : null)
      // o que pediu: os itens das visitas (cada um uma vez, com a vez mais nova) e os avaliados do lugar
      const seen = new Map<string, DiaryItem>()
      for (const v of visits)
        for (const l of visitLines(v)) {
          const it = items.find((i) => i.id === l.id)
          if (it && !seen.has(l.id)) seen.set(l.id, { id: it.id, name: it.name, photo: it.photo, price: l.price ?? it.pricePaid ?? it.price, rating: it.rating ?? l.rating })
        }
      for (const it of items) if (it.placeId === r.targetId && it.status === 'experimentei' && !seen.has(it.id)) seen.set(it.id, { id: it.id, name: it.name, photo: it.photo, price: it.pricePaid ?? it.price, rating: it.rating })
      ordered = [...seen.values()]
    } else {
      name = reviewLabel(r, titles, franchises).label
      image = (r.targetType === 'franquia' ? titles.find((t) => t.franchiseId === r.targetId) : titles.find((t) => t.id === r.targetId))?.poster
    }
    return {
      label: heading ?? 'Avaliação',
      eyebrow: r.status === 'rascunho' ? 'Minha avaliação · começada' : 'Minha avaliação',
      name,
      image,
      tall,
      rating,
      sub: [by, when].filter(Boolean).join(' · ') || null,
      feelings: r.feelings,
      aspects: Object.entries(r.aspects),
      quote: lead?.a ?? null,
      qa: qa.filter((x) => x !== lead),
      ordered,
      links: r.links,
    }
  }
}
