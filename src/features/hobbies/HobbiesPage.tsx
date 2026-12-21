import { useState } from 'react'
import { HobbyStatusChip } from '../catalog/StatusChips'
import { Plus } from 'lucide-react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate, useInsert } from '@/data/hooks'
import { Button, EmptyState } from '@/design-system/components'
import type { CalendarData } from '@/domain/calendar'
import { HOBBY_STATUSES, type Hobby, type HobbyStatus } from '@/domain/entities'
import { agoLabel, categoryTree, fmtMinutes, HOBBY_STATUS_LABELS, hobbyCounts, hobbyStatusPatch, minutesInMonth, photosInOrder, splitCategory } from '@/domain/hobbies'
import { dayMonth, todayISO } from '@/lib/format'
import { ForeignView } from '../catalog/ForeignView'
import { hobbyItem } from '../catalog/adapters'
import { allViewOptions, type AnyView } from '../catalog/options'
import { PageHeader } from '../common/PageHeader'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { StatStrip } from '../common/StatStrip'
import { DrawButton } from '../draw/DrawDialog'
import { Photo } from '../explore/PhotoField'
import { FilterSelect } from '../watch/parts'
import { HobbyDialog } from './HobbyDialog'
import { HobbyIcon } from './HobbyIcon'
import { HobbyPage } from './HobbyPage'
import { usePeek } from '../item/peek'
import { matchesItem } from '@/lib/search'
import { SearchBox } from '../common/SearchBox'
import { FavFilter } from '../common/FavFilter'
import { FavStar } from '../common/FavStar'
import { useEditItem } from '../item/useOpenItem'
import { PeekPencil } from '../calendar/ItemPencil'
import { BlockCard } from '../common/BlockCard'
import { pillarVar } from '@/domain/pillars'
import { WithItemProps } from '../common/customProps'
import { PickChip } from '../common/EditChips'
import { NotionTable, textCol, type NotionSettings } from '../common/NotionTable'
import { MyOrderScope, OwnGrid, useMyOrder } from '../common/MyOrder'

type Show = 'todos' | HobbyStatus
const IDS = ['cards', 'table', 'photos'] as const
type HView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { cards: 'foto de capa e o andamento', photos: 'todas as fotos do que você fez' }, { cards: 'Cartão com capa' }, { things: true, form: true })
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
  const [subcat, setSubcat] = useState('')
  const [find, setFind] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [creating, setCreating] = useState(false)
  const views = usePageViews('hobbies', 'hobbies', OPTIONS, DEFAULTS)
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
  const subs = cats.find((x) => x.cat === category)?.subs ?? []

  return (
    <MyOrderScope order={order}>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <StatStrip label="Contadores" buttons items={STATS.map((st) => ({ key: st.key, label: st.label, value: st.n, pct: c.todos ? (st.n / c.todos) * 100 : 0, pressed: show === st.key, onClick: () => setShow(st.key) }))} />

        <div className="page-toolbar">
          <ViewTabs label="Visualização dos hobbies" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel="Hobbies" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <DrawButton kind="hobby" />
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus /> Novo hobby
            </Button>
          </div>
        </div>
        {hobbies.length > 0 && (
          <div className="filter-bar">
            {cats.length > 0 && <FilterSelect label="Categoria" value={category} onChange={(v) => (setCategory(v), setSubcat(''))} options={cats.map((x) => ({ value: x.cat, label: x.cat }))} />}
            {subs.length > 0 && (
              <>
                <span className="text-muted" aria-hidden="true">
                  ›
                </span>
                <FilterSelect label="Subcategoria" value={subcat} onChange={setSubcat} options={subs.map((x) => ({ value: x, label: x }))} />
              </>
            )}
            <FavFilter on={onlyFav} onChange={setOnlyFav} label="Só os hobbies favoritos" />
            <SearchBox className="ml-auto" label="Buscar em Hobbies" value={find} onChange={setFind} />
          </div>
        )}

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
          <OwnGrid className="inspo-cats bcard-grid" label="Hobbies" items={shown} name={(h) => h.name}>
            {(h) => <HobbyCard h={h} today={today} onOpen={() => open(h)} />}
          </OwnGrid>
        ) : view === 'photos' ? (
          <Gallery hobbies={shown} onOpen={open} />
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

function HobbyCard({ h, today, onOpen }: { h: Hobby; today: string; onOpen: () => void }) {
  const ago = agoLabel(h.lastPracticed, today)
  const m = minutesInMonth(h.journal, today.slice(0, 7))
  const color = h.pillar ? pillarVar(h.pillar) : 'var(--v-brand)'
  const extra = [h.status === 'praticando' && ago ? `última vez ${ago}` : null, h.photos.length ? `${h.photos.length} ${h.photos.length === 1 ? 'foto' : 'fotos'}` : null, m ? `${fmtMinutes(m)} este mês` : null].filter(Boolean)
  return (
    <BlockCard
      as="article"
      label={h.name}
      className="h-full"
      color={color}
      kicker={['Hobby', h.category].filter(Boolean).join(' · ')}
      title={h.name}
      icon={<HobbyIcon h={h} size="xl" />}
      onOpen={onOpen}
      actions={
        <>
          <HobbyFav h={h} />
          <PeekPencil tipo="hobby" id={h.id} title={h.name} />
        </>
      }
      meta={extra.join(' · ') || null}
    >
      <span className="flex flex-wrap items-center gap-1.5">
        <HobbyStatusChip hobby={h} className={`hobby-tag is-${h.status}`} />
      </span>
      {h.status === 'quero' && h.materials && <span className="line-clamp-2 text-xs text-muted">materiais: {h.materials}</span>}
    </BlockCard>
  )
}

/** Todas as fotos do que ela fez, da mais nova para a mais antiga. */
function Gallery({ hobbies, onOpen }: { hobbies: Hobby[]; onOpen: (h: Hobby) => void }) {
  const all = hobbies.flatMap((h) => photosInOrder(h.photos).map((p) => ({ h, p }))).sort((a, b) => (b.p.date ?? '').localeCompare(a.p.date ?? ''))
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
