import { Capsule } from '../common/Capsule'
import { PlaceStatusChip, WishStatusChip } from '../catalog/StatusChips'
import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { CalendarPlus, Check, ChefHat, ExternalLink, Gift, MapPin, PackageCheck, PenLine, Pencil, Shirt, Sparkles, Trash2 } from 'lucide-react'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { Button } from '@/design-system/components'
import { PLACE_AGAIN_LABELS, PLACE_STATUS_LABELS, PRIORITY_LABELS, WISH_STATUS_LABELS, WISH_STATUSES, wishOpen } from '@/domain/entities'
import { genreHue } from '@/domain/genres'
import { citiesOf, isFoodPlace, kindsOf, mapLink, placeCatOf, placeScore, placeState } from '@/domain/places'
import type { Inspiration } from '@/domain/entities'
import { PlaceMoneySection, PlaceVisitsSection } from '../explore/PlaceSections'
import { usePlaceCats } from '../explore/usePlaceCats'
import { PlaceFav, PlaceKindTag } from '../explore/ExplorePage'
import { findReview } from '@/domain/watch'
import { dayMonth, todayISO } from '@/lib/format'
import { roomLabel } from '@/domain/house'
import { categoriesOf, childrenOf, groupLabel, groupOf } from '@/domain/inspirations'
import { pillarVar, PILLARS } from '@/domain/pillars'
import { wishCatIdOf, wishGroupOf } from '@/domain/wishlist'
import { FavStar } from '../common/FavStar'
import { useWishCats } from '../wishlist/useWishCats'
import { useWishes } from '../wishlist/useWishes'
import { useWishStock } from '../wishlist/useWishStock'
import { WishBuyDialog } from '../wishlist/WishBuyDialog'
import { SaveUp } from '../wishlist/SaveUp'
import { WorthIt } from '../wishlist/WorthIt'
import { wishTarget } from '../reviews/ReviewsHub'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { PlaceDialog } from '../explore/PlaceDialog'
import { VisitDialog } from '../explore/VisitDialog'
import { shortDate, visitLabel } from '../explore/visit'
import { placeTarget } from '../reviews/ReviewsHub'
import { ReviewView } from '../watch/ReviewView'
import { ReviewWriter, type WriterTarget } from '../watch/ReviewWriter'
import { ReviewMini } from '../reviews/ReviewMini'
import { Stars } from '../watch/parts'
import { priceLabel, WishDialog } from '../house/WishDialog'
import { InspirationDialog } from '../inspirations/InspirationDialog'
import { linksOf } from '../inspirations/InspirationsPage'
import { NetIcon } from '../inspirations/NetIcon'
import { monthLabel, type YM } from '@/domain/finance'
import { LinksPanel, LinkStrip, SpentHere } from '../links/LinksPanel'
import { ImagesToArchiveButton, ToVisualArchiveButton } from '../links/ToVisualArchive'
import { PoemAboutButton } from '../links/ToPoem'
import { ExpenseButton } from '../links/ExpenseButton'
import { toast } from '@/design-system/components/Toaster'
import { Empty, ItemBadge, ItemBody, ItemHero, ItemPage, ItemTabs, Panel, Props, useGoBack } from './ItemShell'
import { ShelfHero } from './ShelfHero'
import { useInPeek, useInSide } from './peek'
import { PlaceMenuViewer, PlaceWishSection } from '../explore/PlaceMenu'
import { PrefNotes } from '../common/SectionedNote'

function NotFound({ kind, loading, back }: { kind: string; loading: boolean; back: () => void }) {
  return (
    <ItemPage color="var(--v-brand)" label="Não encontrado">
      <ItemHero back={{ label: 'Voltar', onClick: back }} kind={kind} title={loading ? 'Carregando…' : 'Não encontrado'} subtitle={loading ? undefined : 'Pode ter sido excluído. Veja na Lixeira, em Configurações.'} />
    </ItemPage>
  )
}

/* ---------- Item da Wishlist ---------- */

