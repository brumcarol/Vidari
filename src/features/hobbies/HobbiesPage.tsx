import { useState, type CSSProperties } from 'react'
import { Plus } from 'lucide-react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate, useInsert } from '@/data/hooks'
import { Button, EmptyState } from '@/design-system/components'
import type { CalendarData } from '@/domain/calendar'
import { HOBBY_STATUSES, type Hobby, type HobbyStatus } from '@/domain/entities'
import { CatsButton, CatsEditor } from '../common/CatsEditor'
import { agoLabel, categoryTree, fmtMinutes, HOBBY_STATUS_LABELS, hobbyCounts, hobbyStatusPatch, minutesInMonth, photosInOrder, splitCategory } from '@/domain/hobbies'
import { addDaysISO, dayMonth, todayISO } from '@/lib/format'
import { ForeignView } from '../catalog/ForeignView'
import { GroupedCards } from '../catalog/ItemViews'
import { hobbyItem } from '../catalog/adapters'
import { allViewOptions, type AnyView } from '../catalog/options'
import { PageHeader } from '../common/PageHeader'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { CountChips } from '../common/Toolbar'
import { DrawButton } from '../draw/DrawDialog'
import { Photo } from '../explore/PhotoField'
import { FilterSelect } from '../watch/parts'
import { HobbyDialog } from './HobbyDialog'
import { HobbyIcon } from './HobbyIcon'
import { HobbyPicture } from './art'
import { toneAt } from '../common/tones'
import { HobbyPage } from './HobbyPage'
import { usePeek } from '../item/peek'
import { matchesItem } from '@/lib/search'
import { SearchBox } from '../common/SearchBox'
import { FavFilter } from '../common/FavFilter'
import { FavStar } from '../common/FavStar'
import { useEditItem } from '../item/useOpenItem'
import { PeekPencil } from '../calendar/ItemPencil'
import { WithItemProps } from '../common/customProps'
import { PickChip } from '../common/EditChips'
import { NotionTable, textCol, type NotionSettings } from '../common/NotionTable'
import { MyOrderScope, OwnGrid, useMyOrder } from '../common/MyOrder'

type Show = 'todos' | HobbyStatus
const IDS = ['cards', 'table', 'photos'] as const
type HView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { cards: 'o último que você praticou, os que quer aprender e as suas fotos', photos: 'todas as fotos do que você fez' }, { cards: 'Ateliê' }, { things: true, form: true })
const isOwn = (v: HView) => (IDS as readonly string[]).includes(v)
const DEFAULTS: HView[] = ['cards', 'table', 'photos']
const EMPTY: never[] = []
const NO_DATES: CalendarData = { events: EMPTY, eventLogs: EMPTY, tasks: EMPTY, taskLogs: EMPTY, routine: EMPTY, routineLogs: EMPTY, habits: EMPTY, habitLogs: EMPTY }
const ORDER: Record<HobbyStatus, number> = { praticando: 0, quero: 1, pausado: 2 }

export type HobbySearch = { h?: string }
export const validateHobbySearch = (s: Record<string, unknown>): HobbySearch => ({ h: typeof s.h === 'string' ? s.h : undefined })

