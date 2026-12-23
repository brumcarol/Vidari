import { useState } from 'react'
import { BookOpen, Camera, Dumbbell, Feather, Flower2, Music, Palette, Pencil, Plane, Plus, Scissors, Shirt, Sofa, Sparkles, Star, Utensils, type LucideIcon } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useUpdate } from '@/data/hooks'
import { Button, EmptyState, PillGroup } from '@/design-system/components'
import { INSPIRATION_NETWORK_LABELS, INSPIRATION_NETWORKS, type Inspiration } from '@/domain/entities'
import { categoriesOf, childrenOf, groupLabel, groupOf, INSPIRATION_GROUPS, linkCount, matches, safeUrl, type InspirationGroup } from '@/domain/inspirations'
import { pillarVar } from '@/domain/pillars'
import { cn } from '@/lib/cn'
import { fold } from '@/lib/search'
import { todayISO } from '@/lib/format'
import type { CalendarData } from '@/domain/calendar'
import { PageHeader } from '../common/PageHeader'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { InspirationDialog, type InspirationDraft } from './InspirationDialog'
import { NetIcon } from './NetIcon'
import { useOpenItem } from '../item/useOpenItem'
import { EditPencil } from '../common/EditPencil'
import { NotionTable, textCol, type NCol, type NotionSettings } from '../common/NotionTable'
import { FavFilter } from '../common/FavFilter'
import { SearchBox } from '../common/SearchBox'
import { StyledList } from '../common/ListStyle'
import { ColorList, ColorRow } from '../common/ColorRow'
import { MyOrderScope, useMyOrder, useOrderDrag } from '../common/MyOrder'
import { DragHandle } from '../common/Reorder'

type Filter = 'todos' | 'favoritos' | InspirationGroup
const EMPTY: never[] = []
/** Cores das cápsulas das subcategorias (as que não têm pilar). */
const CAPSULE_COLORS = ['#c2577f', '#8b6bb8', '#4f6fb0', '#4e8a6a', '#b0703a', '#8a3550', '#3f8f8f', '#8a6248']
const colorOf = (i: Inspiration) => (i.pillar ? pillarVar(i.pillar) : 'var(--v-brand)')
/** O desenho grande no canto do bloco, pelo nome da categoria. */
const ARTS: [RegExp, LucideIcon][] = [
  [/cabelo|penteado|corte/, Scissors],
  [/decora|casa|sala|quarto|movel/, Sofa],
  [/arte|desenho|pintura|aquarela|cor/, Palette],
  [/foto|camera|ensaio/, Camera],
  [/roupa|look|moda|estilo|vestid/, Shirt],
  [/receita|comida|bolo|cozinha|doce/, Utensils],
  [/viage|viaj|destino|lugar/, Plane],
  [/treino|exercicio|yoga|danca/, Dumbbell],
  [/livro|leitura|estudo|frase|escrita/, BookOpen],
  [/musica|playlist|som/, Music],
  [/planta|flor|jardim/, Flower2],
  [/pele|unha|make|maquia|skin|beleza/, Sparkles],
]
const artOf = (name: string) => ARTS.find(([re]) => re.test(fold(name)))?.[1] ?? Feather
/** A cor do bloco: a do pilar; a segunda e a terceira categoria da mesma cor ganham outro tom, para não ficarem iguais. */
const tileColor = (c: Inspiration, cats: Inspiration[]) => {
  const n = cats.filter((x) => colorOf(x) === colorOf(c)).indexOf(c)
  return n % 3 === 1 ? `color-mix(in oklab, ${colorOf(c)} 45%, #4470b8)` : n % 3 === 2 ? `color-mix(in oklab, ${colorOf(c)} 58%, #b0456c)` : colorOf(c)
}
const IDS = ['blocks', 'list', 'table'] as const
type IView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { blocks: 'mural na cor de cada categoria', list: 'compacta, com as bolinhas' }, {}, { things: true })
const isOwn = (v: IView) => (IDS as readonly string[]).includes(v)
const DEFAULTS: IView[] = ['blocks', 'list', 'table']
const NO_DATES: CalendarData = { events: EMPTY, eventLogs: EMPTY, tasks: EMPTY, taskLogs: EMPTY, routine: EMPTY, routineLogs: EMPTY, habits: EMPTY, habitLogs: EMPTY }

