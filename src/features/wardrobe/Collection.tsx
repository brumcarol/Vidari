import { GroupList } from '../catalog/GroupList'
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { ChevronDown, Layers, LayoutGrid, Plus, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@/design-system/components'
import type { WardrobeItem, WardrobeOptionKind } from '@/domain/entities'
import { fold, itemText, itemTitle, optName, SORT_LABELS, SORTS, sortItems, type Sort } from '@/domain/wardrobe'
import { dateShort } from '@/lib/format'
import { cn } from '@/lib/cn'
import { CountChips, PillSelect, ToolbarTop, useOwnViews } from '../common/Toolbar'
import { ViewTabs } from '../common/PageViews'
import { catalogOptions } from '../catalog/options'
import { SearchBox } from '../common/SearchBox'
import { FavStar } from '../common/FavStar'
import { Empty, ItemCard, ItemPhoto, KIND_ONE } from './parts'
import { useWardrobeActions, useWardrobeNav, type Wardrobe } from './useWardrobe'
import { useWardrobeUI } from './ui'
import { FavFilter } from '../common/FavFilter'

/** Os filtros de opção (campo da peça → tipo de opção). */
const FILTERS: { kind: WardrobeOptionKind; field: keyof WardrobeItem; label: string }[] = [
  { kind: 'estado', field: 'status', label: 'Estado' },
  { kind: 'cor', field: 'colors', label: 'Cor' },
  { kind: 'estampa', field: 'patterns', label: 'Estampa' },
  { kind: 'estilo', field: 'styles', label: 'Estilo' },
  { kind: 'ocasiao', field: 'occasions', label: 'Ocasião' },
  { kind: 'estacao', field: 'seasons', label: 'Estação' },
  { kind: 'clima', field: 'climates', label: 'Clima' },
  { kind: 'material', field: 'materials', label: 'Material' },
  { kind: 'local', field: 'location', label: 'Local' },
  { kind: 'etiqueta', field: 'tags', label: 'Etiqueta' },
]
const has = (it: WardrobeItem, field: keyof WardrobeItem, key: string) => {
  const v = it[field]
  return Array.isArray(v) ? (v as string[]).includes(key) : v === key
}

const VIEWS = ['gallery', 'cards', 'list'] as const
const VIEW_OPTIONS = catalogOptions(VIEWS, {}, { gallery: 'Cabideiros', cards: 'Cartões' })

type Special = 'todas' | 'favoritas' | 'completar' | 'nunca' | 'sem-foto'
const SPECIAL: { value: Special; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'completar', label: 'Para completar a ficha' },
  { value: 'nunca', label: 'Nunca usadas' },
  { value: 'sem-foto', label: 'Sem foto' },
]