/** Hobbies: contadores, cards, tabela e a galeria de fotos. Com ?h= abre a página do hobby. */
export function HobbiesPage() {
  const order = useMyOrder('hobbies')
  const editItem = useEditItem()
  const page = pageByKey('hobbies')!
  const search = useSearch({ strict: false }) as HobbySearch
  const navigate = useNavigate()
  const today = todayISO()
  const q = useCollection('hobbies')
  const hobbies = q.data ?? EMPTY
  const update = useUpdate('hobbies')
  const insertHobby = useInsert('hobbies')
  const [show, setShow] = useState<Show>('todos')
  const [category, setCategory] = useState('')
  const [catsOpen, setCatsOpen] = useState(false)
  const [subcat, setSubcat] = useState('')
  const [find, setFind] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [creating, setCreating] = useState(false)
  const views = usePageViews('hobbies-2', 'hobbies', OPTIONS, DEFAULTS, 'hobbies')
  const [picked, setPicked] = useState<HView | null>(null)
  const view: HView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'cards')
  const go = (s: HobbySearch) => void navigate({ to: page.path, search: s })
  const peek = usePeek((s) => s.open)
  const open = (h: Hobby) => peek({ tipo: 'hobby', id: h.id })

  if (search.h) {
    const h = hobbies.find((x) => x.id === search.h)
    if (h) return <WithItemProps tipo="hobby" id={h.id}><HobbyPage hobby={h} onBack={() => go({})} /></WithItemProps>
    if (!q.isLoading) return <Missing onBack={() => go({})} />
  }

  const c = hobbyCounts(hobbies)
  const shownBase = hobbies
    .filter((h) => show === 'todos' || h.status === show)
    .filter((h) => {
      const c = splitCategory(h.category)
      return (!category || c.cat === category) && (!subcat || c.sub === subcat)
    })
    .filter((h) => !onlyFav || h.favorite)
    .filter((h) => matchesItem(h, find))
    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || (b.lastPracticed ?? '').localeCompare(a.lastPracticed ?? '') || b.position - a.position)
  const shown = order.apply(shownBase, (h) => h.id)
  const STATS: { key: Show; n: number; label: string }[] = [
    { key: 'todos', n: c.todos, label: 'Todos' },
    { key: 'quero', n: c.quero, label: 'Quero aprender' },
    { key: 'praticando', n: c.praticando, label: 'Praticando' },
    { key: 'pausado', n: c.pausado, label: 'Pausados' },
  ]
  const setStatus = (h: Hobby, s: HobbyStatus) => update.mutate({ id: h.id, patch: hobbyStatusPatch(h, s, today) })
  const cats = categoryTree(hobbies)
  // o destaque é o que ela praticou por último; com filtro ligado ele também aparece na lista, para o filtro não esconder nada
  const star = hobbies.filter((h) => h.status === 'praticando' && h.lastPracticed).sort((a, b) => b.lastPracticed!.localeCompare(a.lastPracticed!))[0]
  // cada hobby com a sua cor, pela ordem em que ela criou: vizinhos não repetem
  const born = [...hobbies].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((h) => h.id)
  const tone = (h: Hobby) => toneAt(born.indexOf(h.id))
  const filtering = show !== 'todos' || !!category || onlyFav || !!find.trim()
  const subs = cats.find((x) => x.cat === category)?.subs ?? []

  const rest = filtering ? shown : shown.filter((h) => h.id !== star?.id)
  const atelier = (l: Hobby[]) => <Atelier tone={tone} list={l} all={filtering ? shown : hobbies} today={today} onOpen={open} onStatus={setStatus} onGallery={views.enabled.includes('photos') ? () => setPicked('photos') : undefined} />
  return (
    <MyOrderScope order={order}>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        {view === 'cards' && star && <Star h={star} c={tone(star)} today={today} onOpen={() => open(star)} onLog={() => go({ h: star.id })} />}
        <div className="flex flex-col gap-2.5">
          <div className="hb-bar">
            <CountChips label="Contadores" value={show} onChange={setShow} options={STATS.map((st) => ({ value: st.key, label: st.label, n: st.n }))} />
            <div className="hb-bar-end">
              {hobbies.length > 0 && <SearchBox label="Buscar em Hobbies" value={find} onChange={setFind} />}
              <ViewsMenu pageLabel="Hobbies" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
              <DrawButton kind="hobby" />
              <Button size="sm" onClick={() => setCreating(true)}>
                <Plus /> Novo hobby
              </Button>
            </div>
          </div>
          <div className="filter-bar">
            {hobbies.length > 0 && <FavFilter on={onlyFav} onChange={setOnlyFav} label="Só os hobbies favoritos" />}
            <ViewTabs label="Visualização dos hobbies" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
            {cats.length > 0 && <FilterSelect label="Categoria" value={category} onChange={(v) => (setCategory(v), setSubcat(''))} options={cats.map((x) => ({ value: x.cat, label: x.cat }))} />}
            {cats.length > 0 && <CatsButton onClick={() => setCatsOpen(true)} />}
            {catsOpen && (
              <CatsEditor
                page="Hobbies"
                canAdd={false}
                hint="Os hobbies acompanham o nome novo. Uma categoria nova aparece aqui quando você a escolhe num hobby."
                rows={cats.map((x) => ({ id: x.cat, name: x.cat }))}
                count={(id) => ((n) => `${n} ${n === 1 ? 'hobby' : 'hobbies'}`)(hobbies.filter((x) => splitCategory(x.category).cat === id).length)}
                onSave={(l) => {
                  for (const x of hobbies) {
                    const c = splitCategory(x.category)
                    const now = l.find((r) => r.id === c.cat)?.name
                    if (c.cat && now !== c.cat) update.mutate({ id: x.id, patch: { category: now ? [now, c.sub].filter(Boolean).join(' · ') : null } })
                  }
                  setCategory('')
                  setSubcat('')
                }}
                onClose={() => setCatsOpen(false)}
              />
            )}
            {subs.length > 0 && (
              <>
                <span className="text-muted" aria-hidden="true">
                  ›
                </span>
                <FilterSelect label="Subcategoria" value={subcat} onChange={setSubcat} options={subs.map((x) => ({ value: x, label: x }))} />
              </>
            )}
          </div>
        </div>

        {!isOwn(view) ? (
          <ForeignView key={view} id={view} data={NO_DATES} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)} items={shown.map((h) => hobbyItem(h, () => open(h), () => editItem('hobby', h.id)))} newItem={{ title: 'Novo hobby', withDate: false, create: (v) => insertHobby.mutate({ name: v.title, status: 'quero', links: [], photos: [], journal: [], lastPracticed: null, rating: null, position: Date.now() }) }} />
        ) : q.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : shown.length === 0 ? (
          <div className="card">
            <EmptyState title={hobbies.length ? 'Nada aqui com este filtro' : 'Nenhum hobby ainda'}>
              <p className="m-0">Guarde os hobbies que você pratica e os que quer aprender, com descrição, materiais, links, um diário dos dias de prática e as fotos do que você fez.</p>
              <Button className="mt-3" onClick={() => setCreating(true)}>
                Adicionar hobby
              </Button>
            </EmptyState>
          </div>
        ) : view === 'cards' ? (
          // só com o hobby em destaque (sem outros), o ateliê ainda mostra o que ela fez
          !rest.length ? (
            atelier(rest)
          ) : (
            <GroupedCards items={rest} toItem={(h) => hobbyItem(h, () => open(h))} {...views.grouping(view)} render={atelier} />
          )
        ) : view === 'photos' ? (
          <GroupedCards items={shown} toItem={(h) => hobbyItem(h, () => open(h))} {...views.grouping(view)} render={(l) => (
          <Gallery hobbies={l} onOpen={open} />
          )} />
        ) : (
          <NotionTable
            props="hobby"
            label="Hobbies"
            rows={shown}
            rowKey={(h) => h.id}
            searchText={(h) => `${h.name} ${h.category ?? ''}`}
            countLabel={(n) => (n === 1 ? '1 hobby' : `${n} hobbies`)}
            stored={views.optionsOf('table').nt as NotionSettings | undefined}
            onStore={(nt) => views.setOptions('table', { nt })}
            columns={[
              textCol<Hobby>('name', 'Hobby', (h) => h.name, {
                fixed: true,
                group: undefined,
                filter: undefined,
                cell: (h) => (
                  <span className="flex items-center gap-1.5">
                    <HobbyIcon h={h} size="sm" />
                    <button type="button" className="pend-title text-left" onClick={() => open(h)}>
                      {h.name}
                    </button>
                    <HobbyFav h={h} />
                    <PeekPencil tipo="hobby" id={h.id} title={h.name} />
                  </span>
                ),
              }),
              textCol<Hobby>('category', 'Categoria', (h) => h.category, {
                pick: {
                  options: () => [...[...new Set((q.data ?? []).map((x) => x.category).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b, 'pt-BR')).map((c) => ({ value: c as string | null, label: c })), { value: null, label: 'Sem categoria' }],
                  value: (h) => h.category ?? null,
                  onPick: (h, v) => update.mutate({ id: h.id, patch: { category: v } }),
                },
              }),
              textCol<Hobby>('status', 'Status', (h) => HOBBY_STATUS_LABELS[h.status], {
                cell: (h) => <PickChip label="Status" display={HOBBY_STATUS_LABELS[h.status]} value={h.status} options={HOBBY_STATUSES.map((k) => ({ value: k, label: HOBBY_STATUS_LABELS[k] }))} onPick={(v) => setStatus(h, v as HobbyStatus)} />,
              }),
              textCol<Hobby>('since', 'Desde', (h) => h.startedOn, { group: undefined, filter: undefined, cell: (h) => (h.startedOn ? dayMonth(h.startedOn) + '/' + h.startedOn.slice(2, 4) : '—') }),
              textCol<Hobby>('last', 'Última vez', (h) => h.lastPracticed, { group: undefined, filter: undefined, cell: (h) => agoLabel(h.lastPracticed, today) ?? '—' }),
              textCol<Hobby>('month', 'Este mês', (h) => minutesInMonth(h.journal, today.slice(0, 7)), {
                group: undefined,
                filter: undefined,
                cell: (h) => {
                  const m = minutesInMonth(h.journal, today.slice(0, 7))
                  return m ? fmtMinutes(m) : '—'
                },
              }),
              textCol<Hobby>('photos', 'Fotos', (h) => h.photos.length, { group: undefined, filter: undefined, cell: (h) => h.photos.length || '—' }),
            ]}
          />
        )}
      </div>
      <HobbyDialog hobby={null} open={creating} onOpenChange={setCreating} onCreated={(id) => go({ h: id })} />
    </MyOrderScope>
  )
}