export function WishPage({ id }: { id: string }) {
  const q = useCollection('wishlist_items')
  const item = (q.data ?? []).find((w) => w.id === id) ?? null
  const hobbies = useCollection('hobbies').data ?? []
  const rooms = useCollection('house_rooms').data ?? []
  const update = useUpdate('wishlist_items')
  const remove = useRemove('wishlist_items')
  const navigate = useNavigate()
  const back = useGoBack(() => navigate({ to: '/pilares/financas/wishlist' } as never))
  const { cats } = useWishCats()
  const [editing, setEditing] = useState(false)
  const [buying, setBuying] = useState(false)
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const wishes = useWishes()
  const toStock = useWishStock()
  const me = wishes.list.find((w) => w.src === 'desejo' && w.id === id) ?? null
  const review = findReview(useCollection('reviews').data ?? [], { targetType: 'desejo', targetId: id })
  if (!item) return <NotFound kind="Wishlist" loading={q.isLoading} back={back} />
  const g = wishGroupOf(item.area, hobbies, cats)
  const room = item.roomId ? rooms.find((r) => r.id === item.roomId) : null
  const where = g.kind === 'casa' ? `${g.label}${room ? ` · ${roomLabel(room)}` : ''}` : g.kind === 'hobby' ? `Hobby: ${g.label}` : g.label
  const color = cats.find((c) => c.id === wishCatIdOf(g))?.color ?? room?.color ?? 'var(--v-brand)'
  const step = WISH_STATUSES.indexOf(item.status)
  const goTo = () => (g.kind === 'casa' ? navigate({ to: '/casa' }) : g.hobbyId ? navigate({ to: '/hobbies', search: { h: g.hobbyId } } as never) : null)
  return (
    <ItemPage color={color} label={`Wishlist: ${item.title}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: back }}
        kind={`Wishlist · ${where}`}
        title={item.title}
        media={
          item.image ? (
            <span className="item-cover">
              <Photo src={item.image} alt="" />
            </span>
          ) : (
            <ItemBadge>
              <Gift />
            </ItemBadge>
          )
        }
        peekInfo={{
          caps: (
            <>
              <WishStatusChip item={item} className="ph-cap is-main" />
              {item.price != null && <span className="ph-cap">{priceLabel(item.price)}</span>}
            </>
          ),
          facts: [
            { k: 'Onde comprar', v: item.store },
            { k: 'Para', v: where },
          ],
          text: item.notes,
        }}
        facts={[
          { k: 'Status', v: WISH_STATUS_LABELS[item.status] },
          ...(item.price != null ? [{ k: 'Valor', v: priceLabel(item.price) }] : []),
          ...(item.store ? [{ k: 'Onde comprar', v: item.store }] : []),
          ...(item.plannedFor && item.status !== 'comprado' ? [{ k: 'Quero comprar em', v: monthLabel(item.plannedFor.slice(0, 7) as YM) }] : []),
          ...(item.status === 'caminho' && item.arrivesOn ? [{ k: 'Chega até', v: dayMonth(item.arrivesOn) }] : []),
        ]}
        actions={
          <>
            <FavStar on={!!item.favorite} label={item.title} onChange={(v) => update.mutate({ id: item.id, patch: { favorite: v } })} />
            {me && wishOpen(item) && (
              <Button size="sm" onClick={() => setBuying(true)}>
                <Check /> Comprei
              </Button>
            )}
            {me && item.status === 'caminho' && (
              <Button size="sm" onClick={() => wishes.arrived(me)}>
                <PackageCheck /> Chegou
              </Button>
            )}
            {item.url && (
              <Button size="sm" variant="secondary" onClick={() => window.open(item.url!, '_blank', 'noopener,noreferrer')}>
                <ExternalLink /> Abrir na loja{item.store ? ` · ${item.store}` : ''}
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)} data-edit>
              <Pencil /> Editar
            </Button>
            {item.status === 'comprado' && !!item.price && <ExpenseButton me={{ type: 'desejo', id: item.id }} kind="compras" description={[item.title, item.store].filter(Boolean).join(' · ')} amount={item.price} />}
            <Button
              size="sm"
              variant="ghost"
              className="!text-[color:var(--v-status-atrasado)]"
              onClick={() => {
                remove.mutate(item, 'Desejo excluído')
                back()
              }}
            >
              <Trash2 /> Excluir
            </Button>
          </>
        }
      />
      <ItemBody
        main={
          <>
            <Panel title="Etapas">
              <ol className="wish-steps" role="radiogroup" aria-label="Status">
                {WISH_STATUSES.map((s, i) => (
                  <li key={s} className={cn(i < step && 'is-past', i === step && 'is-now')}>
                    <button type="button" role="radio" aria-checked={item.status === s} onClick={() => (update.mutate({ id: item.id, patch: { status: s } }), s === 'comprado' && item.status !== s && toStock(item))}>
                      <i aria-hidden>{i < step ? <Check /> : i + 1}</i>
                      {WISH_STATUS_LABELS[s]}
                    </button>
                  </li>
                ))}
              </ol>
            </Panel>
            <SaveUp wish={item} />
            <WorthIt wish={item} onWrite={() => setWriter(wishTarget(item))} />
            <SpentHere me={{ type: 'desejo', id: item.id }} />
            {(item.status === 'comprado' || review) && (
              <ReviewMini review={review} onAll={review?.status === 'feita' ? () => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'avaliacao', id: review.id } } as never) : undefined} onWrite={() => setWriter(wishTarget(item))} />
            )}
            {item.image && (
              <Panel title="Foto">
                <Photo src={item.image} alt={item.title} className="item-photo" />
              </Panel>
            )}
            <Panel title="Ligações">
              <LinksPanel me={{ type: 'desejo', id: item.id }} name="este desejo" />
            </Panel>
            {item.notes ? (
              <Panel title="Nota">
                <p className="item-prose">{item.notes}</p>
              </Panel>
            ) : (
              <Empty>Sem nota. Toque em Editar para escrever por que quer, tamanho, cor…</Empty>
            )}
          </>
        }
        side={
          <Panel title="Detalhes">
            <Props
              rows={[
                { k: 'Valor', v: item.price != null ? priceLabel(item.price) : null },
                { k: 'Loja', v: item.store },
                { k: 'Prioridade', v: item.priority ? PRIORITY_LABELS[item.priority] : null },
                {
                  k: 'Ligado a',
                  v:
                    g.kind === 'outro' || g.kind === 'cat' ? (
                      g.label
                    ) : (
                      <button type="button" className="item-inline-link" onClick={goTo}>
                        {where} ›
                      </button>
                    ),
                },
              ]}
            />
          </Panel>
        }
      />
      <WishDialog item={editing ? item : null} creating={false} onOpenChange={(o) => !o && setEditing(false)} />
      <WishBuyDialog wish={buying ? me : null} wishes={wishes} onClose={() => setBuying(false)} />
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
    </ItemPage>
  )
}

/* ---------- Inspiração ---------- */

/** Inspiração → receita (23/12): cria uma receita nas Receitas da Alimentação com o nome, a descrição e os links, e abre a página dela. */
function ToRecipeButton({ item, links }: { item: Inspiration; links: { url: string; label?: string | null; name: string }[] }) {
  const foods = useCollection('food_items').data ?? []
  const insert = useInsert('food_items')
  const navigate = useNavigate()
  const go = (id: string) => void navigate({ to: '/corpo/alimentacao/receitas' as never, search: { item: id } as never })
  const same = foods.find((f) => !f.deletedAt && f.kind === 'preparo' && f.notes?.includes(`inspiração:${item.id}`))
  return (
    <button
      type="button"
      className="chip"
      onClick={() =>
        same
          ? go(same.id)
          : go(insert.mutate({ kind: 'preparo', name: item.name.slice(0, 200), description: item.description ?? null, links: links.map((l) => ({ label: l.label || l.name, url: l.url })).slice(0, 20), notes: `Veio de uma inspiração (inspiração:${item.id}).`, ingredients: [], parts: [], steps: [], uses: [], favorite: false, position: Date.now() } as never))
      }
    >
      <ChefHat aria-hidden /> {same ? 'Abrir a receita' : 'Virar receita'}
    </button>
  )
}

export function InspirationPage({ id }: { id: string }) {
  const q = useCollection('inspirations')
  const all = q.data ?? []
  const update = useUpdate('inspirations')
  const navigate = useNavigate()
  const back = useGoBack(() => navigate({ to: '/inspiracoes' } as never))
  const [editing, setEditing] = useState(false)
  const [tab, setTab] = useState<'links' | 'subs' | 'notas' | 'ligacoes'>('links')
  const item = all.find((i) => i.id === id) ?? null
  if (!item) return <NotFound kind="Inspiração" loading={q.isLoading} back={back} />
  const parent = item.parentId ? (all.find((c) => c.id === item.parentId) ?? null) : null
  const color = item.pillar ? pillarVar(item.pillar) : parent?.pillar ? pillarVar(parent.pillar) : 'var(--v-brand)'
  const path = parent ? `${groupLabel(groupOf(parent))} › ${parent.name}` : groupLabel(groupOf(item))
  const links = linksOf(item)
  const subs = childrenOf(all, item.id)
  const pillar = item.pillar ?? parent?.pillar ?? null
  return (
    <ItemPage color={color} label={`Inspiração: ${item.name}`}>
      <ShelfHero
        bc={color}
        wide
        back={{ label: 'Voltar', onClick: back }}
        kind={`Inspiração · ${path}`}
        title={item.name}
        sub={item.description ?? undefined}
        media={
          <span className="mu-cover" aria-hidden>
            <Sparkles />
          </span>
        }
        extra={
          <div className="sh-chips">
            <span className="sh-chip">
              {links.length} {links.length === 1 ? 'link' : 'links'}
            </span>
            {subs.length > 0 && (
              <span className="sh-chip">
                {subs.length} {subs.length === 1 ? 'subcategoria' : 'subcategorias'}
              </span>
            )}
            {pillar && <span className="sh-chip">{PILLARS[pillar].name}</span>}
          </div>
        }
        buttons={
          <>
            {links[0] && (
              <a className="bk-btn is-main" href={links[0].url} target="_blank" rel="noopener noreferrer">
                Abrir {links[0].name} ↗
              </a>
            )}
            <button type="button" className="bk-btn" onClick={() => setEditing(true)} data-edit>
              <Pencil aria-hidden /> Editar
            </button>
            <FavStar className="bk-fav" on={item.favorite} label={item.name} onChange={(favorite) => update.mutate({ id: item.id, patch: { favorite } })} />
          </>
        }
        peek={{
          media: (
            <ItemBadge>
              <Sparkles />
            </ItemBadge>
          ),
          info: { facts: [{ k: 'Links', v: String(links.length) }, { k: 'Subcategorias', v: subs.length ? String(subs.length) : null }], text: null },
          actions: (
            <>
              <Button size="sm" onClick={() => setEditing(true)} data-edit>
                <Pencil /> Editar
              </Button>
              <FavStar on={item.favorite} label={item.name} onChange={(favorite) => update.mutate({ id: item.id, patch: { favorite } })} />
            </>
          ),
        }}
      />
      <ItemTabs
        tabs={[
          { id: 'links', label: links.length ? `Links · ${links.length}` : 'Links' },
          ...(subs.length ? [{ id: 'subs' as const, label: `Subcategorias · ${subs.length}` }] : []),
          { id: 'notas', label: 'Notas' },
          { id: 'ligacoes', label: 'Ligações' },
        ]}
        value={tab}
        onChange={setTab}
        label="Partes da inspiração"
      />
      <ItemBody
        main={
          <>
            {tab === 'links' && (
              <Panel title="Links">
                {links.length ? (
                  <div className="item-net-links">
                    {links.map((n) => (
                      <a key={n.key} className="item-link-card" href={n.url} target="_blank" rel="noopener noreferrer">
                        <span className={`inspo-bubble inspo-${n.icon}`} aria-hidden>
                          <NetIcon kind={n.icon} />
                        </span>
                        <span>
                          <b>{n.name}</b>
                          <small>{n.label || new URL(n.url).hostname}</small>
                        </span>
                        <ExternalLink className="ml-auto h-4 w-4 text-muted" aria-hidden />
                      </a>
                    ))}
                  </div>
                ) : (
                  <Empty>Nenhum link ainda. Toque em Editar para pôr as pastas e playlists.</Empty>
                )}
              </Panel>
            )}
            {tab === 'ligacoes' && (
              <Panel title="Ligações">
                <LinksPanel me={{ type: 'inspiracao', id: item.id }} name="esta inspiração" />
              </Panel>
            )}
            {tab === 'notas' && <PrefNotes prefKey={`notas:inspiracao:${item.id}`} />}
            {tab === 'subs' && subs.length > 0 && (
              <Panel title="Subcategorias">
                {subs.map((s) => (
                  <button key={s.id} type="button" className="item-link-card" onClick={() => navigate({ to: '/ver/$tipo/$id', params: { tipo: 'inspiracao', id: s.id } } as never)}>
                    <span className="sq">
                      <Sparkles />
                    </span>
                    <span>
                      <b>{s.name}</b>
                      <small>{linksOf(s).length} links</small>
                    </span>
                  </button>
                ))}
              </Panel>
            )}
          </>
        }
        side={
          <Panel title="Detalhes">
            <div className="flex flex-col gap-3">
              <Props
                rows={[
                  { k: 'Onde', v: path },
                  { k: 'Pilar', v: pillar ? PILLARS[pillar].name : null },
                  { k: 'Favorito', v: item.favorite ? 'sim' : null },
                ]}
              />
              <div className="flex flex-wrap gap-1.5">
                <ToVisualArchiveButton item={item} url={links[0]?.url ?? null} />
                <PoemAboutButton about={{ type: 'inspiracao', id: item.id }} label="Escrever a partir disto" start={[item.name, item.description].filter(Boolean).join('\n')} />
                <ToRecipeButton item={item} links={links} />
              </div>
            </div>
          </Panel>
        }
      />
      <InspirationDialog item={editing ? item : null} draft={null} categories={categoriesOf(all)} onOpenChange={(o) => !o && setEditing(false)} />
    </ItemPage>
  )
}

/* ---------- Lugar ---------- */

type PlaceTab = 'visitas' | 'avaliacao' | 'cardapio' | 'desejos' | 'fotos' | 'dinheiro' | 'ligacoes'
const PLACE_TABS: PlaceTab[] = ['visitas', 'avaliacao', 'cardapio', 'desejos', 'fotos', 'dinheiro', 'ligacoes']
/** A aba do endereço (as antigas “resumo” e “planejamento” continuam abrindo a parte certa). */
const placeTabOf = (t: string | undefined): PlaceTab => (t === 'planejamento' ? 'dinheiro' : PLACE_TABS.includes(t as PlaceTab) ? (t as PlaceTab) : 'visitas')
export function PlacePage({ id, tab: initialTab }: { id: string; tab?: string }) {
  const q = useCollection('places')
  const places = q.data ?? []
  const events = useCollection('events').data ?? []
  const logs = useCollection('event_logs').data ?? []
  const reviews = useCollection('reviews').data ?? []
  const allItems = useCollection('place_items').data ?? []
  const update = useUpdate('places')
  const navigate = useNavigate()
  const back = useGoBack(() => navigate({ to: '/explorar' } as never))
  const inPeek = useInPeek()
  const side = useInSide()
  const [tab, setTabState] = useState<PlaceTab>(placeTabOf(initialTab))
  // na página grande, a aba vai para o endereço: voltar e recarregar continuam na mesma parte
  const setTab = (t: PlaceTab) => {
    setTabState(t)
    if (!inPeek) void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'lugar', id }, search: t === 'visitas' ? {} : { aba: t }, replace: true } as never)
  }
  const [editing, setEditing] = useState(false)
  const [visiting, setVisiting] = useState(false)
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const { cats: placeCatList } = usePlaceCats()
  const today = todayISO()
  const p = places.find((x) => x.id === id) ?? null
  if (!p) return <NotFound kind="Lugar" loading={q.isLoading} back={back} />
  const s = placeState(p, events, logs, today)
  const map = mapLink(p)
  const review = findReview(reviews, { targetType: 'lugar', targetId: p.id })
  const write = (pl = p) => setWriter(placeTarget(pl, (pid, rating) => update.mutate({ id: pid, patch: { rating } })))
  const visits = p.visits ?? []
  const visited = () => {
    const visitedOn = s.visit?.date ?? today
    const addVisit = visits.some((v) => v.date === visitedOn) ? {} : { visits: [...visits, { id: Math.random().toString(36).slice(2, 10), date: visitedOn }] }
    update.mutate({ id: p.id, patch: { status: 'visitado', visitedOn, ...addVisit } })
    write({ ...p, status: 'visitado', visitedOn })
    // M10: que look ela usou? Registra o uso das peças nesse dia, no Guarda-roupa (se ela tocar)
    toast({ message: 'Que look você usou?', action: { label: 'Registrar o look', onClick: () => void navigate({ to: '/pilares/beleza/guarda-roupa' as never, search: { parte: 'calendario', aba: 'dia', dia: visitedOn, usei: visitedOn } as never }) } })
  }
  const photos = [p.photo, ...p.photos].filter((x, i, a): x is string => !!x && a.indexOf(x) === i)
  const links = p.links.filter((l) => /^https?:\/\//i.test(l.url))
  const items = allItems.filter((i) => i.placeId === p.id)
  const food = isFoodPlace(p.kind)
  const allPhotos = [...photos, ...visits.flatMap((v) => v.photos ?? [])]
  const sc = placeScore(p)
  const color = placeCatOf(placeCatList, p.kind)?.color ?? `oklch(0.56 0.1 ${genreHue(p.kind ?? p.name)})`
  // já fui, mas marquei de voltar
  const next = s.status === 'visitado' && s.visit && s.visit.date > today ? s.visit : null
  const wanted = items.filter((i) => i.status === 'quero').length
  const quote = review?.answers.frase?.trim() || p.review.liked
  const last = [...visits].sort((a, b) => b.date.localeCompare(a.date))[0]?.date ?? p.visitedOn
  const about = (
    <>
      {p.description && (
        <section className="ih-sec">
          <h2>Descrição</h2>
          <p className="item-prose">{p.description}</p>
        </section>
      )}
      {p.notes && (
        <section className="ih-sec">
          <h2>Notas</h2>
          <p className="item-prose">{p.notes}</p>
        </section>
      )}
      {links.length > 0 && (
        <Panel title="Links">
          <div className="item-net-links">
            {links.map((l) => (
              <a key={l.id} className="item-link-card" href={l.url} target="_blank" rel="noopener noreferrer">
                <span className="sq">
                  <ExternalLink />
                </span>
                <span>
                  <b>{l.label || new URL(l.url).hostname}</b>
                  <small>{new URL(l.url).hostname}</small>
                </span>
              </a>
            ))}
          </div>
        </Panel>
      )}
    </>
  )
  const score = (
    <section className="ih-box" aria-label="Minha avaliação">
      <h2>Minha avaliação</h2>
      {sc.score ? (
        <>
          <b className="ih-num">{sc.score.toLocaleString('pt-BR')}</b>
          <Stars value={sc.score} />
          <small>{sc.count ? `média de ${sc.count} ${sc.count === 1 ? 'visita' : 'visitas'} com nota` : 'a nota que você deu'}</small>
        </>
      ) : null}
      {quote && <p className="ih-q">“{quote}”</p>}
      {p.review.again && <small>{PLACE_AGAIN_LABELS[p.review.again]}</small>}
      {review ? (
        <button type="button" className="ih-more" onClick={() => setTab('avaliacao')}>
          Ler a avaliação
        </button>
      ) : s.status === 'visitado' ? (
        <button type="button" className="ih-more" onClick={() => write()}>
          Escrever a avaliação
        </button>
      ) : (
        <small>Abre depois que você for.</small>
      )}
    </section>
  )
  return (
    <ItemPage color={color} label={`Lugar: ${p.name}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: back }}
        kind={['Lugar', p.kind, p.city].filter(Boolean).join(' · ')}
        title={p.name}
        subtitle={inPeek || side ? null : [PLACE_STATUS_LABELS[s.status], visits.length ? `${visits.length} ${visits.length === 1 ? 'visita' : 'visitas'}` : null, last ? `fui em ${shortDate(last)}` : null, s.visit && (next || s.status !== 'visitado') ? visitLabel(s.visit) : null].filter(Boolean).join(' · ')}
        left={score}
        below={about}
        media={
          p.photo ? (
            <span className="item-cover">
              <Photo src={p.photo} alt="" />
            </span>
          ) : (
            <ItemBadge>
              <MapPin />
            </ItemBadge>
          )
        }
        peekInfo={{
          caps: (
            <>
              <PlaceStatusChip place={p} className="ph-cap is-main" />
              {p.kind && <Capsule text={p.kind} className="ph-cap" />}
              {p.city && <Capsule text={p.city} className="ph-cap" />}
            </>
          ),
          facts: [
            { k: 'Nota', v: sc.score ? sc.score.toLocaleString('pt-BR') : null },
            { k: 'Visitas', v: visits.length || null },
            { k: 'Visita', v: s.visit && s.status !== 'visitado' ? visitLabel(s.visit) : null },
            { k: 'Fui em', v: p.visitedOn ? shortDate(p.visitedOn) : null },
            { k: 'Endereço', v: p.address },
            { k: 'Horário', v: p.hours },
            { k: 'Preço', v: p.price },
            { k: 'Melhor hora', v: p.bestTime },
            { k: 'Com quem', v: p.withWhom },
          ],
          text: p.notes,
        }}
        facts={[]}
        actions={
          <>
            <PlaceFav p={p} />
            {s.status !== 'visitado' ? (
              <>
                <Button size="sm" onClick={visited}>
                  <Check /> Fui!
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setVisiting(true)}>
                  <CalendarPlus /> {s.visit ? 'Mudar a visita' : 'Marcar visita'}
                </Button>
                {s.visit && !s.overdue && (
                  <Button size="sm" variant="secondary" onClick={() => void navigate({ to: '/pilares/beleza/guarda-roupa' as never, search: { parte: 'calendario', aba: 'dia', dia: s.visit!.date, planejar: p.name.slice(0, 60), lugar: p.id } as never })}>
                    <Shirt /> Escolher o look
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button size="sm" onClick={() => write()}>
                  <PenLine /> {review ? (review.status === 'rascunho' ? 'Continuar a avaliação' : 'Editar a avaliação') : 'Avaliar'}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setVisiting(true)}>
                  <CalendarPlus /> {next ? 'Mudar a visita' : 'Marcar visita'}
                </Button>
              </>
            )}
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)} data-edit>
              <Pencil /> Editar
            </Button>
            <ImagesToArchiveButton me={{ type: 'lugar', id: p.id }} title={p.name} images={[...photos, ...visits.flatMap((v) => v.photos ?? [])]} label={photos.length + visits.reduce((n, v) => n + (v.photos?.length ?? 0), 0) === 1 ? 'Mandar a foto para o Arquivo visual' : 'Mandar as fotos para o Arquivo visual'} />
          </>
        }
      />
      <ItemTabs
        tabs={[
          { id: 'visitas', label: 'Visitas e itens' },
          { id: 'avaliacao', label: 'Avaliação' },
          { id: 'cardapio', label: `${food ? 'Cardápio' : 'Fotos e preços'}${(p.menuPhotos ?? []).length ? ` · ${(p.menuPhotos ?? []).length}` : ''}` },
          { id: 'desejos', label: `Quero provar${wanted ? ` · ${wanted}` : ''}` },
          { id: 'fotos', label: allPhotos.length ? `Fotos · ${allPhotos.length}` : 'Fotos' },
          { id: 'dinheiro', label: 'Planejamento' },
          { id: 'ligacoes', label: 'Ligações' },
        ]}
        value={tab}
        onChange={setTab}
        label={`Partes de ${p.name}`}
      />
      <ItemBody
        main={
          <>
            {tab === 'visitas' && side && about}
            {tab === 'visitas' && <PlaceVisitsSection place={p} items={items} accent={color} />}
            {tab === 'visitas' && (
              <>
                <LinkStrip me={{ type: 'lugar', id: p.id }} title="Vi, li ou ouvi lá" types={['titulo', 'livro', 'musica', 'album', 'playlist', 'poema', 'diario']} onAll={() => setTab('ligacoes')} />
                <SpentHere me={{ type: 'lugar', id: p.id }} onAll={() => setTab('ligacoes')} />
              </>
            )}
            {tab === 'fotos' && (
              <Panel title={allPhotos.length ? `Fotos · ${allPhotos.length}` : 'Fotos'}>
                {allPhotos.length ? (
                  <div className="item-photos">
                    {allPhotos.map((ph) => (
                      <Photo key={ph} src={ph} alt="" className="item-photo" />
                    ))}
                  </div>
                ) : (
                  <Empty>Sem fotos ainda. Ponha em Editar ou nas visitas.</Empty>
                )}
              </Panel>
            )}
            {tab === 'ligacoes' && (
              <Panel title="Ligações">
              <LinksPanel me={{ type: 'lugar', id: p.id }} name="este lugar" />
            </Panel>
            )}
            {tab === 'cardapio' && (
              <Panel title={food ? 'Cardápio' : 'Fotos de preços e programação'}>
                <PlaceMenuViewer place={p} food={food} />
              </Panel>
            )}
            {tab === 'desejos' && (
              <Panel title="Itens desejados">
                <PlaceWishSection place={p} items={items} food={food} />
              </Panel>
            )}
            {tab === 'dinheiro' && (
              <Panel title="Planejamento financeiro">
                <PlaceMoneySection place={p} items={items} />
              </Panel>
            )}
            {tab === 'avaliacao' && <ReviewView type="lugar" review={review} heading="Avaliação do lugar" empty="Depois de ir, conte como foi: o que gostou, como se sentiu, se voltaria. Você pode pular qualquer pergunta." onWrite={() => write()} notYet={s.status !== 'visitado' && 'A avaliação abre depois que você for: toque em “Fui!” e ela aparece aqui.'} />}
            {tab === 'avaliacao' && (p.review.liked || p.review.again) && (
              <Panel title="Do que gostei">
                {p.review.liked && <p className="item-prose">{p.review.liked}</p>}
                {p.review.again && <p className="item-empty">{PLACE_AGAIN_LABELS[p.review.again]}</p>}
              </Panel>
            )}
          </>
        }
        side={
          <Panel title="Detalhes">
            <Props
              rows={[
                { k: 'Categoria', v: p.kind ? <PlaceKindTag kind={p.kind} /> : null },
                { k: 'Última visita', v: last ? shortDate(last) : null },
                { k: 'Endereço', v: [p.address, p.city].filter(Boolean).join(', ') },
                {
                  k: 'Mapa',
                  v: map ? (
                    <a className="item-inline-link" href={map} target="_blank" rel="noopener noreferrer">
                      abrir o mapa ›
                    </a>
                  ) : null,
                },
                { k: 'Horário', v: p.hours },
                { k: 'Preço', v: p.price },
                { k: 'Melhor hora', v: p.bestTime },
                { k: 'Com quem', v: p.withWhom },
                { k: 'Etiquetas', v: p.tags.join(', ') },
              ]}
            />
          </Panel>
        }
      />
      <PlaceDialog place={editing ? p : null} state={editing ? s : null} creating={false} kinds={kindsOf(places)} cities={citiesOf(places)} onOpenChange={(o) => !o && setEditing(false)} onSchedule={() => (setEditing(false), setVisiting(true))} />
      <VisitDialog place={visiting ? p : null} visit={s.status === 'visitado' ? next : s.visit} onOpenChange={(o) => !o && setVisiting(false)} />
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
    </ItemPage>
  )
}
