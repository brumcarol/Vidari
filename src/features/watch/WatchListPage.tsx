import { genrePick } from '../common/genrePick'
import { ItemKanban } from '../common/ItemKanban'
import { Capsule } from '../common/Capsule'
import { PickChip } from '../common/EditChips'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { FavStar } from '../common/FavStar'
import { Button, EmptyState } from '@/design-system/components'
import type { CalendarData } from '@/domain/calendar'
import { TITLE_STATUSES, type Genre, type Title, type TitleKind, type TitleStatus } from '@/domain/entities'
import { familyIds, genrePair } from '@/domain/genres'
import { episodeProgress, platformsOf, statusLabel, statusPatch, titleCounts, TITLE_KIND_LABELS } from '@/domain/watch'
import { todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { StatStrip } from '../common/StatStrip'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { titleItem } from '../catalog/adapters'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { DrawButton } from '../draw/DrawDialog'
import { FranchisePage } from './FranchisePage'
import { FilterSelect, Poster, Stars, GenreFilter, genreFilterId, NO_GENRE, type GenreFilterValue } from './parts'
import { StatusTag } from './StatusTag'
import { TitleDialog } from './TitleDialog'
import { TitlePage } from './TitlePage'
import { usePeek } from '../item/peek'
import { matchesItem } from '@/lib/search'
import { SearchBox } from '../common/SearchBox'
import { FavFilter } from '../common/FavFilter'
import { useEditItem } from '../item/useOpenItem'
import { PeekPencil } from '../calendar/ItemPencil'
import { SeasonsView } from './SeasonsView'
import { WithItemProps } from '../common/customProps'
import { NotionTable, textCol, type NCol } from '../common/NotionTable'
import { MyOrderScope, OwnGrid, useMyOrder } from '../common/MyOrder'

type Show = 'todos' | 'quero' | 'assistindo' | 'finalizado'
/** cor da cápsula do status na tabela */
const STATUS_TONE: Record<TitleStatus, string> = { quero: 'var(--v-muted)', assistindo: 'var(--v-status-em-andamento)', finalizado: 'var(--v-status-concluido)', pausado: 'var(--v-status-pausado)', abandonado: 'var(--v-status-cancelado)' }
const IDS = ['posters', 'table', 'kanban', 'gallery'] as const
/** As Séries têm também Temporadas (3.13), a primeira delas. */
const SERIE_IDS = ['seasons', ...IDS] as const
type WView = (typeof SERIE_IDS)[number] | AnyView
const HINTS = { posters: 'pôster com as informações ao lado', kanban: 'por status', gallery: 'só os pôsteres', seasons: 'o andamento de cada temporada e o próximo episódio' }
const LABELS = { posters: 'Pôster completo', table: 'Planilha' }
const OPTIONS = allViewOptions<WView>(IDS, HINTS, LABELS, { things: true, form: true })
const SERIE_OPTIONS = allViewOptions<WView>(SERIE_IDS, HINTS, LABELS, { things: true, form: true })
const isOwn = (v: WView) => (SERIE_IDS as readonly string[]).includes(v)
const DEFAULTS: WView[] = ['posters', 'table', 'kanban', 'gallery']
const SERIE_DEFAULTS: WView[] = ['seasons', 'posters', 'table', 'kanban', 'gallery']
const EMPTY: never[] = []
const NO_DATES: CalendarData = { events: EMPTY, eventLogs: EMPTY, tasks: EMPTY, taskLogs: EMPTY, routine: EMPTY, routineLogs: EMPTY, habits: EMPTY, habitLogs: EMPTY }

export type WatchSearch = { t?: string; f?: string }
export const validateWatchSearch = (s: Record<string, unknown>): WatchSearch => ({ t: typeof s.t === 'string' ? s.t : undefined, f: typeof s.f === 'string' ? s.f : undefined })

/** Filmes ou Séries: contadores, pôsteres e as outras visualizações. Com ?t= abre a página do título; com ?f=, a da franquia. */
export function WatchListPage({ kind }: { kind: TitleKind }) {  const order = useMyOrder(kind === 'serie' ? 'series' : 'filmes')
  const editItem = useEditItem()
  const pageKey = kind === 'filme' ? 'assistir-filmes' : 'assistir-series'
  const page = pageByKey(pageKey)!
  const L = TITLE_KIND_LABELS[kind]
  const search = useSearch({ strict: false }) as WatchSearch
  const navigate = useNavigate()
  const today = todayISO()
  const q = useCollection('titles')
  const all = q.data ?? EMPTY
  const titles = all.filter((t) => t.kind === kind)
  const genres = useCollection('genres').data ?? EMPTY
  const franchises = useCollection('franchises').data ?? EMPTY
  const update = useUpdate('titles')
  const insert = useInsert('titles')
  const [show, setShow] = useState<Show>('todos')
  const [genreF, setGenreF] = useState<GenreFilterValue>(NO_GENRE)
  const genre = genreFilterId(genreF)
  const [platform, setPlatform] = useState('')
  const [find, setFind] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [creating, setCreating] = useState(false)
  const opts = kind === 'serie' ? SERIE_OPTIONS : OPTIONS
  const views = usePageViews(pageKey, 'titles', opts, kind === 'serie' ? SERIE_DEFAULTS : DEFAULTS)
  const [picked, setPicked] = useState<WView | null>(null)
  const view: WView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'posters')

  const go = (s: WatchSearch) => void navigate({ to: page.path, search: s })
  const peek = usePeek((s) => s.open)
  const openTitle = (t: Title) => peek({ tipo: 'titulo', id: t.id })

  if (search.t) {
    const t = all.find((x) => x.id === search.t)
    if (t) return <WithItemProps tipo="titulo" id={t.id}><TitlePage title={t} onBack={() => go({})} onFranchise={(id) => go({ f: id })} /></WithItemProps>
    if (!q.isLoading) return <Missing what={L.one.toLowerCase()} onBack={() => go({})} />
  }
  if (search.f && kind === 'filme') {
    const f = franchises.find((x) => x.id === search.f)
    if (f) return <FranchisePage franchise={f} onBack={() => go({})} onOpen={openTitle} />
  }

  const counts = titleCounts(titles)
  const gIds = genre ? familyIds(genres, genre) : null
  const shownBase = titles
    .filter((t) => show === 'todos' || t.status === show)
    .filter((t) => !gIds || t.genreIds.some((id) => gIds.has(id)))
    .filter((t) => !platform || t.platform?.trim() === platform)
    .filter((t) => !onlyFav || t.favorite)
    .filter((t) => matchesItem(t, find, ...genres.filter((g) => t.genreIds.includes(g.id)).map((g) => g.name), franchises.find((f) => f.id === t.franchiseId)?.name))
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || (b.finishedOn ?? '').localeCompare(a.finishedOn ?? '') || b.position - a.position)
  const shown = order.apply(shownBase, (t) => t.id)
  const STATS: { key: Show; n: number; label: string }[] = [
    { key: 'todos', n: counts.todos, label: 'Todos os títulos' },
    { key: 'quero', n: counts.quero, label: 'Quero assistir' },
    { key: 'assistindo', n: counts.assistindo, label: 'Assistindo' },
    { key: 'finalizado', n: counts.finalizado, label: kind === 'serie' ? 'Finalizadas' : 'Finalizados' },
  ]
  const kindFranchises = kind === 'filme' ? franchises.filter((f) => titles.some((t) => t.franchiseId === f.id) && (!onlyFav || f.favorite)).sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite)) : []
  const setStatus = (t: Title, s: TitleStatus) => update.mutate({ id: t.id, patch: statusPatch(t, s, today) })

  return (
    <MyOrderScope order={order}>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <StatStrip label="Contadores" buttons items={STATS.map((st) => ({ key: st.key, label: st.label, value: st.n, pct: counts.todos ? (st.n / counts.todos) * 100 : 0, pressed: show === st.key, onClick: () => setShow(st.key) }))} />

        <div className="page-toolbar">
          <ViewTabs label={`Visualização d${kind === 'serie' ? 'as séries' : 'os filmes'}`} options={opts} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SearchBox className="tb-search" label={`Buscar em ${L.many}`} value={find} onChange={setFind} />
            <ViewsMenu pageLabel={L.many} options={opts} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <DrawButton kind={kind} />
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus /> {L.novo}
            </Button>
          </div>
        </div>
        {titles.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <GenreFilter genres={genres} kind={kind} value={genreF} onChange={setGenreF} />
            {platformsOf(titles).length > 0 && <FilterSelect label="Plataforma" value={platform} onChange={setPlatform} options={platformsOf(titles).map((p) => ({ value: p, label: p }))} />}
            {kindFranchises.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Franquias">
                <span className="text-xs font-semibold text-muted">Franquias</span>
                {kindFranchises.map((f) => (
                  <button key={f.id} type="button" className="chip" onClick={() => go({ f: f.id })}>
                    {f.favorite ? '★ ' : ''}
                    {f.name} ›
                  </button>
                ))}
              </div>
            )}
            <FavFilter on={onlyFav} onChange={setOnlyFav} label="Só os favoritos" />
          </div>
        )}

        {!isOwn(view) ? (
          <ForeignView
            key={view}
            id={view}
            data={NO_DATES}
            today={today}
            options={views.optionsOf(view)}
            setOptions={(p) => views.setOptions(view, p)}
            items={shown.map((t) => titleItem(t, genres, kind, () => openTitle(t), () => editItem('titulo', t.id)))}
            newItem={{ title: kind === 'serie' ? 'Nova série' : 'Novo filme', withDate: false, create: (v) => insert.mutate({ kind, title: v.title, status: 'quero', genreIds: [], seasons: [], characters: [], soundtrack: [], favorites: [], position: 0 }) }}
          />
        ) : q.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : shown.length === 0 ? (
          <div className="card">
            <EmptyState title={titles.length ? 'Nada aqui com este filtro' : kind === 'serie' ? 'Nenhuma série ainda' : 'Nenhum filme ainda'}>
              <p className="m-0">
                {kind === 'serie'
                  ? 'Guarde as séries que quer ver, as que está vendo e as que já viu. Cada série tem temporadas e episódios com check, e review da série, de cada temporada e de cada episódio.'
                  : 'Guarde os filmes que quer ver e os que já viu, com pôster, gênero, onde assistir e a sua review. Filmes de uma mesma franquia ficam juntos.'}
              </p>
              <Button className="mt-3" onClick={() => setCreating(true)}>
                {kind === 'serie' ? 'Adicionar série' : 'Adicionar filme'}
              </Button>
            </EmptyState>
          </div>
        ) : view === 'seasons' ? (
          <SeasonsView titles={shown} onOpen={openTitle} />
        ) : view === 'posters' ? (
          <OwnGrid className="poster-grid" label={L.many} items={shown} name={(t) => t.title}>
            {(t) => <PosterCard t={t} genres={genres} onOpen={openTitle} />}
          </OwnGrid>
        ) : view === 'gallery' ? (
          <OwnGrid className="poster-gallery" label={`Galeria de ${L.many.toLowerCase()}`} items={shown} name={(t) => t.title}>
            {(t) => (
              <>
                <button type="button" className="poster-gallery-item" onClick={() => openTitle(t)}>
                  <Poster src={t.poster} title={t.title} className="poster-fill" />
                  <span className="text-sm font-semibold">{t.title}</span>
                  <span className="text-xs text-muted">{[t.year, statusLabel(t.status, kind)].filter(Boolean).join(' · ')}</span>
                </button>
                <PeekPencil tipo="titulo" id={t.id} title={t.title} className="pencil-over" />
                <FavStar className="fav-over" on={!!t.favorite} label={t.title} onChange={(favorite) => update.mutate({ id: t.id, patch: { favorite } })} />
              </>
            )}
          </OwnGrid>
        ) : view === 'kanban' ? (
          <ItemKanban
            label="Kanban por status"
            cols={TITLE_STATUSES.map((s) => ({ key: s, label: statusLabel(s, kind), color: STATUS_TONE[s] }))}
            onMove={(id, s) => {
              const t = shown.find((x) => x.id === id)
              if (t) setStatus(t, s)
            }}
            cards={shown.map((t) => {
              const { genre } = genrePair(genres, t.genreIds)
              return {
                id: t.id,
                status: t.status,
                title: t.title,
                color: genre?.color ?? 'var(--v-brand)',
                cover: t.poster ?? null,
                onOpen: () => openTitle(t),
                pencil: <PeekPencil tipo="titulo" id={t.id} title={t.title} />,
                chips: (
                  <>
                    <PickChip label={`Status de ${t.title}`} className="is-status" style={{ '--c': STATUS_TONE[t.status] } as React.CSSProperties} display={statusLabel(t.status, kind)} value={t.status} options={TITLE_STATUSES.map((x) => ({ value: x, label: statusLabel(x, kind), dot: STATUS_TONE[x] }))} onPick={(x) => setStatus(t, x)} />
                    {genre && <Capsule text={genre.name} fallback={genre.color} />}
                  </>
                ),
              }
            })}
          />
        ) : (
          <TitleTable rows={shown} genres={genres} kind={kind} onOpen={openTitle} onStatus={setStatus} />
        )}
      </div>
      <TitleDialog kind={kind} title={null} open={creating} onOpenChange={setCreating} onCreated={(id) => go({ t: id })} />
    </MyOrderScope>
  )
}