const FORTNIGHT = Array.from({ length: 14 }, (_, i) => i - 13)

/** O que ela praticou por último: a foto (ou o desenho), o mês e os dias das duas últimas semanas. */
function Star({ h, c, today, onOpen, onLog }: { h: Hobby; c: string; today: string; onOpen: () => void; onLog: () => void }) {
  const m = minutesInMonth(h.journal, today.slice(0, 7))
  const days = new Set(h.journal.map((l) => l.date))
  const n = FORTNIGHT.filter((i) => days.has(addDaysISO(today, i))).length
  const facts = [m ? `${fmtMinutes(m)} este mês` : null, h.photos.length ? photosLabel(h) : null].filter(Boolean).join(' · ')
  return (
    <section className="hb-star" style={{ '--c': c } as CSSProperties} aria-label="O último que você praticou">
      <button type="button" className="hb-star-pic" onClick={onOpen} tabIndex={-1} aria-hidden="true">
        <HobbyPicture h={h} c={c} />
      </button>
      <div className="hb-star-tx">
        <small>O último que você praticou, {agoLabel(h.lastPracticed, today)}</small>
        <h2>{h.name}</h2>
        {facts && <p>{facts}</p>}
        <div className="hb-dots" role="img" aria-label={`Nas últimas duas semanas: ${n} ${n === 1 ? 'dia' : 'dias'} de prática`}>
          {FORTNIGHT.map((i) => (
            <i key={i} className={days.has(addDaysISO(today, i)) ? 'is-on' : undefined} />
          ))}
        </div>
        <div className="hb-star-acts">
          <button type="button" className="hb-btn is-main" onClick={onLog}>
            Registrar prática
          </button>
          <button type="button" className="hb-btn" onClick={onOpen} aria-label={`Abrir ${h.name}`}>
            Abrir
          </button>
          <HobbyFav h={h} />
          <PeekPencil tipo="hobby" id={h.id} title={h.name} />
        </div>
      </div>
    </section>
  )
}

