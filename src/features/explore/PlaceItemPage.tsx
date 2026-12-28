import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Coffee, ExternalLink, Pencil, PenLine, Plus, ShoppingBag, Sparkles, Utensils } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useCollection } from '@/data/hooks'
import { PLACE_ITEM_KIND_LABELS, PLACE_ITEM_STATUS_LABELS, YES_MAYBE_NO_LABELS, type Place, type PlaceItem } from '@/domain/entities'
import { isFoodPlace, itemKindOf, itemTimes } from '@/domain/places'
import { dateWithWeekday } from '@/lib/format'
import { Empty, ItemBadge, ItemBody, ItemHero, ItemPage, ItemTabs, Panel, Props, useGoBack } from '../item/ItemShell'
import { useInPeek, useInSide } from '../item/peek'
import { priceLabel } from '../house/WishDialog'
import { LinksPanel } from '../links/LinksPanel'
import { noteLabel, ReviewDiary, type DiaryData } from '../reviews/ReviewDiary'
import { Stars } from '../watch/parts'
import { Photo } from './PhotoField'
import { PlaceItemDialog } from './PlaceItemDialog'
import { HomeRecipeButton } from './HomeRecipe'
import { ItemFav } from './PlaceSections'
import { VisitWindow } from './VisitWindow'
import { shortDate } from './visit'

export const ITEM_COLOR = '#8d5a86'
const KIND_ICONS = { comida: Utensils, bebida: Coffee, produto: ShoppingBag, experiencia: Sparkles } as const
type Tab = 'vezes' | 'avaliacao' | 'fotos' | 'ligacoes'

/** A avaliação de um item, pronta para a página de diário. */
export function itemDiary(i: PlaceItem, place: Place | null): DiaryData {
  return {
    label: `Avaliação de ${i.name}`,
    name: i.name,
    image: i.photo ?? i.photos[0],
    rating: i.rating,
    sub: [place?.name, i.triedOn ? dateWithWeekday(i.triedOn) : null].filter(Boolean).join(' · ') || null,
    quote: i.comments,
    qa: [
      { q: 'Gostei', a: i.pros ?? '' },
      { q: 'Não gostei tanto', a: i.cons ?? '' },
      { q: 'Pediria ou compraria de novo?', a: i.buyAgain ? YES_MAYBE_NO_LABELS[i.buyAgain] : '' },
      { q: 'Recomendaria?', a: i.recommend ? YES_MAYBE_NO_LABELS[i.recommend] : '' },
    ].filter((x) => x.a.trim()),
  }
}