/**
 * Inspirações: pilar (ou Casa/Outros) › categoria › subcategoria; cada bloco junta os links das playlists e pastas.
 * A página abre com as categorias em cartões; tocar entra nela e "‹ Todas as categorias" volta.
 */
export function InspirationsPage() {
  const order = useMyOrder('inspiracoes')
  const page = pageByKey('inspiracoes')!
  const today = todayISO()
  const q = useCollection('inspirations')
  const all = q.data ?? EMPTY
  const [filter, setFilter] = useState<Filter>('todos')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [editing, setEditing] = useState<Inspiration | null>(null)
  const [draft, setDraft] = useState<InspirationDraft | null>(null)
  const openItem = useOpenItem()
  const views = usePageViews('inspiracoes', 'inspirations', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<IView | null>(null)
  const view: IView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'blocks')

  const cats = categoriesOf(all)
  const groupsUsed = INSPIRATION_GROUPS.filter((g) => cats.some((c) => groupOf(c) === g))
  const visibleCats = cats.filter((c) => (filter === 'todos' || filter === 'favoritos' ? true : groupOf(c) === filter))
  const current = cats.find((c) => c.id === selected) ?? null
  const searching = search.trim().length > 0
  const pathOf = (i: Inspiration) => {
    const parent = i.parentId ? all.find((c) => c.id === i.parentId) : null
    return parent ? `${groupLabel(groupOf(parent))} › ${parent.name}` : groupLabel(groupOf(i))
  }
  const alive = (i: Inspiration) => !i.parentId || cats.some((c) => c.id === i.parentId)
  // o que aparece: uma busca, os favoritos, os blocos de uma categoria ou (null) os cartões das categorias
  const mode: 'busca' | 'favoritos' | 'categoria' | 'inicio' = searching ? 'busca' : filter === 'favoritos' ? 'favoritos' : current ? 'categoria' : 'inicio'
  const blockList: Inspiration[] =
    mode === 'busca'
      ? all.filter((i) => alive(i) && matches(i, search))
      : mode === 'favoritos'
        ? all.filter((i) => alive(i) && i.favorite)
        : current
          ? [...(linkCount(current.links) || current.description ? [current] : []), ...childrenOf(all, current.id)]
          : []
  const openNew = (d: InspirationDraft) => (setEditing(null), setDraft(d))
  const edit = (i: Inspiration) => (setDraft(null), setEditing(i))
  const newCategory = () => openNew({ parentId: null, group: filter !== 'todos' && filter !== 'favoritos' ? filter : current ? groupOf(current) : 'outros' })
  const pickFilter = (f: Filter) => {
    setFilter(f)
    setSelected(null)
  }
  const showPath = (i: Inspiration) => (mode === 'busca' || mode === 'favoritos' || i.id === current?.id ? pathOf(i) : null)

  return (
    <MyOrderScope order={order}>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <ViewTabs label="Visualização das inspirações" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel="Inspirações" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <Button size="sm" onClick={newCategory}>
              <Plus /> Categoria
            </Button>
          </div>
        </div>
        <div className="filter-bar">
          <PillGroup active={filter} className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar">
            <button type="button" className="chip" aria-pressed={filter === 'todos'} onClick={() => pickFilter('todos')}>
              Todos
            </button>
            {groupsUsed.map((g) => (
              <button key={g} type="button" className="chip" aria-pressed={filter === g} onClick={() => pickFilter(g)}>
                {groupLabel(g)}
              </button>
            ))}
          </PillGroup>
          <FavFilter on={filter === 'favoritos'} onChange={(v) => pickFilter(v ? 'favoritos' : 'todos')} />
          <SearchBox label="Buscar inspirações" value={search} onChange={setSearch} />
        </div>

        {!isOwn(view) ? (
          <MyOrderScope order={order}>
          <ForeignView key={view} id={view} data={NO_DATES} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)}
            items={order.apply(current || searching || filter === 'favoritos' ? blockList : visibleCats, (i) => i.id).map((i) => ({
              key: i.id, props: { scope: 'inspiracao', id: i.id },
              title: i.name,
              color: colorOf(i),
              pillar: i.pillar ?? null,
              facts: [{ label: 'Links', value: String(linkCount(i.links)) }, ...(i.parentId ? [] : [{ label: 'Subcategorias', value: String(childrenOf(all, i.id).length) }])],
              note: i.description ?? null,
              onOpen: () => (i.parentId ? openItem('inspiracao', i.id) : setSelected(i.id)),
              onEdit: () => edit(i),
            }))} />
          </MyOrderScope>
        ) : q.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : cats.length === 0 ? (
          <div className="card">
            <EmptyState title="Nenhuma categoria ainda">
              <p className="m-0">Crie uma categoria (ex.: Cabelo, no pilar Beleza) e, dentro dela, subcategorias (ex.: Penteados, Cortes). Cada subcategoria guarda os links das suas pastas e playlists do Instagram, TikTok, Pinterest, YouTube e outros.</p>
              <Button className="mt-3" onClick={() => openNew({ parentId: null, group: 'beleza' })}>
                Criar categoria
              </Button>
            </EmptyState>
          </div>
        ) : mode === 'inicio' ? (
          view === 'blocks' ? (
            <MyOrderScope order={order}>
              <CategoryGrid cats={order.apply(visibleCats, (c) => c.id)} all={all} onEnter={(c) => setSelected(c.id)} onEdit={edit} onOpen={(i) => openItem('inspiracao', i.id)} onNew={newCategory} />
            </MyOrderScope>
          ) : view === 'list' ? (
            <StyledList
              options={views.optionsOf('list')}
              setOptions={(o) => views.setOptions('list', o)}
              colored={<InspoList items={order.apply(visibleCats, (c) => c.id)} all={all} pathOf={pathOf} onName={(c) => setSelected(c.id)} onEdit={edit} enter />}
              notion={(stored, onStore) => <InspoTable layout="list" stored={stored} onStore={onStore} items={order.apply(visibleCats, (c) => c.id)} all={all} pathOf={pathOf} onName={(c) => setSelected(c.id)} onEdit={edit} enter />}
            />
          ) : (
            <InspoTable items={order.apply(visibleCats, (c) => c.id)} all={all} pathOf={pathOf} onName={(c) => setSelected(c.id)} onEdit={edit} enter />
          )
        ) : (
          <div className="flex min-w-0 flex-col gap-3">
            {mode === 'categoria' && current ? (
              <div className="flex flex-col" style={{ '--p': colorOf(current) } as React.CSSProperties}>
                <button type="button" className="inspo-crumb" onClick={() => setSelected(null)}>
                  ‹ Todas as categorias
                </button>
                <span className="inspo-eyebrow">
                  <i aria-hidden /> {groupLabel(groupOf(current))}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="inspo-title m-0">{current.name}</h2>
                  <FavButton item={current} />
                  <button type="button" className="icon-btn pencil-btn" aria-label={`Editar ${current.name}`} onClick={() => edit(current)}>
                    <Pencil className="h-4 w-4" />
                  </button>
                  <Button size="sm" variant="secondary" className="ml-auto" onClick={() => openNew({ parentId: current.id })}>
                    <Plus /> Subcategoria
                  </Button>
                </div>
                <p className="m-0 mt-1 text-xs text-muted">{countsOf(current, all)}</p>
                {current.description && <p className="m-0 mt-2 max-w-[65ch] text-sm">{current.description}</p>}
                {childrenOf(all, current.id).length > 0 && (
                  <div className="inspo-capsules mt-2" role="group" aria-label={`Subcategorias de ${current.name}`}>
                    {childrenOf(all, current.id).map((sub, i) => (
                      <button key={sub.id} type="button" className="inspo-capsule" style={{ '--cc': sub.pillar ? pillarVar(sub.pillar) : CAPSULE_COLORS[i % CAPSULE_COLORS.length] } as React.CSSProperties} onClick={() => openItem('inspiracao', sub.id)}>
                        {sub.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <h2 className="inspo-title m-0">{mode === 'busca' ? `Busca: “${search.trim()}”` : 'Favoritos'}</h2>
            )}
            {blockList.length === 0 ? (
              <p className="m-0 text-sm text-muted">{mode === 'busca' ? 'Nada encontrado.' : mode === 'favoritos' ? 'Toque na estrela de uma categoria ou subcategoria para ela aparecer aqui.' : 'Nenhuma subcategoria ainda. Use “+ Subcategoria”.'}</p>
            ) : view === 'blocks' ? (
              <div className="inspo-grid">
                {blockList.map((i) => (
                  <InspoBlock key={i.id} item={i} path={showPath(i)} onEdit={() => edit(i)} onOpen={() => openItem('inspiracao', i.id)} />
                ))}
              </div>
            ) : view === 'list' ? (
              <StyledList
                options={views.optionsOf('list')}
                setOptions={(o) => views.setOptions('list', o)}
                colored={<InspoList items={blockList} all={all} pathOf={showPath} onName={(i) => openItem('inspiracao', i.id)} onEdit={edit} />}
                notion={(stored, onStore) => <InspoTable layout="list" stored={stored} onStore={onStore} items={blockList} all={all} pathOf={pathOf} onName={(i) => openItem('inspiracao', i.id)} onEdit={edit} />}
              />
            ) : (
              <InspoTable items={blockList} all={all} pathOf={pathOf} onName={(i) => openItem('inspiracao', i.id)} onEdit={edit} />
            )}
          </div>
        )}
      </div>
      <InspirationDialog
        item={editing}
        draft={draft}
        categories={cats}
        onCreated={(id, isCategory) => {
          // categoria nova: entra nela para já pôr as subcategorias
          if (isCategory) {
            setSearch('')
            if (filter === 'favoritos') setFilter('todos')
            setSelected(id)
          }
        }}
        onOpenChange={(o) => {
          if (!o) {
            setEditing(null)
            setDraft(null)
          }
        }}
      />
    </MyOrderScope>
  )
}

const countsOf = (c: Inspiration, all: Inspiration[]) => {
  const subs = childrenOf(all, c.id)
  return `${plural(subs.length, 'subcategoria', 'subcategorias')} · ${plural([c, ...subs].reduce((n, i) => n + linkCount(i.links), 0), 'link', 'links')}`
}

/** As categorias num mural (23/12, opção A), com o ⋮⋮ da “Minha ordem” e o “+ Categoria” no fim. As favoritas ficam maiores. */
function CategoryGrid({ cats, all, onEnter, onEdit, onOpen, onNew }: { cats: Inspiration[]; all: Inspiration[]; onEnter: (c: Inspiration) => void; onEdit: (c: Inspiration) => void; onOpen: (i: Inspiration) => void; onNew: () => void }) {
  const d = useOrderDrag(cats.map((c) => c.id))
  return (
    <div className="im" role="list" aria-label="Categorias" {...(d ? d.gridProps : {})}>
      {cats.map((c) => (
        <CategoryTile key={c.id} cat={c} color={tileColor(c, cats)} subs={childrenOf(all, c.id)} onEnter={() => onEnter(c)} onEdit={() => onEdit(c)} onOpen={onOpen} drag={d ? { row: d.rowProps(c.id), handle: <DragHandle {...d.handleProps(c.id, c.name)} className="im-grip" /> } : undefined} />
      ))}
      <div role="listitem" className="im-new">
        <button type="button" className="inspo-cat-add" onClick={onNew}>
          <Plus className="h-4 w-4" /> Categoria
        </button>
      </div>
    </div>
  )
}

function CategoryTile({ cat, color, subs, onEnter, onEdit, onOpen, drag }: { cat: Inspiration; color: string; subs: Inspiration[]; onEnter: () => void; onEdit: () => void; onOpen: (i: Inspiration) => void; drag?: { row: { 'data-reorder-id'?: string; className?: string }; handle: React.ReactNode } }) {
  const links = [cat, ...subs].reduce((n, i) => n + linkCount(i.links), 0)
  const Art = artOf(cat.name)
  const max = cat.favorite ? 8 : 4
  const shown = subs.length > max ? subs.slice(0, max - 1) : subs
  return (
    <div role="listitem" data-reorder-id={drag?.row['data-reorder-id']} className={cn('im-tile', cat.favorite && 'is-big', drag?.row.className)} style={{ '--p': color } as React.CSSProperties}>
      <Art className="im-art" aria-hidden />
      <div className="im-top">
        <button type="button" className="im-open" onClick={onEnter} aria-label={`Abrir ${cat.name}`}>
          <small>{groupLabel(groupOf(cat))}</small>
          <span className="im-name">{cat.name}</span>
        </button>
        <span className="im-acts">
          {drag?.handle}
          <EditPencil title={cat.name} onClick={onEdit} />
          <FavButton item={cat} />
        </span>
      </div>
      {cat.description && <p className="im-desc">{cat.description}</p>}
      {linkCount(cat.links) > 0 && <SmallBubbles item={cat} />}
      <small className="im-count">
        {plural(subs.length, 'subcategoria', 'subcategorias')} · {plural(links, 'link', 'links')}
      </small>
      {subs.length > 0 && (
        <ul className="im-subs">
          {shown.map((x) => (
            <li key={x.id}>
              <button type="button" onClick={() => onOpen(x)}>
                {x.name}
              </button>
              {linkCount(x.links) > 0 && <SmallBubbles item={x} />}
            </li>
          ))}
          {shown.length < subs.length && (
            <li>
              <button type="button" onClick={onEnter}>
                Ver mais {subs.length - shown.length}
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}

export function linksOf(item: Inspiration) {
  const filled = INSPIRATION_NETWORKS.filter((k) => safeUrl(item.links[k]?.url))
  const others = (item.links.outros ?? []).filter((o) => safeUrl(o.url))
  return [...filled.map((k) => ({ key: k, icon: k, name: INSPIRATION_NETWORK_LABELS[k], label: item.links[k]?.label, url: safeUrl(item.links[k]?.url)! })), ...others.map((o) => ({ key: o.id, icon: 'outro' as const, name: 'Outro', label: o.label || new URL(o.url).hostname, url: safeUrl(o.url)! }))]
}

function SmallBubbles({ item }: { item: Inspiration }) {
  const named = linksOf(item)
  if (!named.length) return <span className="text-xs text-muted">sem links</span>
  return (
    <span className="inspo-bubbles inspo-bubbles-sm">
      {named.map((n) => (
        <a key={n.key} className={`inspo-bubble inspo-${n.icon}`} href={n.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${n.name}${n.label ? ` · ${n.label}` : ''}`} title={n.label ? `${n.name} · ${n.label}` : n.name}>
          <NetIcon kind={n.icon} />
        </a>
      ))}
    </span>
  )
}

/** Lista compacta: uma linha por item, com as bolinhas dos links. */
function InspoList({ items, all, pathOf, onName, onEdit, enter }: { items: Inspiration[]; all: Inspiration[]; pathOf: (i: Inspiration) => string | null; onName: (i: Inspiration) => void; onEdit: (i: Inspiration) => void; enter?: boolean }) {
  return (
    <ColorList label="Lista de inspirações">
      {items.map((i) => (
        <ColorRow
          key={i.id}
          color={colorOf(i)}
          title={i.name}
          onOpen={() => onName(i)}
          chips={[groupLabel(groupOf(i)), enter ? countsOf(i, all) : pathOf(i)]}
          extra={
            <>
              {!enter && <SmallBubbles item={i} />}
              <FavButton item={i} />
            </>
          }
          onEdit={() => onEdit(i)}
        />
      ))}
    </ColorList>
  )
}

function InspoTable({ items, all, pathOf, onName, onEdit, enter, layout, stored, onStore }: { items: Inspiration[]; all: Inspiration[]; pathOf: (i: Inspiration) => string | null; onName: (i: Inspiration) => void; onEdit: (i: Inspiration) => void; enter?: boolean; layout?: 'table' | 'list'; stored?: NotionSettings; onStore?: (s: NotionSettings) => void }) {
  const columns: NCol<Inspiration>[] = [
    textCol('name', 'Nome', (i) => i.name, {
      fixed: true,
      group: undefined,
      filter: undefined,
      cell: (i) => (
        <span className="flex items-center gap-1.5">
          <button type="button" className="pend-title text-left" onClick={() => onName(i)}>
            {i.name}
          </button>
          <EditPencil title={i.name} onClick={() => onEdit(i)} />
        </span>
      ),
    }),
    textCol('path', 'Onde', (i) => pathOf(i), { cell: (i) => <span className="whitespace-nowrap">{pathOf(i)}</span> }),
    enter ? { key: 'subs', label: 'Subcategorias', cell: (i) => countsOf(i, all) } : { key: 'links', label: 'Links', cell: (i) => <SmallBubbles item={i} /> },
    textCol('fav', 'Favorito', (i) => (i.favorite ? 'Favorito' : 'Não favorito'), { cell: (i) => <FavButton item={i} /> }),
  ]
  return (
    <NotionTable
      props="inspiracao"
      label={layout === 'list' ? 'Lista Notion de inspirações' : 'Tabela de inspirações'}
      layout={layout}
      stored={stored}
      onStore={onStore}
      rows={items}
      columns={columns}
      rowKey={(i) => i.id}
      rowStyle={(i) => ({ '--p': colorOf(i) }) as React.CSSProperties}
      searchText={(i) => `${i.name} ${pathOf(i) ?? ''}`}
      countLabel={(n) => (n === 1 ? '1 inspiração' : `${n} inspirações`)}
    />
  )
}

function FavButton({ item }: { item: Inspiration }) {
  const update = useUpdate('inspirations')
  return (
    <button type="button" className={cn('inspo-star', item.favorite && 'is-on')} aria-pressed={item.favorite} aria-label={item.favorite ? `Tirar ${item.name} dos favoritos` : `Favoritar ${item.name}`} onClick={() => update.mutate({ id: item.id, patch: { favorite: !item.favorite } })}>
      <Star className="h-4 w-4" fill={item.favorite ? 'currentColor' : 'none'} />
    </button>
  )
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function InspoBlock({ item, path, onEdit, onOpen }: { item: Inspiration; path: string | null; onEdit: () => void; onOpen: () => void }) {
  const missing = INSPIRATION_NETWORKS.filter((k) => !safeUrl(item.links[k]?.url))
  const named = linksOf(item)
  return (
    <section className="card inspo-block" style={{ '--p': colorOf(item) } as React.CSSProperties} aria-label={item.name}>
      <div className="inspo-cover">
        <h3 className="m-0 min-w-0">
          <button type="button" className="inspo-cover-title" onClick={onOpen}>
            {item.name}
          </button>
        </h3>
        <EditPencil title={item.name} onClick={onEdit} />
        <FavButton item={item} />
      </div>
      <div className="inspo-body">
        {path && <span className="text-xs font-semibold text-muted">{path}</span>}
        {item.description && <p className="m-0 text-sm text-muted">{item.description}</p>}
        <div className="inspo-bubbles">
          {named.map((n) => (
            <a key={n.key} className={`inspo-bubble inspo-${n.icon}`} href={n.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${n.name}`} title={n.label ? `${n.name} · ${n.label}` : n.name}>
              <NetIcon kind={n.icon} />
            </a>
          ))}
          {item.parentId && missing.map((k) => (
            <button key={k} type="button" className="inspo-bubble is-off" aria-label={`Pôr link do ${INSPIRATION_NETWORK_LABELS[k]}`} title={`Pôr link do ${INSPIRATION_NETWORK_LABELS[k]}`} onClick={onEdit}>
              <NetIcon kind={k} />
            </button>
          ))}
          {item.parentId && (
            <button type="button" className="inspo-bubble is-off" aria-label="Pôr outro link" title="Pôr outro link" onClick={onEdit}>
              <NetIcon kind="mais" />
            </button>
          )}
        </div>
        {named.length > 0 && (
          <ul className="inspo-names m-0 list-none p-0">
            {named.map((n) => (
              <li key={n.key}>
                <a href={n.url} target="_blank" rel="noopener noreferrer">
                  <b>{n.name}</b>
                  {n.label && <span> {n.label}</span>}
                  <span aria-hidden> ↗</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