const photosLabel = (h: Hobby) => `${h.photos.length} ${h.photos.length === 1 ? 'foto' : 'fotos'}`

/** Praticando em quadros; Quero aprender e Em pausa em linhas; as fotos mais novas num mural. */
function Atelier({ tone, list, all, today, onOpen, onStatus, onGallery }: { tone: (h: Hobby) => string; list: Hobby[]; all: Hobby[]; today: string; onOpen: (h: Hobby) => void; onStatus: (h: Hobby, s: HobbyStatus) => void; onGallery?: () => void }) {
  const by = (s: HobbyStatus) => list.filter((h) => h.status === s)
  const now = by('praticando')
  const want = by('quero')
  const paused = by('pausado')
  const wall = allPhotos(all).slice(0, 4)
  return (
    <>
      {now.length > 0 && (
        <section aria-label="Praticando">
          <h2 className="hb-h">Praticando</h2>
          <OwnGrid className="hb-grid" label="Praticando" items={now} name={(h) => h.name}>
            {(h) => <HobbyCard h={h} c={tone(h)} today={today} onOpen={() => onOpen(h)} />}
          </OwnGrid>
        </section>
      )}
      <div className={want.length + paused.length > 0 && wall.length > 0 ? 'hb-duo' : undefined}>
        {want.length + paused.length > 0 && (
          <div className="flex flex-col gap-5">
            {want.length > 0 && (
              <section aria-label="Quero aprender">
                <h2 className="hb-h">Quero aprender</h2>
                <OwnGrid className="hb-rows" label="Quero aprender" items={want} name={(h) => h.name}>
                  {(h) => <HobbyRow h={h} c={tone(h)} sub={h.materials || h.category} act="Começar" onAct={() => onStatus(h, 'praticando')} onOpen={() => onOpen(h)} />}
                </OwnGrid>
              </section>
            )}
            {paused.length > 0 && (
              <section aria-label="Em pausa">
                <h2 className="hb-h is-sm">Em pausa</h2>
                <OwnGrid className="hb-rows is-off" label="Em pausa" items={paused} name={(h) => h.name}>
                  {(h) => <HobbyRow h={h} c={tone(h)} sub={h.lastPracticed ? `última vez ${agoLabel(h.lastPracticed, today)}` : h.category} act="Voltar a praticar" onAct={() => onStatus(h, 'praticando')} onOpen={() => onOpen(h)} />}
                </OwnGrid>
              </section>
            )}
          </div>
        )}
        {wall.length > 0 && (
          <section aria-label="O que você fez">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="hb-h">O que você fez</h2>
              {onGallery && (
                <button type="button" className="hb-more" onClick={onGallery}>
                  galeria ›
                </button>
              )}
            </div>
            <ul className="hb-wall">
              {wall.map(({ h, p }) => (
                <li key={h.id + p.id}>
                  <button type="button" onClick={() => onOpen(h)} aria-label={`${h.name}${p.caption ? `: ${p.caption}` : ''}${p.date ? `, ${dayMonth(p.date)}` : ''}`}>
                    <Photo src={p.ref} alt="" />
                    <span>
                      {p.caption || h.name}
                      {p.date ? `, ${dayMonth(p.date)}` : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  )
}

function HobbyCard({ h, c, today, onOpen }: { h: Hobby; c: string; today: string; onOpen: () => void }) {
  const m = minutesInMonth(h.journal, today.slice(0, 7))
  const meta = [agoLabel(h.lastPracticed, today) ?? 'ainda sem dia anotado', m ? `${fmtMinutes(m)} este mês` : null].filter(Boolean).join(' · ')
  return (
    <article className="hb-card" aria-label={h.name}>
      <button type="button" className="hb-card-open" onClick={onOpen} aria-label={`Abrir ${h.name}`}>
        <span className="hb-pic">
          <HobbyPicture h={h} c={c} />
        </span>
        <b>{h.name}</b>
        <small>{meta}</small>
      </button>
      <span className="hb-card-acts">
        <HobbyFav h={h} />
        <PeekPencil tipo="hobby" id={h.id} title={h.name} />
      </span>
    </article>
  )
}

function HobbyRow({ h, c, sub, act, onAct, onOpen }: { h: Hobby; c: string; sub?: string | null; act: string; onAct: () => void; onOpen: () => void }) {
  return (
    <article className="hb-row" style={{ '--c': c } as CSSProperties} aria-label={h.name}>
      <button type="button" className="hb-row-open" onClick={onOpen} aria-label={`Abrir ${h.name}`}>
        <b>{h.name}</b>
        {sub && <small>{sub}</small>}
      </button>
      <HobbyFav h={h} />
      <PeekPencil tipo="hobby" id={h.id} title={h.name} />
      <button type="button" className="hb-row-act" onClick={onAct} aria-label={`${act}: ${h.name}`}>
        {act}
      </button>
    </article>
  )
}

const allPhotos = (hobbies: Hobby[]) => hobbies.flatMap((h) => photosInOrder(h.photos).map((p) => ({ h, p }))).sort((a, b) => (b.p.date ?? '').localeCompare(a.p.date ?? ''))

/** Todas as fotos do que ela fez, da mais nova para a mais antiga. */
function Gallery({ hobbies, onOpen }: { hobbies: Hobby[]; onOpen: (h: Hobby) => void }) {
  const all = allPhotos(hobbies)
  if (!all.length)
    return (
      <div className="card">
        <EmptyState title="Nenhuma foto ainda">
          <p className="m-0">Abra um hobby e use “+ foto” em “Fotos do que você fez”. Todas as fotos aparecem aqui juntas.</p>
        </EmptyState>
      </div>
    )
  return (
    <ul className="hobby-gallery" aria-label="Galeria de fotos dos hobbies">
      {all.map(({ h, p }) => (
        <li key={h.id + p.id}>
          <button type="button" className="hobby-photo" onClick={() => onOpen(h)} aria-label={`${h.name}${p.date ? `, ${dayMonth(p.date)}` : ''}${p.caption ? `: ${p.caption}` : ''}`}>
            <Photo src={p.ref} alt="" />
            <span className="hobby-photo-cap">
              <b>{h.name}</b>
              {p.date ? ` · ${dayMonth(p.date)}` : ''}
              {p.caption ? ` · ${p.caption}` : ''}
            </span>
          </button>
          <PeekPencil tipo="hobby" id={h.id} title={h.name} className="pencil-over" />
        </li>
      ))}
    </ul>
  )
}

/** ★ do hobby (cartões, tabela e página do hobby). */
export function HobbyFav({ h, className }: { h: Hobby; className?: string }) {
  const update = useUpdate('hobbies')
  return <FavStar className={className} on={!!h.favorite} label={h.name} onChange={(favorite) => update.mutate({ id: h.id, patch: { favorite } })} />
}

function Missing({ onBack }: { onBack: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <div className="card">
        <EmptyState title="Este hobby não existe mais">
          <p className="m-0">Ele pode ter sido excluído (fica na Lixeira por 30 dias).</p>
          <Button className="mt-3" onClick={onBack}>
            Voltar
          </Button>
        </EmptyState>
      </div>
    </div>
  )
}