/** Meu acervo: catálogo por foto com busca em tudo, filtros combinados, ordem e grade ou lista. */
export function CollectionPart({ w, racks }: { w: Wardrobe; racks: boolean }) {
  const nav = useWardrobeNav()
  const ui = useWardrobeUI()
  const act = useWardrobeActions()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('todas')
  const [f, setF] = useState<Partial<Record<WardrobeOptionKind, string>>>({})
  const [special, setSpecial] = useState<Special>('todas')
  const [sort, setSort] = useState<Sort>('recentes')
  const views = useOwnViews('guarda-roupa', 'Armário', VIEWS, { labels: { gallery: 'Cabideiros', cards: 'Cartões' } })
  const [direct, setDirect] = useState(!racks)
  const view = direct ? 'cards' : views.view
  const alive = useMemo(() => w.items.filter((i) => !i.archived), [w.items])
  const texts = useMemo(() => new Map(alive.map((i) => [i.id, itemText(i, w.o)])), [alive, w.o])
  const base = useMemo(() => {
    const needle = fold(q.trim())
    return alive.filter((it) => {
      if (needle && !needle.split(/\s+/).every((t) => texts.get(it.id)!.includes(t))) return false
      for (const x of FILTERS) {
        const k = f[x.kind]
        if (!k) continue
        // o local escolhido vale para os sublocais dele também
        if (x.kind === 'local') {
          const loc = it.location ? w.o.byKey.get(`local:${it.location}`) : null
          if (it.location !== k && loc?.parent !== k) return false
        } else if (!has(it, x.field, k)) return false
      }
      if (special === 'favoritas' && !it.favorite) return false
      if (special === 'completar' && !it.incomplete) return false
      if (special === 'nunca' && (w.usage.get(it.id)?.count ?? 0) > 0) return false
      if (special === 'sem-foto' && it.photos.length) return false
      return true
    })
  }, [alive, q, f, special, texts, w.o, w.usage])
  const cats = w.o.categoria.filter((c) => !c.parent)
  const shown = useMemo(() => sortItems(cat === 'todas' ? base : base.filter((i) => i.category === cat), sort, w.usage, w.o), [base, cat, sort, w.usage, w.o])
  const attrFilters = FILTERS.filter((x) => w.o[x.kind].length)
  const nAttr = attrFilters.filter((x) => f[x.kind]).length
  const [moreOpen, setMoreOpen] = useState(false)
  const active = Object.values(f).filter(Boolean).length + (special !== 'todas' ? 1 : 0) + (q ? 1 : 0)

  const grouped = (render: (l: typeof shown) => ReactNode) => (
    <GroupList id="guarda-roupa" items={shown} name={(it) => itemTitle(it, w.o)} rowKey={(it) => it.id} count={['peça', 'peças']} facts={[{ label: 'Categoria', of: (it) => optName(w.o, 'categoria', it.category) }, { label: 'Cor', of: (it) => (it.colors[0] ? optName(w.o, 'cor', it.colors[0]) : null) }, { label: 'Marca', of: (it) => it.brand }, { label: 'Estado', of: (it) => (it.status ? optName(w.o, 'estado', it.status) : null) }, { label: 'Usos', of: (it) => w.usage.get(it.id)?.count ?? 0 }]}>
      {render}
    </GroupList>
  )
  return (
    <div className="gr-collection">
      <ToolbarTop
        tabs={<ViewTabs label="Jeito de ver" options={VIEW_OPTIONS as never} enabled={views.enabled} value={view} onChange={(v) => (setDirect(false), views.setView(v))} />}
      >
        <SearchBox value={q} onChange={(x) => (setQ(x), x && view === 'gallery' && views.setView('cards'))} label="Buscar no acervo" className="tb-search" />
        {views.menu}
        <Button size="sm" variant="secondary" onClick={() => ui.openBatch()}>
          <Layers aria-hidden /> Em lote
        </Button>
        <Button size="sm" variant="secondary" onClick={() => nav.go('looks')}>
          <LayoutGrid aria-hidden /> Montar look
        </Button>
        <Button size="sm" aria-label="Cadastrar peça" onClick={() => ui.openAdd('rapido')}>
          <Plus aria-hidden /> Peça
        </Button>
      </ToolbarTop>
      <div className="page-toolbar gr-row2">
        <CountChips
          label="Categorias"
          value={cat}
          onChange={(v) => { const c = v === cat ? 'todas' : v; return (setCat(c), c !== 'todas' && view === 'gallery' && views.setView('cards')) }}
          className="chip-scroll"
          options={[...cats.map((c) => ({ value: c.key, label: c.name, n: base.filter((i) => i.category === c.key).length, color: c.color })).filter((c) => c.n > 0 || c.value === cat)]}
        />
      </div>
      <div className="gr-filters" role="group" aria-label="Filtros">
        <FavFilter on={special === 'favoritas'} onChange={(on) => setSpecial(on ? 'favoritas' : 'todas')} />
        <PillSelect label="Mostrar" value={special === 'favoritas' ? 'todas' : special} onChange={setSpecial} options={SPECIAL} neutral="todas" />
        {attrFilters.length > 0 && (
          <button type="button" className={cn('filter-pill gr-more', nAttr > 0 && 'is-on')} aria-expanded={moreOpen} onClick={() => setMoreOpen((o) => !o)}>
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden /> Filtros{nAttr > 0 ? ` · ${nAttr}` : ''}
            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', moreOpen && 'rotate-180')} aria-hidden />
          </button>
        )}
        <PillSelect label="Ordem" value={sort} onChange={setSort} options={SORTS.map((s) => ({ value: s, label: SORT_LABELS[s] }))} />
        {!moreOpen &&
          attrFilters
            .filter((x) => f[x.kind])
            .map((x) => (
              <button key={x.kind} type="button" className="chip gr-on-filter" aria-label={`Tirar o filtro ${x.label}`} onClick={() => setF({ ...f, [x.kind]: undefined })}>
                {x.label}: {w.o.byKey.get(`${x.kind}:${f[x.kind]}`)?.name ?? f[x.kind]} <X className="h-3 w-3" aria-hidden />
              </button>
            ))}
        {active > 0 && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setQ('')
              setF({})
              setSpecial('todas')
              setCat('todas')
            }}
          >
            Limpar filtros
          </Button>
        )}
      </div>
      {moreOpen && (
        <div className="gr-filter-panel" role="group" aria-label="Mais filtros">
          {attrFilters.map((x) => (
            <PillSelect
              key={x.kind}
              label={x.label}
              value={f[x.kind] ?? ''}
              neutral=""
              onChange={(v) => setF({ ...f, [x.kind]: v || undefined })}
              options={[{ value: '', label: 'Todos' }, ...w.o[x.kind].map((o) => ({ value: o.key, label: o.parent && x.kind === 'local' ? `↳ ${o.name}` : o.name }))]}
            />
          ))}
        </div>
      )}

      {alive.length === 0 ? (
        <Empty action={<Button onClick={() => ui.openAdd('rapido')}>Cadastrar a primeira peça</Button>}>Seu acervo ainda está vazio. Tire uma foto da peça (ou escolha da galeria) e diga a categoria: o resto é opcional.</Empty>
      ) : shown.length === 0 ? (
        <Empty>Nenhuma peça com esses filtros.</Empty>
      ) : view === 'gallery' ? (
        <ul className="gr-racks" aria-label="Armário">
          {[...cats.map((c) => ({ key: c.key, name: c.name, items: shown.filter((i) => i.category === c.key) })), { key: '', name: 'Sem categoria', items: shown.filter((i) => !cats.some((c) => c.key === i.category)) }]
            .filter((r) => r.items.length)
            .map((r) => (
              <li key={r.key || 'sem'}>
                <button type="button" className="vi-card" aria-label={`Abrir ${r.name}`} onClick={() => (r.key && setCat(r.key), views.setView('cards'))}>
                  <span className="gr-rack">
                    {r.items.slice(0, 3).map((i) => (
                      <ItemPhoto key={i.id} item={i} o={w.o} />
                    ))}
                  </span>
                  <b>{r.name}</b>
                  <small>
                    {r.items.length} {r.items.length === 1 ? 'peça' : 'peças'}
                  </small>
                </button>
              </li>
            ))}
        </ul>
      ) : view === 'cards' ? (
        grouped((rows) => <ul className="gr-grid ph-grid" aria-label="Peças">
          {rows.map((it) => (
            <li key={it.id}>
              <ItemCard item={it} o={w.o} uses={w.usage.get(it.id)?.count ?? 0} onOpen={() => ui.openItem(it.id)} extra={<FavStar className="gr-card-fav" on={it.favorite} label={itemTitle(it, w.o)} onChange={(v) => act.updateItem(it.id, { favorite: v })} />} />
            </li>
          ))}
        </ul>)
      ) : (
        grouped((rows) => <ul className="gr-list" aria-label="Peças">
          {rows.map((it) => {
            const u = w.usage.get(it.id)
            return (
              <li key={it.id} className="gr-list-row">
                <button type="button" className="gr-list-open" onClick={() => ui.openItem(it.id)}>
                  <ItemPhoto item={it} o={w.o} className="gr-list-pic" />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate">{itemTitle(it, w.o)}</b>
                    <small className="block truncate text-muted">
                      {[optName(w.o, 'categoria', it.subcategory) ?? optName(w.o, 'categoria', it.category), ...it.colors.map((k) => optName(w.o, 'cor', k)), it.brand].filter(Boolean).join(' · ') || 'sem detalhes'}
                    </small>
                  </span>
                  <small className="gr-list-uses">{u ? `${u.count}× · ${dateShort(u.last!)}` : 'nunca usada'}</small>
                </button>
                <label className="gr-state-select" style={{ '--c': (it.status && w.o.byKey.get(`estado:${it.status}`)?.color) || '#5b3f94' } as CSSProperties}>
                  <span className="sr-only">Estado de {itemTitle(it, w.o)}</span>
                  <select value={it.status ?? ''} onChange={(e) => act.updateItem(it.id, { status: e.target.value || null })}>
                    <option value="">sem {KIND_ONE.estado}</option>
                    {w.o.estado.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <FavStar on={it.favorite} label={itemTitle(it, w.o)} onChange={(v) => act.updateItem(it.id, { favorite: v })} />
              </li>
            )
          })}
        </ul>)
      )}
      <p className="sr-only" role="status">
        {shown.length} de {alive.length} {alive.length === 1 ? 'peça' : 'peças'}
      </p>
    </div>
  )
}