const STATUS_ORDER: Record<TitleStatus, number> = { assistindo: 0, quero: 1, pausado: 2, finalizado: 3, abandonado: 4 }

function Missing({ what, onBack }: { what: string; onBack: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <div className="card">
        <EmptyState title={`Este ${what} não existe mais`}>
          <p className="m-0">Ele pode ter sido excluído (fica na Lixeira por 30 dias).</p>
          <Button className="mt-3" onClick={onBack}>
            Voltar
          </Button>
        </EmptyState>
      </div>
    </div>
  )
}

function PosterCard({ t, genres, onOpen }: { t: Title; genres: Genre[]; onOpen: (t: Title) => void }) {
  const { genre, sub } = genrePair(genres, t.genreIds)
  const update = useUpdate('titles')
  return (
    <article className="poster-card has-star" aria-label={t.title}>
      <FavStar className="card-star" on={!!t.favorite} label={t.title} onChange={(favorite) => update.mutate({ id: t.id, patch: { favorite } })} />
      <button type="button" className="poster-btn" onClick={() => onOpen(t)} aria-label={`Abrir ${t.title}`}>
        <Poster src={t.poster} title={t.title} />
      </button>
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="flex min-w-0 items-start gap-1.5">
          <button type="button" className="goal-card-title" onClick={() => onOpen(t)}>
            {t.title}
          </button>
          <PeekPencil tipo="titulo" id={t.id} title={t.title} />
        </span>
        <span className="text-xs text-muted">{[t.year, [genre?.name, sub?.name].filter(Boolean).join(' › '), t.platform].filter(Boolean).join(' · ') || 'Sem ano, gênero ou plataforma ainda'}</span>
        <span className="self-start">
          <StatusTag t={t} />
        </span>
      </div>
    </article>
  )
}

