import { useEffect, useMemo, useState } from 'react'
import { PlaceStatusChip } from '../catalog/StatusChips'
import { Compass, MapPin, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import { Button, EmptyState, PillGroup } from '@/design-system/components'
import type { CalendarData } from '@/domain/calendar'
import { PLACE_AGAIN_LABELS, PLACE_STATUS_LABELS, type Place } from '@/domain/entities'
import { citiesOf, kindsOf, mapLink, placeCatOf, placeCounts, placeMoney, placeScore, placeState, stars, visitExpenses, type PlaceState } from '@/domain/places'
import { priceLabel } from '../house/WishDialog'
import { CatsButton, CatsEditor } from '../common/CatsEditor'
import { usePlaceCats } from './usePlaceCats'
import { DuoIcon, Icon } from '@/design-system/icons/Icon'
import { todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { DrawButton } from '../draw/DrawDialog'
import { HubPanel, PanelBars, PanelEmpty, PanelRow } from '../common/HubPanel'
import { SubpageHub } from '../common/SubpageHub'
import { CountChips } from '../common/Toolbar'
import { ForeignView } from '../catalog/ForeignView'
import { GroupedCards } from '../catalog/ItemViews'
import { placeItem } from '../catalog/adapters'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { Photo } from './PhotoField'
import { PlaceDialog } from './PlaceDialog'
import { VisitDialog } from './VisitDialog'
import { placeTarget } from '../reviews/ReviewsHub'
import { ReviewWriter, type WriterTarget } from '../watch/ReviewWriter'
import { shortDate, visitLabel } from './visit'
import { useOpenItem, useEditItem } from '../item/useOpenItem'
import { matchesItem } from '@/lib/search'
import { SearchBox } from '../common/SearchBox'
import { FavFilter } from '../common/FavFilter'
import { FavStar } from '../common/FavStar'
import { PeekPencil } from '../calendar/ItemPencil'
import { NotionTable, textCol, type NCol, type NotionSettings } from '../common/NotionTable'
import { StyledList } from '../common/ListStyle'
import { MyOrderScope, OwnGrid, useMyOrder } from '../common/MyOrder'

type Show = 'quero' | 'planejado' | 'visitado' | 'todos'
const IDS = ['cards', 'table', 'gallery', 'moodboard', 'list'] as const
type EView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { gallery: 'as fotos em destaque', moodboard: 'mural de fotos', list: 'compacta' }, {}, { things: true })
const isOwn = (v: EView) => (IDS as readonly string[]).includes(v)
const DEFAULTS: EView[] = ['cards', 'table', 'gallery']
const EMPTY: never[] = []
type Row = { p: Place; s: PlaceState }

/** Explorar: lugares que quero conhecer, os planejados (visita no Calendário) e os visitados. */
export function ExplorePage() {
  const editItem = useEditItem()
  const page = pageByKey('explorar')!
  const today = todayISO()
  const placesQ = useCollection('places')
  const places = placesQ.data ?? EMPTY
  const events = useCollection('events').data ?? EMPTY
  const logs = useCollection('event_logs').data ?? EMPTY
  const update = useUpdate('places')
  const reviews = useCollection('reviews').data ?? EMPTY
  const placeReviews = reviews.filter((r) => r.targetType === 'lugar' && !r.deletedAt)
  const reviewsDone = placeReviews.filter((r) => r.status === 'feita').length
  const reviewsToWrite = places.filter((p) => p.status === 'visitado' && !placeReviews.some((r) => r.targetId === p.id && r.status === 'feita')).length
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const [show, setShow] = useState<Show>('todos')
  const views = usePageViews('explorar', 'places', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<EView | null>(null)
  const view: EView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'cards')
  const [kind, setKind] = useState('tudo')
  const { cats, saveAll } = usePlaceCats()
  const [catsOpen, setCatsOpen] = useState(false)
  const [find, setFind] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [visitId, setVisitId] = useState<string | null>(null)

  const rows: Row[] = useMemo(() => places.map((p) => ({ p, s: placeState(p, events, logs, today) })), [places, events, logs, today])
  // visita marcada como feita no Calendário → guarda como Visitado
  useEffect(() => {
    for (const { p, s } of rows) if (s.doneByCalendar) update.mutate({ id: p.id, patch: { status: 'visitado', visitedOn: s.visit?.date ?? today } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows])

  // as visitas (compromissos do Calendário) são os dados com data desta página
  const viewData = useMemo<CalendarData>(() => {
    const ids = new Set(places.map((p) => p.visitEventId).filter(Boolean))
    return { events: events.filter((e) => ids.has(e.id)), eventLogs: logs.filter((l) => ids.has(l.eventId)), tasks: EMPTY, taskLogs: EMPTY, routine: EMPTY, routineLogs: EMPTY, habits: EMPTY, habitLogs: EMPTY }
  }, [places, events, logs])

  const counts = placeCounts(rows.map((r) => r.s))
  const kinds = kindsOf(places)
  const cities = citiesOf(places)
  const order = useMyOrder('lugares')
  const shownBase = rows
    .filter(({ s }) => show === 'todos' || (show === 'quero' ? s.status !== 'visitado' : s.status === show))
    .filter(({ p }) => kind === 'tudo' || placeCatOf(cats, p.kind)?.id === kind)
    .filter(({ p }) => !onlyFav || p.favorite)
    .filter(({ p }) => matchesItem(p, find))
    .sort((a, b) => (a.s.visit?.date ?? '9').localeCompare(b.s.visit?.date ?? '9') || (b.p.visitedOn ?? '').localeCompare(a.p.visitedOn ?? '') || a.p.position - b.p.position)
  const shown = order.apply(shownBase, (r) => r.p.id)
  const open = rows.find((r) => r.p.id === openId) ?? null
  const visiting = rows.find((r) => r.p.id === visitId) ?? null
  const reviewOf = (p: Place) => reviews.find((x) => x.targetType === 'lugar' && x.targetId === p.id) ?? null
  const review = (p: Place) => setWriter(placeTarget(p, (id, rating) => update.mutate({ id, patch: { rating } })))
  // "Fui!" → o lugar vira Visitado e já abre a avaliação guiada
  const markVisited = (r: Row) => {
    const visitedOn = r.s.visit?.date ?? today
    update.mutate({ id: r.p.id, patch: { status: 'visitado', visitedOn } })
    review({ ...r.p, status: 'visitado', visitedOn })
  }
  const openItem = useOpenItem()
  const actions = { onOpen: (r: Row) => openItem('lugar', r.p.id), onSchedule: (r: Row) => setVisitId(r.p.id), onVisited: markVisited, onReview: (r: Row) => review(r.p), reviewStatus: (p: Place) => reviewOf(p)?.status ?? null }

  const next = rows.filter((r) => r.s.visit && r.s.status !== 'visitado').sort((a, b) => a.s.visit!.date.localeCompare(b.s.visit!.date)).slice(0, 8)
  const visited = rows.filter((r) => r.p.status === 'visitado').sort((a, b) => (b.p.visitedOn ?? '').localeCompare(a.p.visitedOn ?? '')).slice(0, 8)
  const toReview = rows.filter((r) => r.p.status === 'visitado' && reviewOf(r.p)?.status !== 'feita').slice(0, 8)
  const byCity = [...rows.filter((r) => r.s.status === 'quero').reduce((m, r) => m.set(r.p.city?.trim() || 'Sem cidade', (m.get(r.p.city?.trim() || 'Sem cidade') ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1])
  const catCounts = cats.map((c) => ({ ...c, n: places.filter((p) => placeCatOf(cats, p.kind)?.id === c.id).length }))

  const STATS: { key: Show; n: number; label: string }[] = [
    { key: 'quero', n: counts.quero, label: 'Quero conhecer' },
    { key: 'planejado', n: counts.planejado, label: counts.planejado === 1 ? 'Planejado' : 'Planejados' },
    { key: 'visitado', n: counts.visitado, label: counts.visitado === 1 ? 'Visitado' : 'Visitados' },
    { key: 'todos', n: counts.todos, label: 'Todos' },
  ]

  const list = !isOwn(view) ? (
          <ForeignView key={view} id={view} data={viewData} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} items={shown.map((r) => placeItem(r.p, () => openItem('lugar', r.p.id), () => editItem('lugar', r.p.id)))} />
        ) : placesQ.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : shown.length === 0 ? (
          <div className="card">
            <EmptyState title={places.length ? 'Nada aqui com este filtro' : 'Nenhum lugar ainda'}>
              <p className="m-0">Guarde os lugares que você quer conhecer: foto, endereço, preço, horário e o que for útil. Depois é só agendar a visita.</p>
              <Button className="mt-3" onClick={() => setCreating(true)}>
                Adicionar lugar
              </Button>
            </EmptyState>
          </div>
        ) : view === 'cards' ? (
          <GroupedCards items={shown.map((r) => ({ ...r, id: r.p.id }))} toItem={(r) => placeItem(r.p, () => actions.onOpen(r))} {...views.grouping(view)} render={(l) =>
            show === 'todos' && l.length === shown.length ? (
              <Sections rows={l} {...actions} />
            ) : (
              <OwnGrid className="xw" label="Lugares" items={l} name={(r) => r.p.name}>
                {(r) => <PlaceCard r={r} {...actions} />}
              </OwnGrid>
            )
          } />
        ) : view === 'gallery' ? (
          <GroupedCards items={shown.map((r) => ({ ...r, id: r.p.id }))} toItem={(r) => placeItem(r.p, () => actions.onOpen(r))} {...views.grouping(view)} render={(l) => (
          <PlaceGallery rows={l} onOpen={actions.onOpen} />
          )} />
        ) : view === 'moodboard' ? (
          <GroupedCards items={shown.map((r) => ({ ...r, id: r.p.id }))} toItem={(r) => placeItem(r.p, () => actions.onOpen(r))} {...views.grouping(view)} render={(l) => (
          <PlaceMoodboard rows={l} onOpen={actions.onOpen} />
          )} />
        ) : view === 'list' ? (
          <StyledList
            options={views.optionsOf('list')}
            setOptions={(o) => views.setOptions('list', o)}
            colored={<PlaceList rows={shown} {...actions} />}
            notion={(stored, onStore) => <PlaceTable layout="list" rows={shown} onOpen={actions.onOpen} stored={stored} onStore={onStore} />}
          />
        ) : (
          <PlaceTable rows={shown} onOpen={actions.onOpen} stored={views.optionsOf('table').nt as NotionSettings | undefined} onStore={(nt) => views.setOptions('table', { nt })} />
        )

  return (
    <MyOrderScope order={order}>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <SubpageHub parent="explorar" label="Partes de Explorar" info={{ 'explorar-avaliacoes': `${reviewsToWrite} para escrever · ${reviewsDone} ${reviewsDone === 1 ? 'escrita' : 'escritas'}` }} />
        {view === 'cards' && next[0] && <NextVisit r={next[0]} {...actions} />}
        <CountChips label="Contadores" value={show} options={STATS.map((st) => ({ value: st.key, label: st.label, n: st.n }))} onChange={setShow} />

        <div className="page-toolbar">
          <ViewTabs label="Visualização dos lugares" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SearchBox className="tb-search" label="Buscar em Explorar" value={find} onChange={setFind} />
            <ViewsMenu pageLabel="Explorar" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <DrawButton kind="lugar" />
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus /> Novo lugar
            </Button>
          </div>
        </div>
        <div className="filter-bar">
          <PillGroup active={kind} className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por categoria">
            <button type="button" className="chip" aria-pressed={kind === 'tudo'} onClick={() => setKind('tudo')}>
              Todas
            </button>
            {catCounts
              .filter((c) => c.n)
              .map((c) => (
                <button key={c.id} type="button" className="chip" aria-pressed={kind === c.id} onClick={() => setKind(kind === c.id ? 'tudo' : c.id)}>
                  <Icon name={c.icon} className="h-3.5 w-3.5" aria-hidden /> {c.name} {c.n}
                </button>
              ))}
            <button type="button" className="chip chip-add" onClick={() => setCatsOpen(true)}>
              <Plus className="h-3.5 w-3.5" aria-hidden /> categoria
            </button>
          </PillGroup>
          <FavFilter on={onlyFav} onChange={setOnlyFav} label="Só os lugares favoritos" />
          <span className="ml-auto">
            <CatsButton onClick={() => setCatsOpen(true)} />
          </span>
        </div>

        {list}

        <HubPanel
          pageKey="explorar"
          pageLabel="Explorar"
          blocks={[
            // em Todos, Já fui e Para avaliar já aparecem em cima
            ...(view === 'cards' && show === 'todos'
              ? []
              : [
            {
              id: 'visitados',
              title: 'Últimos visitados',
              size: 'p' as const,
              body: visited.length ? (
                visited.map((r) => <PanelRow key={r.p.id} media={<PlaceThumb p={r.p} />} title={r.p.name} sub={[r.p.visitedOn ? shortDate(r.p.visitedOn) : null, r.p.city].filter(Boolean).join(' · ')} onOpen={() => openItem('lugar', r.p.id)} end={r.p.rating ? <span className="text-xs text-brand" aria-label={`nota ${r.p.rating}`}>{stars(r.p.rating)}</span> : undefined} />)
              ) : (
                <PanelEmpty>Quando você for a um lugar, ele aparece aqui com a nota.</PanelEmpty>
              ),
            },
            {
              id: 'avaliar',
              title: 'Para avaliar',
              size: 'p' as const,
              body: toReview.length ? (
                toReview.map((r) => <PanelRow key={r.p.id} media={<PlaceThumb p={r.p} />} title={r.p.name} sub={reviewOf(r.p)?.status === 'rascunho' ? 'rascunho' : 'para escrever'} onOpen={() => openItem('lugar', r.p.id)} end={<Button size="sm" onClick={() => review(r.p)}>Avaliar</Button>} />)
              ) : (
                <PanelEmpty>Nenhum lugar esperando avaliação.</PanelEmpty>
              ),
            },
                ]),
            {
              id: 'andei',
              title: 'Por onde andei',
              size: 'p',
              body: <MonthsOut places={places} today={today} />,
            },
            {
              id: 'quero',
              title: 'Quero conhecer',
              size: 'p',
              body: byCity.length ? (
                <PanelBars label="Quero conhecer, por cidade" rows={byCity.map(([city, n]) => ({ key: city, label: city, n, max: byCity[0]![1] }))} />
              ) : (
                <PanelEmpty>Os lugares que você quer conhecer aparecem aqui, por cidade.</PanelEmpty>
              ),
            },
            // nos cartões, a primeira visita já está no destaque
            ...(view === 'cards' && next.length === 1
              ? []
              : [
                  {
                    id: 'proximas',
                    title: 'Próximas visitas',
                    size: 'm' as const,
                    body: next.length ? (
                      (view === 'cards' ? next.slice(1) : next).map((r) => (
                        <PanelRow
                          key={r.p.id}
                          media={<PlaceThumb p={r.p} />}
                          title={r.p.name}
                          sub={[visitLabel(r.s.visit!), r.p.city].filter(Boolean).join(' · ')}
                          onOpen={() => openItem('lugar', r.p.id)}
                          end={
                            r.s.overdue ? (
                              <Button size="sm" variant="secondary" onClick={() => markVisited(r)}>
                                Fui!
                              </Button>
                            ) : undefined
                          }
                        />
                      ))
                    ) : (
                      <PanelEmpty>Nenhuma visita marcada. Agende pelo lugar e ela aparece aqui (e no Calendário).</PanelEmpty>
                    ),
                  },
                ]),
          ]}
        />
      </div>

      <PlaceDialog
        place={open?.p ?? null}
        state={open?.s ?? null}
        creating={creating}
        kinds={[...new Set([...cats.map((c) => c.name), ...kinds])]}
        cities={cities}
        onOpenChange={(o) => {
          if (!o) {
            setOpenId(null)
            setCreating(false)
          }
        }}
        onSchedule={(p) => (setOpenId(null), setVisitId(p.id))}
      />
      <VisitDialog place={visiting?.p ?? null} visit={visiting?.s.visit ?? null} onOpenChange={(o) => !o && setVisitId(null)} />
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
      {catsOpen && (
        <CatsEditor
          page="Explorar"
          withIcon
          hint="Os lugares acompanham o nome novo. Os de uma categoria que você tirar ficam sem categoria."
          rows={cats}
          count={(id) => ((n) => `${n} ${n === 1 ? 'lugar' : 'lugares'}`)(places.filter((p) => placeCatOf(cats, p.kind)?.id === id).length)}
          onSave={(l) => (saveAll(l.map((r) => ({ id: r.id, name: r.name, color: r.color ?? '#8b6bb8', icon: r.icon ?? 'map-pin' }))), !l.some((r) => r.id === kind) && setKind('tudo'))}
          onClose={() => setCatsOpen(false)}
        />
      )}
    </MyOrderScope>
  )
}

type Actions = { onOpen: (r: Row) => void; onSchedule: (r: Row) => void; onVisited: (r: Row) => void; onReview: (r: Row) => void; reviewStatus: (p: Place) => 'rascunho' | 'feita' | null }

const HUES = [28, 200, 130, 330, 260, 50]
const hueOf = (s: string) => HUES[[...s].reduce((n, c) => n + c.charCodeAt(0), 0) % HUES.length]

function StatusTag({ r }: { r: Row }) {
  const { p, s } = r
  // um toque na cápsula troca o status ali mesmo
  if (s.status === 'visitado')
    return (
      <PlaceStatusChip
        place={p}
        className="place-tag-visitado"
        display={
          <>
            Visitado{p.visitedOn ? ` · ${shortDate(p.visitedOn)}` : ''}
            {p.rating ? <span aria-label={`nota ${p.rating} de 5`}> · {stars(p.rating)}</span> : null}
          </>
        }
      />
    )
  if (s.status === 'planejado') return <PlaceStatusChip place={p} className={s.overdue ? 'place-tag-late' : 'place-tag-planejado'} display={`Planejado · ${visitLabel(s.visit!)}`} />
  return <PlaceStatusChip place={p} />
}

function PlaceActions({ r, onSchedule, onVisited, onReview, reviewStatus }: { r: Row } & Actions) {
  const { p, s } = r
  if (s.status === 'quero')
    return (
      <Button size="sm" className="self-start" onClick={() => onSchedule(r)}>
        Agendar visita
      </Button>
    )
  if (s.status === 'planejado')
    return (
      <div className="flex flex-wrap gap-1.5">
        {s.overdue && (
          <Button size="sm" onClick={() => onVisited(r)}>
            Fui!
          </Button>
        )}
        <Button size="sm" variant="secondary" onClick={() => onSchedule(r)}>
          {s.overdue ? 'Remarcar' : 'Mudar a data'}
        </Button>
      </div>
    )
  const st = reviewStatus(p)
  if (st === 'feita')
    return (
      <Button size="sm" variant="secondary" className="self-start" onClick={() => onReview(r)}>
        Ver a avaliação
      </Button>
    )
  if (st === 'rascunho' || (!p.review.liked && !p.review.text))
    return (
      <Button size="sm" variant={st ? 'secondary' : 'primary'} className="self-start" onClick={() => onReview(r)}>
        {st ? 'Continuar a avaliação' : 'Avaliar'}
      </Button>
    )
  return null
}

/** O resumo do lugar no cartão: a nota pelas visitas, quantas vezes foi, quanto gastou e os desejos do cardápio. */
function PlaceCardFacts({ p }: { p: Place }) {
  const items = (useCollection('place_items').data ?? []).filter((i) => i.placeId === p.id)
  const links = useCollection('entity_links').data ?? []
  const expenses = useCollection('fin_expenses').data ?? []
  const m = placeMoney(p, items, visitExpenses(p.id, expenses, links).spentOf)
  const sc = placeScore(p)
  const visits = (p.visits ?? []).length
  const bits = [visits ? `${visits} ${visits === 1 ? 'visita' : 'visitas'}` : null, sc.count ? `média das visitas ${sc.score!.toLocaleString('pt-BR')}★` : null, m.spent ? `gastei ${priceLabel(m.spent)}` : null, m.wantedCount ? `${m.wantedCount} ${m.wantedCount === 1 ? 'desejo' : 'desejos'}${m.estimate ? ` (~${priceLabel(m.estimate)})` : ''}` : null, m.budget != null ? `orçamento ${priceLabel(m.budget)}` : null].filter(Boolean)
  if (!bits.length) return null
  return <small className="place-facts">{bits.join(' · ')}</small>
}

/** Por onde andei: uma bolinha por mês, maior quanto mais visitas (os últimos 6 meses). */
function MonthsOut({ places, today }: { places: Place[]; today: string }) {
  const months = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 6 + i, 1)).toISOString().slice(0, 7))
  const days = places.flatMap((p) => [...new Set([...(p.visits ?? []).map((v) => v.date), p.visitedOn].filter(Boolean) as string[])])
  return (
    <ol className="xm" aria-label="Visitas por mês">
      {months.map((m) => {
        const n = days.filter((d) => d.startsWith(m)).length
        const z = `${1.2 + Math.min(5, n) * 0.45}rem`
        return (
          <li key={m}>
            <i className={n ? undefined : 'is-zero'} style={{ width: z, height: z }}>
              {n || ''}
            </i>
            {new Date(`${m}-15T12:00:00`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}
          </li>
        )
      })}
    </ol>
  )
}

/** A foto do lugar; sem foto, a cor e o ícone da categoria. */
function PlaceCover({ p }: { p: Place }) {
  const { cats } = usePlaceCats()
  const cat = p.kind ? placeCatOf(cats, p.kind) : null
  const photo = p.photo ?? p.photos[0]
  return (
    <span className="xt-ph" style={{ '--p': cat?.color ?? `oklch(.55 .09 ${hueOf(p.kind ?? p.name)})` } as React.CSSProperties}>
      {cat ? <Icon name={cat.icon} strokeWidth={1.2} aria-hidden /> : <MapPin strokeWidth={1.2} aria-hidden />}
      {photo && <Photo src={photo} alt="" className="xt-img" />}
    </span>
  )
}

/** A próxima visita em destaque (23/12, opção A): a foto grande e, ao lado, quando é e o que dá para fazer. */
function NextVisit({ r, onOpen, onSchedule, onVisited }: { r: Row } & Actions) {
  const { p, s } = r
  const about = [p.kind, p.city, p.price, ...p.tags.slice(0, 1)].filter(Boolean).join(' · ')
  return (
    <section className="xh" aria-label="Próxima visita">
      <PlaceCover p={p} />
      <div className="xh-t">
        <span>
          {s.overdue ? 'A visita já passou' : 'Próxima visita'} · {visitLabel(s.visit!)}
        </span>
        <h2>
          <button type="button" className="xh-open" onClick={() => onOpen(r)}>
            {p.name}
          </button>
        </h2>
        {about && <p>{about}</p>}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => onOpen(r)}>
            Ver o lugar
          </Button>
          {s.overdue && <Button onClick={() => onVisited(r)}>Fui!</Button>}
          <Button onClick={() => onSchedule(r)}>{s.overdue ? 'Remarcar' : 'Mudar a data'}</Button>
        </div>
      </div>
    </section>
  )
}

/** Em Todos (28/12): Quero conhecer numa fileira que rola, Já fui com o que ela achou e Para avaliar. */
function Sections({ rows, ...a }: { rows: Row[] } & Actions) {
  const want = rows.filter((r) => r.s.status !== 'visitado')
  const been = rows.filter((r) => r.s.status === 'visitado')
  const rated = been.filter((r) => a.reviewStatus(r.p) === 'feita' || r.p.rating || r.p.review.liked || r.p.review.text)
  const wait = been.filter((r) => !rated.includes(r))
  const n = (k: number) => `${k} ${k === 1 ? 'lugar' : 'lugares'}`
  return (
    <>
      {want.length > 0 && (
        <section aria-label="Quero conhecer" className="xs">
          <h2>
            Quero conhecer <small>{n(want.length)}</small>
          </h2>
          <OwnGrid className="xs-row" label="Lugares que quero conhecer" items={want.map((r) => ({ ...r, id: r.p.id }))} name={(r) => r.p.name}>
            {(r) => <PlaceCard r={r} {...a} />}
          </OwnGrid>
        </section>
      )}
      {rated.length > 0 && (
        <section aria-label="Já fui" className="xs">
          <h2>
            Já fui <small>{n(rated.length)}</small>
          </h2>
          <ul className="xs-been">
            {rated.map((r) => (
              <li key={r.p.id}>
                <button type="button" onClick={() => a.onOpen(r)} aria-label={`Abrir ${r.p.name}`}>
                  <PlaceCover p={r.p} />
                  <span>
                    <b>{r.p.name}</b>
                    {r.p.rating ? <span className="xs-stars" aria-label={`nota ${r.p.rating} de 5`}>{stars(r.p.rating)}</span> : null}
                    <small>{r.p.review.liked || r.p.review.text || [r.p.visitedOn && shortDate(r.p.visitedOn), r.p.city].filter(Boolean).join(', ')}</small>
                  </span>
                </button>
                <PlaceFav p={r.p} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {wait.length > 0 && (
        <section aria-label="Para avaliar" className="xs">
          <h2>
            Para avaliar <small>{n(wait.length)}</small>
          </h2>
          <ul className="xs-been">
            {wait.map((r) => (
              <li key={r.p.id}>
                <button type="button" onClick={() => a.onOpen(r)} aria-label={`Abrir ${r.p.name}`}>
                  <PlaceCover p={r.p} />
                  <span>
                    <b>{r.p.name}</b>
                    <small>{r.p.visitedOn ? `você foi em ${shortDate(r.p.visitedOn)}` : 'você já foi'}</small>
                  </span>
                </button>
                <PlaceActions r={r} {...a} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

/** O lugar em cartão (23/12, opção A): a foto em cima; embaixo, o nome, onde fica e a próxima ação. */
function PlaceCard({ r, ...a }: { r: Row } & Actions) {
  const { p } = r
  const map = mapLink(p)
  const about = [p.kind, p.address, p.city, p.price, ...p.tags.slice(0, 2)].filter(Boolean).join(' · ')
  return (
    <article className="xt" aria-label={p.name}>
      <button type="button" className="xt-open" onClick={() => a.onOpen(r)} aria-label={`Abrir ${p.name}`}>
        <PlaceCover p={p} />
        <span className="xt-name">{p.name}</span>
      </button>
      <span className="xt-acts">
        <PlaceFav p={p} />
        <PeekPencil tipo="lugar" id={p.id} title={p.name} />
      </span>
      <div className="xt-t">
        {(about || map) && (
          <small>
            {about}
            {map && (
              <>
                {about && ' · '}
                <a href={map} target="_blank" rel="noopener noreferrer">
                  abrir no mapa ↗
                </a>
              </>
            )}
          </small>
        )}
        <PlaceCardFacts p={p} />
        {r.s.status === 'visitado' && (p.review.liked || p.review.again) && (
          <small className="xt-quote">
            {p.review.liked ? `“${p.review.liked}”` : ''}
            {p.review.again ? `${p.review.liked ? ' · ' : ''}${PLACE_AGAIN_LABELS[p.review.again]}` : ''}
          </small>
        )}
        <div className="xt-more">
          <PlaceActions r={r} {...a} />
          <StatusTag r={r} />
        </div>
      </div>
    </article>
  )
}

function PlaceTable({ rows, onOpen, stored, onStore, layout }: { rows: Row[]; onOpen: (r: Row) => void; stored?: NotionSettings; onStore?: (s: NotionSettings) => void; layout?: 'table' | 'list' }) {
  const { cats } = usePlaceCats()
  const updatePlace = useUpdate('places')
  const columns: NCol<Row>[] = [
    textCol('name', 'Lugar', (r) => r.p.name, {
      fixed: true,
      group: undefined,
      filter: undefined,
      cell: (r) => (
        <span className="flex items-center gap-1.5">
          <button type="button" className="pend-title text-left" onClick={() => onOpen(r)}>
            {r.p.name}
          </button>
          <PlaceFav p={r.p} />
          <PeekPencil tipo="lugar" id={r.p.id} title={r.p.name} />
        </span>
      ),
    }),
    textCol('kind', 'Tipo', (r) => r.p.kind, {
      chipColor: (r) => (r.p.kind ? placeCatOf(cats, r.p.kind)?.color : null),
      pick: { options: () => [...cats.map((c) => ({ value: c.name as string | null, label: c.name })), { value: null, label: 'Sem tipo' }], value: (r) => r.p.kind ?? null, onPick: (r, v) => updatePlace.mutate({ id: r.p.id, patch: { kind: v } }) },
    }),
    textCol('city', 'Cidade', (r) => r.p.city),
    textCol('status', 'Status', (r) => PLACE_STATUS_LABELS[r.s.status]),
    textCol('visit', 'Visita', (r) => (r.s.status === 'visitado' ? (r.p.visitedOn ?? '') : r.s.visit ? visitLabel(r.s.visit) : ''), {
      group: undefined,
      filter: undefined,
      cell: (r) => (r.s.status === 'visitado' ? (r.p.visitedOn ? shortDate(r.p.visitedOn) : '—') : r.s.visit ? visitLabel(r.s.visit) : '—'),
    }),
    textCol('rating', 'Nota', (r) => r.p.rating, { cell: (r) => (r.p.rating ? <span aria-label={`nota ${r.p.rating} de 5`}>{stars(r.p.rating)}</span> : '—') }),
  ]
  return <NotionTable props="lugar" label="Lugares" rows={rows} columns={columns} rowKey={(r) => r.p.id} searchText={(r) => [r.p.name, r.p.kind, r.p.city].filter(Boolean).join(' ')} countLabel={(n) => (n === 1 ? '1 lugar' : `${n} lugares`)} stored={stored} onStore={onStore} layout={layout} />
}

/** Galeria: a foto em destaque, o nome e o status embaixo. */
function PlaceGallery({ rows, onOpen }: { rows: Row[]; onOpen: (r: Row) => void }) {
  return (
    <ul className="place-gallery" aria-label="Galeria de lugares">
      {rows.map((r) => (
        <li key={r.p.id}>
          <button type="button" className="place-gallery-item" onClick={() => onOpen(r)}>
            <span className="place-photo place-gallery-photo" style={{ '--h': hueOf(r.p.kind ?? r.p.name) } as React.CSSProperties}>
              <Photo src={r.p.photo} alt="" fallback={<Compass className="h-8 w-8 opacity-70" aria-hidden />} />
            </span>
            <span className="place-gallery-name">{r.p.name}</span>
            <span className="text-xs text-muted">{[r.p.city, PLACE_STATUS_LABELS[r.s.status]].filter(Boolean).join(' · ')}</span>
          </button>
          <PeekPencil tipo="lugar" id={r.p.id} title={r.p.name} className="pencil-over" />
          <PlaceFav p={r.p} className="fav-over" />
        </li>
      ))}
    </ul>
  )
}

/** Moodboard: um mural de fotos de alturas diferentes, com o nome por cima. */
function PlaceMoodboard({ rows, onOpen }: { rows: Row[]; onOpen: (r: Row) => void }) {
  const tall = [1.25, 0.8, 1, 1.4, 0.9]
  return (
    <ul className="place-mood" aria-label="Moodboard de lugares">
      {rows.map((r, i) => (
        <li key={r.p.id}>
          <button type="button" className="place-mood-item" style={{ '--h': hueOf(r.p.kind ?? r.p.name), aspectRatio: `1 / ${tall[i % tall.length]}` } as React.CSSProperties} onClick={() => onOpen(r)} aria-label={`Abrir ${r.p.name}`}>
            <Photo src={r.p.photo} alt="" fallback={<Compass className="h-8 w-8 opacity-70" aria-hidden />} />
            <span className="place-mood-name">{r.p.name}</span>
          </button>
          <PeekPencil tipo="lugar" id={r.p.id} title={r.p.name} className="pencil-over" />
          <PlaceFav p={r.p} className="fav-over" />
        </li>
      ))}
    </ul>
  )
}

/** Lista compacta: uma linha por lugar, com a próxima ação. */
function PlaceList({ rows, ...a }: { rows: Row[] } & Actions) {
  return (
    <ul className="card m-0 flex list-none flex-col gap-1 p-2" aria-label="Lista de lugares">
      {rows.map((r) => (
        <li key={r.p.id} className="place-row">
          <span className="place-photo place-row-thumb" style={{ '--h': hueOf(r.p.kind ?? r.p.name) } as React.CSSProperties}>
            <Photo src={r.p.photo} alt="" fallback={<Compass className="h-4 w-4 opacity-70" aria-hidden />} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <button type="button" className="pend-title text-left" onClick={() => a.onOpen(r)}>
              {r.p.name}
            </button>
            <span className="truncate text-xs text-muted">{[r.p.kind, r.p.city].filter(Boolean).join(' · ')}</span>
          </span>
          <span className="hidden tablet:inline">
            <StatusTag r={r} />
          </span>
          <PlaceActions r={r} {...a} />
          <PlaceFav p={r.p} />
          <PeekPencil tipo="lugar" id={r.p.id} title={r.p.name} />
        </li>
      ))}
    </ul>
  )
}

/** O tipo do lugar na cor e com o símbolo da categoria. */
/** ★ do lugar (a mesma nos cartões, na galeria, no moodboard, na lista e na página do lugar). */
export function PlaceFav({ p, className }: { p: Place; className?: string }) {
  const update = useUpdate('places')
  return <FavStar className={className} on={!!p.favorite} label={p.name} onChange={(favorite) => update.mutate({ id: p.id, patch: { favorite } })} />
}

export function PlaceKindTag({ kind }: { kind: string }) {
  const { cats } = usePlaceCats()
  const c = placeCatOf(cats, kind)
  return (
    <span className="cat-tag" style={{ '--c': c?.color ?? 'var(--v-no-pillar)' } as React.CSSProperties}>
      {c && <DuoIcon name={c.icon} color="#fff" size="sm" />}
      {kind}
    </span>
  )
}

/** A fotinho do lugar (ou o alfinete, sem foto). */
function PlaceThumb({ p }: { p: Place }) {
  return (
    <span className="panel-thumb" aria-hidden>
      <Photo src={p.photo ?? p.photos[0]} alt="" fallback={<MapPin className="h-4 w-4" />} />
    </span>
  )
}
