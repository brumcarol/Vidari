import { useState } from 'react'
import { BookOpen, Camera, Dumbbell, Feather, Flower2, Heart, Music, Palette, Pencil, Plane, Plus, Scissors, Shirt, Sofa, Sparkles, type LucideIcon, Utensils } from 'lucide-react'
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
/** Três tons da mesma cor, para blocos vizinhos não ficarem iguais. */
const toneOf = (color: string, n: number) => (n % 3 === 1 ? `color-mix(in oklab, ${color} 45%, #4470b8)` : n % 3 === 2 ? `color-mix(in oklab, ${color} 58%, #b0456c)` : color)
/** A cor do bloco: a do pilar; a segunda e a terceira categoria da mesma cor ganham outro tom, para não ficarem iguais. */
const tileColor = (c: Inspiration, cats: Inspiration[]) => {
  return toneOf(colorOf(c), cats.filter((x) => colorOf(x) === colorOf(c)).indexOf(c))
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
          ? childrenOf(all, current.id)
          : []
  const openNew = (d: InspirationDraft) => (setEditing(null), setDraft(d))
  const edit = (i: Inspiration) => (setDraft(null), setEditing(i))
  const newCategory = () => openNew({ parentId: null, group: filter !== 'todos' && filter !== 'favoritos' ? filter : current ? groupOf(current) : 'outros' })
  const pickFilter = (f: Filter) => {
    setFilter(f)
    setSelected(null)
  }
  const showPath = (i: Inspiration) => (mode === 'busca' || mode === 'favoritos' ? pathOf(i) : null)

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
              <CategoryCover
                cat={current}
                color={tileColor(current, order.apply(visibleCats, (c) => c.id))}
                counts={countsOf(current, all)}
                onBack={() => setSelected(null)}
                onOpen={() => openItem('inspiracao', current.id)}
                onEdit={() => edit(current)}
                onNewSub={() => openNew({ parentId: current.id })}
              />
            ) : (
              <h2 className="inspo-title m-0">{mode === 'busca' ? `Busca: “${search.trim()}”` : 'Favoritos'}</h2>
            )}
            {blockList.length === 0 ? (
              <p className="m-0 text-sm text-muted">{mode === 'busca' ? 'Nada encontrado.' : mode === 'favoritos' ? 'Toque no coração de uma categoria ou subcategoria para ela aparecer aqui.' : 'Nenhuma subcategoria ainda. Use “+ Subcategoria”.'}</p>
            ) : view === 'blocks' ? (
              <div className="im">
                {blockList.map((i, n) => (
                  <InspoBlock key={i.id} item={i} color={toneOf(colorOf(i.pillar || !current ? i : current), mode === 'categoria' ? n + 1 : 0)} path={showPath(i)} onEdit={() => edit(i)} onOpen={() => openItem('inspiracao', i.id)} />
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
  const max = 4
  const shown = subs.length > max ? subs.slice(0, max - 1) : subs
  return (
    <div role="listitem" data-reorder-id={drag?.row['data-reorder-id']} className={cn('im-tile is-mosaic', drag?.row.className)} style={{ '--p': color } as React.CSSProperties}>
      <span className="im-mos" aria-hidden>
        <i>
          <Art />
        </i>
        <i />
        <i />
        <i />
      </span>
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
      <Heart className="h-4 w-4" fill={item.favorite ? 'currentColor' : 'none'} />
    </button>
  )
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** O topo de dentro de uma categoria: o bloco dela, grande, com voltar, estrela, lápis e “+ Subcategoria”. */
function CategoryCover({ cat, color, counts, onBack, onOpen, onEdit, onNewSub }: { cat: Inspiration; color: string; counts: string; onBack: () => void; onOpen: () => void; onEdit: () => void; onNewSub: () => void }) {
  const Art = artOf(cat.name)
  return (
    <div className="im-cover" style={{ '--p': color } as React.CSSProperties}>
      <Art className="im-art" aria-hidden />
      <button type="button" className="im-back" onClick={onBack}>
        ‹ Todas as categorias
      </button>
      <small>{groupLabel(groupOf(cat))}</small>
      <h2>
        <button type="button" onClick={onOpen}>
          {cat.name}
        </button>
      </h2>
      {cat.description && <p>{cat.description}</p>}
      <small>{counts}</small>
      {linkCount(cat.links) > 0 && <SmallBubbles item={cat} />}
      <div className="im-cover-acts">
        <button type="button" className="im-sub-new" onClick={onNewSub}>
          <Plus className="h-4 w-4" /> Subcategoria
        </button>
        <FavButton item={cat} />
        <button type="button" className="icon-btn pencil-btn" aria-label={`Editar ${cat.name}`} onClick={onEdit}>
          <Pencil />
        </button>
      </div>
    </div>
  )
}

/** Uma subcategoria (ou o achado da busca e dos favoritos) no desenho do mural: cada link numa linha que abre direto. */
function InspoBlock({ item, color, path, onEdit, onOpen }: { item: Inspiration; color: string; path: string | null; onEdit: () => void; onOpen: () => void }) {
  const missing = INSPIRATION_NETWORKS.filter((k) => !safeUrl(item.links[k]?.url))
  const named = linksOf(item)
  const Art = artOf(item.name)
  return (
    <section className={cn('im-tile', item.favorite && 'is-big')} style={{ '--p': color } as React.CSSProperties} aria-label={item.name}>
      <Art className="im-art" aria-hidden />
      <div className="im-top">
        <h3 className="m-0 min-w-0 flex-1">
          {path && <small className="im-path">{path}</small>}
          <button type="button" className="im-open" onClick={onOpen}>
            <span className="im-name">{item.name}</span>
          </button>
        </h3>
        <span className="im-acts">
          <EditPencil title={item.name} onClick={onEdit} />
          <FavButton item={item} />
        </span>
      </div>
      {item.description && <p className="im-desc">{item.description}</p>}
      {named.length > 0 && (
        <ul className="im-subs im-links">
          {named.map((n) => (
            <li key={n.key}>
              <a href={n.url} target="_blank" rel="noopener noreferrer" aria-label={['Abrir', n.name, n.label].filter(Boolean).join(' ')}>
                <i aria-hidden>
                  <NetIcon kind={n.icon} />
                </i>
                <span>
                  <b>{n.name}</b>
                  {n.label && <small>{n.label}</small>}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {item.parentId && (
        <div className="im-add">
          {missing.map((k) => (
            <button key={k} type="button" aria-label={`Pôr link do ${INSPIRATION_NETWORK_LABELS[k]}`} title={`Pôr link do ${INSPIRATION_NETWORK_LABELS[k]}`} onClick={onEdit}>
              <NetIcon kind={k} />
            </button>
          ))}
          <button type="button" aria-label="Pôr outro link" title="Pôr outro link" onClick={onEdit}>
            <NetIcon kind="mais" />
          </button>
        </div>
      )}
    </section>
  )
}