function TitleTable({ rows, genres, kind, onOpen, onStatus }: { rows: Title[]; genres: Genre[]; kind: TitleKind; onOpen: (t: Title) => void; onStatus: (t: Title, s: TitleStatus) => void }) {
  const pair = (t: Title) => genrePair(genres, t.genreIds)
  const updateTitle = useUpdate('titles')
  const columns: NCol<Title>[] = [
    textCol('title', 'Título', (t) => t.title, {
      fixed: true,
      group: undefined,
      filter: undefined,
      cell: (t) => (
        <span className="flex min-w-0 items-start gap-1.5">
          <button type="button" className="pend-title text-left" onClick={() => onOpen(t)}>
            {t.title}
          </button>
          <PeekPencil tipo="titulo" id={t.id} title={t.title} />
        </span>
      ),
    }),
    textCol('year', 'Ano', (t) => t.year),
    textCol('genre', 'Gênero', (t) => pair(t).genre?.name, { chipColor: (t) => pair(t).genre?.color, pick: genrePick<Title>(genres, kind, (t, ids) => updateTitle.mutate({ id: t.id, patch: { genreIds: ids } })) }),
    textCol('sub', 'Subgênero', (t) => pair(t).sub?.name),
    textCol('platform', 'Onde', (t) => t.platform),
    textCol('status', 'Status', (t) => statusLabel(t.status, kind), {
      cell: (t) => (
        <PickChip label={`Status de ${t.title}`} className="is-status" style={{ '--c': STATUS_TONE[t.status] } as React.CSSProperties} display={statusLabel(t.status, kind)} value={t.status} options={TITLE_STATUSES.map((x) => ({ value: x, label: statusLabel(x, kind), dot: STATUS_TONE[x] }))} onPick={(x) => onStatus(t, x)} />
      ),
    }),
    ...(kind === 'serie'
      ? [
          textCol<Title>('eps', 'Episódios', (t) => episodeProgress(t.seasons).watched, {
            group: undefined,
            filter: undefined,
            cell: (t) => {
              const p = episodeProgress(t.seasons)
              return p.total ? `${p.watched}/${p.total}` : '—'
            },
          }),
        ]
      : []),
    textCol('rating', 'Nota', (t) => t.rating, { cell: (t) => (t.rating ? <Stars value={t.rating} className="stars-sm" /> : '—') }),
  ]
  return (
    <NotionTable
      props="titulo"
      label={kind === 'serie' ? 'Séries' : 'Filmes'}
      rows={rows}
      columns={columns}
      rowKey={(t) => t.id}
      searchText={(t) => [t.title, t.platform, pair(t).genre?.name, pair(t).sub?.name, t.year].filter(Boolean).join(' ')}
      countLabel={(n) => `${n} ${kind === 'serie' ? (n === 1 ? 'série' : 'séries') : n === 1 ? 'filme' : 'filmes'}`}
    />
  )
}