/** O que ela provou ou comprou num lugar: pequena, lateral e grande (22/12). */
export function PlaceItemPage({ id, tab: initial }: { id: string; tab?: string }) {
  const q = useCollection('place_items')
  const places = useCollection('places').data ?? []
  const navigate = useNavigate()
  const back = useGoBack(() => navigate({ to: '/explorar/avaliacoes' } as never))
  const peek = useInPeek()
  const side = useInSide()
  const [tab, setTab] = useState<Tab>(initial === 'avaliacao' ? 'avaliacao' : 'vezes')
  const [editing, setEditing] = useState<'editar' | 'avaliar' | null>(null)
  const [again, setAgain] = useState(false)
  const i = (q.data ?? []).find((x) => x.id === id)
  if (!i)
    return (
      <ItemPage color={ITEM_COLOR} label="Não encontrado">
        <ItemHero back={{ label: 'Voltar', onClick: back }} kind="Item" title={q.isLoading ? 'Carregando…' : 'Este item não existe mais'} />
      </ItemPage>
    )
  const place = places.find((p) => p.id === i.placeId) ?? null
  const mine = (q.data ?? []).filter((x) => x.placeId === i.placeId)
  const food = isFoodPlace(place?.kind)
  const kind = itemKindOf(i, food)
  const Icon = KIND_ICONS[kind]
  const tried = i.status === 'experimentei'
  // “pedi” para comida e bebida; “comprei” para produto; “fiz” para experiência
  const verb = kind === 'produto' ? 'comprei' : kind === 'experiencia' ? 'fiz' : 'pedi'
  const times = itemTimes(i, place)
  const count = times.reduce((n, t) => n + t.qty, 0)
  const spent = times.reduce((n, t) => n + (t.price ?? 0) * t.qty, 0)
  const photos = [i.photo, ...i.photos].filter((x, n, a): x is string => !!x && a.indexOf(x) === n)
  const status = tried ? (kind === 'produto' ? 'Já comprei' : 'Já provei') : PLACE_ITEM_STATUS_LABELS[i.status]
  const vezes = count ? `${verb} ${count} ${count === 1 ? 'vez' : 'vezes'}` : null
  const placeLink = place ? (
    <button type="button" className="item-inline-link" onClick={() => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'lugar', id: place.id } } as never)}>
      {place.name}
    </button>
  ) : null
  const has = !!(i.rating || i.comments || i.pros || i.cons)
  const review = (
    <section className="ih-box" aria-label="Minha avaliação">
      <h2>Minha avaliação</h2>
      {i.rating ? (
        <>
          <b className="ih-num">{noteLabel(i.rating)}</b>
          <Stars value={i.rating} />
        </>
      ) : null}
      {i.comments && <p className="ih-q">“{i.comments}”</p>}
      {i.buyAgain && <small>{kind === 'produto' ? 'Compraria' : 'Pediria'} de novo: {YES_MAYBE_NO_LABELS[i.buyAgain].toLowerCase()}</small>}
      {i.recommend && <small>Recomendo: {YES_MAYBE_NO_LABELS[i.recommend].toLowerCase()}</small>}
      {has ? (
        <button type="button" className="ih-more" onClick={() => setTab('avaliacao')}>
          Ler a avaliação
        </button>
      ) : (
        <button type="button" className="ih-more" onClick={() => setEditing('avaliar')}>
          {tried ? 'Avaliar' : 'Já provei: avaliar'}
        </button>
      )}
    </section>
  )
  const about = [
    { k: 'Lugar', v: placeLink },
    { k: 'Tipo', v: [PLACE_ITEM_KIND_LABELS[kind].one, i.category].filter(Boolean).join(' · ') },
    { k: 'Preço no cardápio', v: i.price != null ? priceLabel(i.price) : null },
    { k: 'Paguei da última vez', v: tried && (times[0]?.price ?? i.pricePaid) != null ? priceLabel(times[0]?.price ?? i.pricePaid) : null },
    { k: kind === 'produto' ? 'Comprei em' : 'Provei em', v: tried && i.triedOn ? shortDate(i.triedOn) : null },
    { k: 'Já gastei com ele', v: spent ? priceLabel(Math.round(spent * 100) / 100) : null },
    { k: 'Quero comprar em', v: !tried && i.plannedFor ? `${i.plannedFor.slice(5, 7)}/${i.plannedFor.slice(0, 4)}` : null },
    { k: 'Link', v: i.url && /^https?:\/\//i.test(i.url) ? <a className="item-inline-link" href={i.url} target="_blank" rel="noopener noreferrer">abrir <ExternalLink className="inline h-3 w-3" aria-hidden /></a> : null },
  ]
  const likes = (i.pros || i.cons) && (
    <div className="ih-two">
      {i.pros && (
        <section className="ih-box">
          <h2>Gostei</h2>
          <p>{i.pros}</p>
        </section>
      )}
      {i.cons && (
        <section className="ih-box">
          <h2>Não gostei tanto</h2>
          <p>{i.cons}</p>
        </section>
      )}
    </div>
  )
  const more = (
    <>
      {likes}
      {[i.description, i.notes].filter(Boolean).map((t) => (
        <p key={t} className="item-prose">
          {t}
        </p>
      ))}
    </>
  )
  return (
    <ItemPage color={ITEM_COLOR} label={`Item: ${i.name}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: back }}
        kind={['Item', place?.name].filter(Boolean).join(' · ')}
        title={i.name}
        subtitle={peek || side ? undefined : [status, vezes].filter(Boolean).join(' · ')}
        media={
          i.photo ? (
            <span className="item-cover">
              <Photo src={i.photo} alt="" />
            </span>
          ) : (
            <ItemBadge>
              <Icon />
            </ItemBadge>
          )
        }
        left={review}
        below={more}
        peekInfo={{
          caps: (
            <>
              <span className="ph-cap is-main">{status}</span>
              <span className="ph-cap">{PLACE_ITEM_KIND_LABELS[kind].one}</span>
            </>
          ),
          facts: [
            { k: 'Nota', v: i.rating ? noteLabel(i.rating) : null },
            { k: tried ? 'Paguei' : 'Preço', v: priceLabel((tried ? (times[0]?.price ?? i.pricePaid) : null) ?? i.price) || null },
            { k: kind === 'produto' ? 'Comprei em' : 'Provei em', v: tried && i.triedOn ? shortDate(i.triedOn) : null },
            { k: kind === 'produto' ? 'Compraria de novo' : 'Pediria de novo', v: i.buyAgain ? YES_MAYBE_NO_LABELS[i.buyAgain].toLowerCase() : null },
          ],
          text: i.comments ?? i.description,
        }}
        facts={[]}
        actions={
          <>
            <Button size="sm" onClick={() => setEditing('avaliar')}>
              <PenLine /> {has ? 'Editar a avaliação' : 'Avaliar'}
            </Button>
            {place && (
              <Button size="sm" variant="secondary" onClick={() => setAgain(true)}>
                <Plus /> {verb === 'comprei' ? 'Comprei' : verb === 'fiz' ? 'Fiz' : 'Pedi'}
                {tried ? ' de novo' : ''}
              </Button>
            )}
            {tried && (kind === 'comida' || kind === 'bebida') && <HomeRecipeButton item={i} place={place} />}
            <Button size="sm" variant="ghost" onClick={() => setEditing('editar')} data-edit>
              <Pencil /> Editar
            </Button>
            <ItemFav item={i} />
          </>
        }
      />
      <ItemTabs<Tab>
        tabs={[
          { id: 'vezes', label: `As vezes que ${verb}${times.length ? ` · ${times.length}` : ''}` },
          { id: 'avaliacao', label: 'Avaliação' },
          { id: 'fotos', label: photos.length ? `Fotos · ${photos.length}` : 'Fotos' },
          { id: 'ligacoes', label: 'Ligações' },
        ]}
        value={tab}
        onChange={setTab}
        label={`Partes de ${i.name}`}
      />
      <ItemBody
        main={
          <>
            {tab === 'vezes' && (
              <>
                {side && more}
                {times.length ? (
                  <ol className="ptimes" aria-label={`As vezes que ${verb}`}>
                    {times.map((t) => (
                      <li key={t.key}>
                        <b>{shortDate(t.date)}</b>
                        <span>
                          {t.price != null ? priceLabel(t.price) : 'sem valor'}
                          {t.qty > 1 ? ` × ${t.qty}` : ''}
                        </span>
                        <Stars value={t.rating} />
                        {t.withWhom && <small>com {t.withWhom}</small>}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <Empty>Ainda nenhuma vez. Quando registrar uma visita com este item, ela aparece aqui com o valor e a nota.</Empty>
                )}
              </>
            )}
            {tab === 'avaliacao' && (has ? <ReviewDiary d={itemDiary(i, place)} onEdit={() => setEditing('avaliar')} /> : <Empty>Ainda sem avaliação. Toque em “Avaliar” para dar a nota e contar o que achou.</Empty>)}
            {tab === 'fotos' &&
              (photos.length ? (
                <div className="item-photos">
                  {photos.map((ph) => (
                    <Photo key={ph} src={ph} alt="" className="item-photo" />
                  ))}
                </div>
              ) : (
                <Empty>Sem fotos ainda. Toque em Editar para pôr.</Empty>
              ))}
            {tab === 'ligacoes' && (
              <Panel title="Ligações">
                <LinksPanel me={{ type: 'item', id: i.id }} name={`“${i.name}”`} />
              </Panel>
            )}
          </>
        }
        side={
          <Panel title="Detalhes">
            <Props rows={about} />
          </Panel>
        }
      />
      <PlaceItemDialog item={editing ? i : null} draft={null} tried={editing === 'avaliar'} food={food} onOpenChange={(o) => !o && setEditing(null)} />
      {place && <VisitWindow accent={ITEM_COLOR} place={place} items={mine} preset={[i.id]} open={again} onOpenChange={setAgain} />}
    </ItemPage>
  )
}
