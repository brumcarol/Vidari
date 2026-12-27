import { PillGroup } from '@/design-system/components'
import * as React from 'react'
import { Fragment, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { ArrowDown, ArrowDownUp, ArrowUp, ChevronDown, Columns3, Group, ListFilter, Pencil, Plus, Search, Trash2, X, type LucideIcon } from 'lucide-react'
import { PROP_TYPES, PropEditor, PropsCtx, propKey, propText, useCustomProps, type CustomProps, type PropType } from './customProps'
import { cn } from '@/lib/cn'
import { matchesQuery } from '@/lib/search'
import { usePageHasSearch } from './SearchBox'
import { useOrderDrag } from './MyOrder'
import { DragHandle } from './Reorder'
import { Capsule } from './Capsule'
import { PickChip } from './EditChips'
import { GroupAllToggle } from './TableGroups'

/** Uma coluna da tabela. Só `key`, `label` e `cell` são obrigatórios; o resto liga ordenar, agrupar, filtrar e a conta do rodapé. */
export interface NCol<T> {
  /** sem valor nesta linha (no jeito lista, a propriedade vazia não aparece) */
  isEmpty?: (row: T) => boolean
  key: string
  label: string
  icon?: LucideIcon
  cell: (row: T) => ReactNode
  /** valor para ordenar */
  sort?: (row: T) => string | number
  /** valor para agrupar (`order` decide a ordem dos grupos; `tone: 'late'` pinta o título de atrasado) */
  group?: (row: T) => { key: string; label: string; order?: number; tone?: 'late' }
  /** valor para filtrar (as caixinhas saem dos valores que existem) */
  filter?: (row: T) => { key: string; label: string }
  /** conta no rodapé (ex.: "2 altas") */
  footer?: (rows: T[]) => string
  /** nos cartões agrupados, vai ao lado do nome do grupo (ex.: o total em R$) */
  groupFoot?: (rows: T[]) => string | false
  /** a coluna do nome: não some */
  fixed?: boolean
  /** começa escondida */
  hiddenByDefault?: boolean
  className?: string
  /** propriedade criada por ela */
  custom?: boolean
  /** cor da cápsula do valor (textCol), ex.: a cor do gênero */
  chipColor?: (row: T) => string | null | undefined
  /** tocar na cápsula troca a resposta (ex.: o gênero, a categoria); a cor fica em “Mudar a cor”, no fim do menu */
  pick?: { options: (row: T) => { value: string | null; label: string }[]; value: (row: T) => string | null; onPick: (row: T, v: string | null) => void }
}

/** Qualquer coluna que agrupa ou filtra serve para agrupar (D204). */
function groupFn<T>(c: NCol<T>) {
  return c.group ?? (c.filter ? (r: T) => c.filter!(r) : undefined)
}

export interface NotionSettings {
  sort?: { key: string; dir: 1 | -1 } | null
  group?: string | null
  filters?: Record<string, string[]>
  hidden?: string[]
  shown?: string[]
  /** largura de cada coluna, em px (arrastar a beirada do título); sem valor = automática */
  widths?: Record<string, number>
}

/**
 * Tabela no jeito Notion: linhas finas, ordenar, agrupar, filtrar, mostrar e esconder colunas, busca,
 * a conta no rodapé e "+ Nova" na última linha. As escolhas ficam guardadas (`stored`/`onStore`) quando a página guarda.
 */
export function NotionTable<T>({
  label,
  rows,
  columns: baseColumns,
  rowKey,
  rowStyle,
  rowClass,
  lead,
  leadLabel = 'Feito',
  searchText,
  countLabel,
  defaults = {},
  stored,
  onStore,
  onNew,
  newLabel = 'Novo',
  empty = 'Nada por aqui com esses filtros.',
  layout = 'table',
  renderCards,
  icon,
  props,
  propId,
}: {
  /** tipo de coisa das propriedades próprias (ex.: 'livro'): liga criar, renomear, reordenar e excluir colunas */
  props?: string
  /** id da coisa de cada linha (padrão: rowKey) */
  propId?: (row: T) => string
  /** 'list' = Lista Notion: a mesma barra, uma linha fina por coisa, com as outras colunas como etiquetas */
  layout?: 'table' | 'list' | 'cards'
  /** 'cards': a mesma barra (Agrupar, Filtrar, Ordenar) em cima dos cartões da página */
  renderCards?: (rows: T[]) => ReactNode
  /** a fotinho ou o desenho de cada linha (sem ele, a primeira letra na cor da linha) */
  icon?: (row: T) => ReactNode
  label: string
  rows: T[]
  columns: NCol<T>[]
  rowKey: (row: T) => string
  rowStyle?: (row: T) => CSSProperties | undefined
  rowClass?: (row: T) => string | false | undefined
  /** a primeira célula (o quadradinho de feito) */
  lead?: (row: T) => ReactNode
  leadLabel?: string
  searchText: (row: T) => string
  countLabel: (n: number) => string
  defaults?: NotionSettings
  stored?: NotionSettings
  onStore?: (s: NotionSettings) => void
  onNew?: (title: string) => void
  newLabel?: string
  empty?: string
}) {
  const [local, setLocal] = useState<NotionSettings>({})
  const s: NotionSettings = { ...defaults, ...(onStore ? stored : local) }
  const save = (patch: NotionSettings) => {
    const next = { ...s, ...patch }
    if (onStore) onStore(next)
    else setLocal(next)
  }
  const [q, setQ] = useState('')
  const pageSearch = usePageHasSearch()
  const [closed, setClosed] = useState<Set<string>>(new Set())
  const [live, setLive] = useState<{ key: string; w: number } | null>(null)
  const cp = useCustomProps(props)
  const idOf = propId ?? rowKey
  const columns = withCustomProps(baseColumns, cp, idOf)

  const isHidden = (c: NCol<T>) => !c.fixed && (c.hiddenByDefault ? !s.shown?.includes(c.key) : !!s.hidden?.includes(c.key))
  const visible = columns.filter((c) => !isHidden(c))
  const sortCol = columns.find((c) => c.key === s.sort?.key && c.sort)
  const groupCol = columns.find((c) => c.key === s.group && groupFn(c))
  const filters = s.filters ?? {}
  const activeFilters = Object.values(filters).filter((v) => v.length).length

  const shownRows = useMemo(() => {
    const needle = q.trim()
    let list = rows.filter((r) => (!needle || matchesQuery(`${searchText(r)} ${cp.defs.map((d) => propText(d, cp.valueOf(idOf(r), d.id))).join(' ')}`, needle)) && columns.every((c) => !c.filter || !filters[c.key]?.length || filters[c.key]!.includes(c.filter(r).key)))
    if (sortCol) {
      const dir = s.sort!.dir
      list = list
        .map((r, i) => ({ r, i, v: sortCol.sort!(r) }))
        .sort((a, b) => (a.v < b.v ? -dir : a.v > b.v ? dir : a.i - b.i))
        .map((x) => x.r)
    }
    return list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, JSON.stringify(filters), sortCol?.key, s.sort?.dir, cp.defs, columns.length])

  // “Minha ordem”: o ⋮⋮ some quando ela escolhe Classificar (aí quem manda é a coluna)
  const drag = useOrderDrag(shownRows.map(rowKey), !!sortCol)
  const grip = (r: T) => (drag ? <DragHandle {...drag.handleProps(rowKey(r), searchText(r).split(' ').slice(0, 6).join(' '))} className="drag-handle-auto" /> : null)
  const dragRow = (r: T, cls?: string) => (drag ? { 'data-reorder-id': rowKey(r), className: cn(cls, drag.rowProps(rowKey(r)).className) || undefined } : { className: cls })

  const groups = useMemo(() => {
    if (!groupCol) return [{ key: '', label: '', tone: undefined, rows: shownRows }]
    const map = new Map<string, { key: string; label: string; order: number; tone?: 'late'; rows: T[] }>()
    for (const r of shownRows) {
      const g = groupFn(groupCol)!(r) as { key: string; label: string; order?: number; tone?: 'late' }
      if (!map.has(g.key)) map.set(g.key, { key: g.key, label: g.label, order: g.order ?? 0, tone: g.tone, rows: [] })
      map.get(g.key)!.rows.push(r)
    }
    return [...map.values()].sort((a, b) => a.order - b.order || a.label.localeCompare(b.label))
  }, [groupCol, shownRows])

  const span = visible.length + (lead ? 1 : 0) + (drag ? 1 : 0)
  const clickSort = (c: NCol<T>) => save({ sort: s.sort?.key === c.key ? (s.sort.dir === 1 ? { key: c.key, dir: -1 } : null) : { key: c.key, dir: 1 } })

  return (
    <PropsCtx.Provider value={cp}>
    <div className={cn('nt', layout === 'cards' && 'is-cards')}>
      <div className="nt-bar" role="toolbar" aria-label={`Opções: ${label}`}>
        <Menu icon={Group} text={groupCol ? `Agrupar: ${groupCol.label.toLowerCase()}` : 'Agrupar'} on={!!groupCol} title="Agrupar">
          <MenuRadio checked={!groupCol} onClick={() => save({ group: null })}>
            Sem agrupar
          </MenuRadio>
          {columns
            .filter((c) => groupFn(c))
            .map((c) => (
              <MenuRadio key={c.key} checked={groupCol?.key === c.key} onClick={() => save({ group: c.key })}>
                {c.label}
              </MenuRadio>
            ))}
          {groupCol && groups.length > 1 && <GroupAllToggle g={{ groups, isOpen: (k) => !closed.has(k), openAll: () => setClosed(new Set()), closeAll: () => setClosed(new Set(groups.map((x) => x.key))) }} />}
        </Menu>
        {columns.some((c) => c.filter) && (
          <Menu icon={ListFilter} text={activeFilters ? `Filtrar · ${activeFilters}` : 'Filtrar'} on={activeFilters > 0} title="Filtrar">
            {columns
              .filter((c) => c.filter)
              .map((c) => {
                const values = [...new Map(rows.map((r) => c.filter!(r)).map((v) => [v.key, v])).values()].sort((a, b) => a.label.localeCompare(b.label))
                const on = filters[c.key] ?? []
                return (
                  <fieldset key={c.key} className="nt-fset">
                    <legend>{c.label}</legend>
                    {values.map((v) => (
                      <label key={v.key} className="pages-opt">
                        <input type="checkbox" checked={on.includes(v.key)} onChange={() => save({ filters: { ...filters, [c.key]: on.includes(v.key) ? on.filter((x) => x !== v.key) : [...on, v.key] } })} /> {v.label}
                      </label>
                    ))}
                  </fieldset>
                )
              })}
            {activeFilters > 0 && (
              <button type="button" className="btn btn-secondary btn-sm mt-1" onClick={() => save({ filters: {} })}>
                Limpar o filtro
              </button>
            )}
          </Menu>
        )}
        <Menu icon={ArrowDownUp} text={sortCol ? `Ordenar: ${sortCol.label.toLowerCase()}${s.sort!.dir === -1 ? ' ↓' : ''}` : 'Ordenar'} on={!!sortCol} title="Ordenar">
          <MenuRadio checked={!sortCol} onClick={() => save({ sort: null })}>
            Sem ordenar
          </MenuRadio>
          {columns
            .filter((c) => c.sort)
            .map((c) => (
              <MenuRadio key={c.key} checked={sortCol?.key === c.key} onClick={() => save({ sort: { key: c.key, dir: sortCol?.key === c.key ? s.sort!.dir : 1 } })}>
                {c.label}
              </MenuRadio>
            ))}
          {sortCol && (
            <PillGroup active={s.sort!.dir} className="nt-dir" role="group" aria-label="Direção">
              <button type="button" className="chip" aria-pressed={s.sort!.dir === 1} onClick={() => save({ sort: { key: sortCol.key, dir: 1 } })}>
                ↑ Crescente
              </button>
              <button type="button" className="chip" aria-pressed={s.sort!.dir === -1} onClick={() => save({ sort: { key: sortCol.key, dir: -1 } })}>
                ↓ Decrescente
              </button>
            </PillGroup>
          )}
        </Menu>
        {layout !== 'cards' && <Menu icon={Columns3} text="Colunas" title="Colunas">
          <PropsMenu
            columns={columns}
            cp={cp}
            isHidden={isHidden}
            onToggle={(c) =>
              c.hiddenByDefault
                ? save({ shown: isHidden(c) ? [...(s.shown ?? []), c.key] : (s.shown ?? []).filter((k) => k !== c.key) })
                : save({ hidden: isHidden(c) ? (s.hidden ?? []).filter((k) => k !== c.key) : [...(s.hidden ?? []), c.key] })
            }
          />
        </Menu>}
        {!pageSearch && <label className="nt-search">
          <Search aria-hidden />
          <input type="search" placeholder="Buscar" aria-label={`Pesquisar em ${label}`} value={q} onChange={(e) => setQ(e.target.value)} />
          {q && (
            <button type="button" aria-label="Limpar a pesquisa" onClick={() => setQ('')}>
              <X />
            </button>
          )}
        </label>}
      </div>

      {layout === 'cards' ? (
        groupCol ? (
          groups.map((g) => {
            const isClosed = closed.has(g.key)
            return (
              <section key={g.key} className="ntc-group" aria-label={g.label}>
                <h3>
                  <button type="button" aria-expanded={!isClosed} onClick={() => setClosed((x) => (x.has(g.key) ? new Set([...x].filter((k) => k !== g.key)) : new Set(x).add(g.key)))}>
                    {g.label} <small>{[countLabel(g.rows.length), ...columns.map((c) => c.groupFoot?.(g.rows)).filter(Boolean)].join(', ')}</small>
                    <ChevronDown className={cn('h-4 w-4 transition-transform', isClosed && '-rotate-90')} aria-hidden />
                  </button>
                </h3>
                {!isClosed && renderCards?.(g.rows)}
              </section>
            )
          })
        ) : (
          shownRows.length > 0 && renderCards?.(shownRows)
        )
      ) : layout === 'list' ? (
        <>
          <ul className="n-list" aria-label={label} {...drag?.listProps}>
            {groups.map((g, gi) => {
              const isClosed = closed.has(g.key)
              return (
                <Fragment key={g.key || 'all'}>
                  {groupCol && (
                    <li className={cn('nt-group n-group', g.tone === 'late' && 'is-late')}>
                      <button type="button" aria-expanded={!isClosed} onClick={() => setClosed((x) => (x.has(g.key) ? new Set([...x].filter((k) => k !== g.key)) : new Set(x).add(g.key)))}>
                        <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', isClosed && '-rotate-90')} aria-hidden />
                        {g.label} <span className="nt-count">{g.rows.length}</span>
                      </button>
                    </li>
                  )}
                  {!isClosed &&
                    g.rows.map((r) => {
                      const [first, ...rest] = visible
                      return (
                        <li key={rowKey(r)} style={rowStyle?.(r)} {...dragRow(r, cn('n-row', rowClass?.(r) || undefined))}>
                          {grip(r)}
                          {lead?.(r)}
                          <span className="n-title">{first?.cell(r)}</span>
                          <span className="n-props" style={{ '--n-cols': rest.length } as CSSProperties}>
                            {rest.map((c) =>
                              c.isEmpty?.(r) ? (
                                <span key={c.key} className="n-prop is-empty" aria-hidden />
                              ) : (
                                <span key={c.key} className="n-prop" title={c.label}>
                                  {c.cell(r)}
                                </span>
                              ),
                            )}
                          </span>
                        </li>
                      )
                    })}
                  {onNew && gi === groups.length - 1 && <NewRow span={0} label={newLabel} onNew={onNew} asItem />}
                </Fragment>
              )
            })}
          </ul>
          <p className="nt-foot">{[countLabel(shownRows.length), ...visible.map((c) => c.footer?.(shownRows)).filter(Boolean)].join(' · ')}</p>
        </>
      ) : (
        <div className="nt-scroll">
          <table className="nt-table" aria-label={label} {...drag?.listProps}>
            <thead>
              <tr>
                {drag && (
                  <th scope="col" className="nt-grip">
                    <span className="sr-only">Ordem</span>
                  </th>
                )}
                {lead && (
                  <th scope="col" className="nt-lead">
                    <span className="sr-only">{leadLabel}</span>
                  </th>
                )}
                {visible.map((c) => {
                  const Icon = c.icon
                  const w = live?.key === c.key ? live.w : s.widths?.[c.key]
                  return (
                    <th key={c.key} scope="col" className={c.className} style={w ? { width: w, minWidth: w, maxWidth: w } : undefined} aria-sort={sortCol?.key === c.key ? (s.sort!.dir === 1 ? 'ascending' : 'descending') : undefined}>
                      {c.sort ? (
                        <button type="button" className="th-sort" onClick={() => clickSort(c)}>
                          {Icon && <Icon aria-hidden />}
                          {c.label}
                          {sortCol?.key === c.key && (s.sort!.dir === 1 ? ' ↑' : ' ↓')}
                        </button>
                      ) : (
                        <span className="th-sort">
                          {Icon && <Icon aria-hidden />}
                          {c.label}
                        </span>
                      )}
                      <ColResize
                        label={`Largura da coluna ${c.label}`}
                        width={w}
                        onLive={(v) => setLive(v == null ? null : { key: c.key, w: v })}
                        onDone={(v) => {
                          setLive(null)
                          const next = { ...(s.widths ?? {}) }
                          if (v == null) delete next[c.key]
                          else next[c.key] = v
                          save({ widths: next })
                        }}
                      />
                    </th>
                  )
                })}
              </tr>
            </thead>
            {groups.map((g, gi) => {
              const isClosed = closed.has(g.key)
              return (
                <tbody key={g.key || 'all'} aria-label={groupCol ? g.label : undefined}>
                  {groupCol && (
                    <tr className={cn('nt-group', g.tone === 'late' && 'is-late')}>
                      <th colSpan={span} scope="colgroup">
                        <button type="button" aria-expanded={!isClosed} onClick={() => setClosed((x) => (x.has(g.key) ? new Set([...x].filter((k) => k !== g.key)) : new Set(x).add(g.key)))}>
                          <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', isClosed && '-rotate-90')} aria-hidden />
                          {g.label} <span className="nt-count">{g.rows.length}</span>
                        </button>
                      </th>
                    </tr>
                  )}
                  {!isClosed &&
                    g.rows.map((r) => (
                      <tr key={rowKey(r)} style={rowStyle?.(r)} {...dragRow(r, rowClass?.(r) || undefined)}>
                        {drag && <td className="nt-grip">{grip(r)}</td>}
                        {lead && <td className="nt-lead">{lead(r)}</td>}
                        {visible.map((c, i) => (
                          <td key={c.key} className={cn(c.className, i === 0 && 'nt-name')} onClick={i === 0 ? openName : undefined}>
                            {i === 0 ? (
                              <div className="nt-namein">
                                <span className="nt-ic" aria-hidden>
                                  {icon?.(r) ?? (searchText(r).trim()[0] ?? '·').toUpperCase()}
                                </span>
                                <div>{c.cell(r)}</div>
                              </div>
                            ) : (
                              c.cell(r)
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  {onNew && gi === groups.length - 1 && <NewRow span={span} label={newLabel} onNew={onNew} />}
                </tbody>
              )
            })}
            <tfoot>
              <tr>
                {drag && <td className="nt-grip" />}
                {lead && <td className="nt-lead" />}
                {visible.map((c, i) => (
                  <td key={c.key}>{i === 0 ? countLabel(shownRows.length) : (c.footer?.(shownRows) ?? '')}</td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {shownRows.length === 0 && <p className="m-0 py-3 text-center text-sm text-muted">{empty}</p>}
    </div>
    </PropsCtx.Provider>
  )
}

/** Tocar em qualquer lugar da célula do nome abre a coisa (o botão do nome). */
const openName = (e: React.MouseEvent<HTMLElement>) => {
  if ((e.target as HTMLElement).closest('button, a, input, select, label')) return
  e.currentTarget.querySelector<HTMLElement>('button, a')?.click()
}

/** As colunas que ela criou, depois das do app; os nomes trocados e a ordem escolhida valem para todas. */
function withCustomProps<T>(base: NCol<T>[], cp: CustomProps, idOf: (row: T) => string): NCol<T>[] {
  if (!cp.enabled) return base
  const custom: NCol<T>[] = cp.defs.map((d) => {
    const v = (r: T) => cp.valueOf(idOf(r), d.id)
    const t = (r: T) => propText(d, v(r))
    const byValue = d.type === 'escolha' || d.type === 'caixa' || d.type === 'texto'
    return {
      key: propKey(d.id),
      label: d.name,
      custom: true,
      cell: (r) => <PropEditor compact def={d} value={v(r)} onChange={(x) => cp.setValue(idOf(r), d.id, x)} />,
      sort: (r) => {
        const x = v(r)
        return typeof x === 'number' ? x : d.type === 'data' ? String(x ?? '￿') : t(r).toLocaleLowerCase('pt-BR') || '￿'
      },
      ...(byValue
        ? {
            group: (r: T) => ({ key: t(r) || '—', label: t(r) || `Sem ${d.name.toLowerCase()}` }),
            filter: (r: T) => ({ key: t(r) || '—', label: t(r) || '—' }),
          }
        : {}),
      isEmpty: (r) => t(r) === '',
    }
  })
  const all = [...base, ...custom].map((c) => (cp.labels[c.key] ? { ...c, label: cp.labels[c.key]! } : c))
  if (!cp.order.length) return all
  const pos = (c: NCol<T>) => {
    const i = cp.order.indexOf(c.key)
    return i < 0 ? cp.order.length + all.indexOf(c) : i
  }
  const fixed = all.filter((c) => c.fixed)
  return [...fixed, ...all.filter((c) => !c.fixed).sort((a, b) => pos(a) - pos(b))]
}

/** Propriedades: mostrar/esconder, mudar o nome, a ordem, excluir as suas e criar novas. */
function PropsMenu<T>({ columns, cp, isHidden, onToggle }: { columns: NCol<T>[]; cp: CustomProps; isHidden: (c: NCol<T>) => boolean; onToggle: (c: NCol<T>) => void }) {
  const [renaming, setRenaming] = useState<{ key: string; text: string } | null>(null)
  const [adding, setAdding] = useState<{ name: string; type: PropType } | null>(null)
  const list = columns.filter((c) => !c.fixed)
  const keys = list.map((c) => c.key)
  const move = (key: string, dir: -1 | 1) => {
    const i = keys.indexOf(key)
    const j = i + dir
    if (j < 0 || j >= keys.length) return
    const next = [...keys]
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    cp.setOrder(next)
  }
  const finishRename = () => {
    if (!renaming) return
    const text = renaming.text.trim()
    if (text) {
      const def = cp.defs.find((d) => propKey(d.id) === renaming.key)
      if (def) cp.updateDef(def.id, { name: text })
      else cp.setLabel(renaming.key, text)
    }
    setRenaming(null)
  }
  return (
    <div className="cp-menu">
      {list.map((c, i) => {
        const def = cp.defs.find((d) => propKey(d.id) === c.key)
        return (
          <div key={c.key} className="cp-row">
            {renaming?.key === c.key ? (
              <input className="cp-input" autoFocus aria-label={`Novo nome de ${c.label}`} value={renaming.text} onChange={(e) => setRenaming({ ...renaming, text: e.target.value })} onBlur={finishRename} onKeyDown={(e) => (e.key === 'Enter' ? finishRename() : e.key === 'Escape' ? setRenaming(null) : undefined)} />
            ) : (
              <label className="pages-opt">
                <input type="checkbox" checked={!isHidden(c)} onChange={() => onToggle(c)} /> {c.label}
                {def && <small className="cp-mine">sua</small>}
              </label>
            )}
            {cp.enabled && (
              <span className="cp-acts">
                {def && (
                  <button type="button" className={cn('cp-act', def.onCards !== false && 'is-on')} aria-pressed={def.onCards !== false} aria-label={`Mostrar ${c.label} nos cartões`} title="Nos cartões" onClick={() => cp.updateDef(def.id, { onCards: def.onCards === false })}>
                    ▦
                  </button>
                )}
                <button type="button" className="cp-act" aria-label={`Mudar o nome de ${c.label}`} title="Mudar o nome" onClick={() => setRenaming({ key: c.key, text: c.label })}>
                  <Pencil aria-hidden />
                </button>
                <button type="button" className="cp-act" aria-label={`Subir ${c.label}`} title="Subir" disabled={i === 0} onClick={() => move(c.key, -1)}>
                  <ArrowUp aria-hidden />
                </button>
                <button type="button" className="cp-act" aria-label={`Descer ${c.label}`} title="Descer" disabled={i === list.length - 1} onClick={() => move(c.key, 1)}>
                  <ArrowDown aria-hidden />
                </button>
                {def && (
                  <button
                    type="button"
                    className="cp-act is-danger"
                    aria-label={`Excluir ${c.label}`}
                    title="Excluir"
                    onClick={() => window.confirm(`Excluir a propriedade ${c.label} e o que está preenchido nela?`) && cp.removeDef(def.id)}
                  >
                    <Trash2 aria-hidden />
                  </button>
                )}
              </span>
            )}
          </div>
        )
      })}
      {cp.enabled &&
        (adding ? (
          <form
            className="cp-add"
            onSubmit={(e) => {
              e.preventDefault()
              if (adding.name.trim()) cp.addDef(adding.name.trim(), adding.type)
              setAdding(null)
            }}
          >
            <input className="cp-input" autoFocus aria-label="Nome da nova propriedade" placeholder="Nome da propriedade" value={adding.name} maxLength={40} onChange={(e) => setAdding({ ...adding, name: e.target.value })} />
            <PillGroup active={adding.type} className="flex flex-wrap gap-1" role="radiogroup" aria-label="Tipo da propriedade">
              {PROP_TYPES.map((t) => (
                <button key={t.value} type="button" role="radio" aria-checked={adding.type === t.value} className="chip chip-sm" onClick={() => setAdding({ ...adding, type: t.value })}>
                  {t.sym} {t.label}
                </button>
              ))}
            </PillGroup>
            <div className="flex gap-1.5">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAdding(null)}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary btn-sm ml-auto">
                Criar
              </button>
            </div>
          </form>
        ) : (
          <button type="button" className="cp-new" onClick={() => setAdding({ name: '', type: 'texto' })}>
            <Plus aria-hidden /> Nova propriedade
          </button>
        ))}
    </div>
  )
}

/** "+ Nova …" na última linha: vira um campo; Enter cria e já deixa pronto para a próxima. */
function NewRow({ span, label, onNew, asItem }: { span: number; label: string; onNew: (title: string) => void; asItem?: boolean }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  const inner = (
    <>
        {open ? (
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (text.trim()) onNew(text.trim())
              setText('')
              ref.current?.focus()
            }}
          >
            <Plus className="h-4 w-4 text-muted" aria-hidden />
            <input
              ref={ref}
              autoFocus
              className="nt-new-input"
              aria-label={label}
              placeholder="Escreva e aperte Enter"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && (setOpen(false), setText(''))}
              onBlur={() => !text && setOpen(false)}
            />
          </form>
        ) : (
          <button type="button" className="nt-new-btn" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden /> {label}
          </button>
        )}
    </>
  )
  return asItem ? (
    <li className="nt-new n-new">{inner}</li>
  ) : (
    <tr className="nt-new">
      <td colSpan={span}>{inner}</td>
    </tr>
  )
}

function Menu({ icon: Icon, text, on, title, children }: { icon: LucideIcon; text: string; on?: boolean; title: string; children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className={cn('nt-tool', on && 'is-on')}>
          <Icon aria-hidden /> {text}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="chip-menu" aria-label={title} align="start" sideOffset={6} collisionPadding={12}>
          <p className="chip-menu-title">{title}</p>
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function MenuRadio({ checked, onClick, children }: { checked: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="menuitemradio" aria-checked={checked} onClick={onClick}>
      {children}
      {checked && <span aria-hidden>✓</span>}
    </button>
  )
}

/** Coluna simples de texto: classifica, agrupa e filtra pelo próprio valor (vazio vira “—”). */
export function textCol<T>(key: string, label: string, get: (row: T) => string | number | null | undefined, extra: Partial<NCol<T>> = {}): NCol<T> {
  const v = (r: T) => {
    const x = get(r)
    return x == null || x === '' ? '' : String(x)
  }
  return {
    key,
    label,
    sort: (r) => {
      const x = get(r)
      return typeof x === 'number' ? x : v(r).toLocaleLowerCase('pt-BR') || '￿'
    },
    group: (r) => ({ key: v(r) || '—', label: v(r) || `Sem ${label.toLowerCase()}` }),
    filter: (r) => ({ key: v(r) || '—', label: v(r) || '—' }),
    // a resposta fica numa cápsula (09/12); número continua solto, alinhado
    cell: (r) => {
      const x = get(r)
      if ((x == null || x === '') && extra.pick) return <PickChip label={label} display="—" value={extra.pick.value(r)} options={extra.pick.options(r)} onPick={(v) => extra.pick!.onPick(r, v)} className="is-empty nt-pick" />
      if (x == null || x === '') return <span className="nt-empty">—</span>
      if (typeof x === 'number') return <span className="tabular-nums">{x}</span>
      if (extra.pick) return <PickChip label={label} display={String(x)} value={extra.pick.value(r)} options={extra.pick.options(r)} onPick={(v) => extra.pick!.onPick(r, v)} tint={extra.chipColor?.(r) ?? true} className="nt-pick" />
      return <Capsule text={String(x)} fallback={extra.chipColor?.(r)} />
    },
    isEmpty: (r) => v(r) === '',
    ...extra,
  }
}

/** A beirada do título da coluna: arrastar muda a largura; dois cliques voltam à automática; setas também mudam. */
export function ColResize({ label, width, onLive, onDone }: { label: string; width?: number; onLive: (w: number | null) => void; onDone: (w: number | null) => void }) {
  const [active, setActive] = useState(false)
  const clamp = (v: number) => Math.round(Math.min(900, Math.max(60, v)))
  return (
    <span
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      tabIndex={0}
      title={`${label} (arraste; dois cliques voltam ao automático)`}
      className={active ? 'nt-col-rs is-active' : 'nt-col-rs'}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        e.stopPropagation()
        const th = e.currentTarget.parentElement as HTMLElement
        const from = th.getBoundingClientRect().width
        const start = e.clientX
        const el = e.currentTarget
        el.setPointerCapture(e.pointerId)
        setActive(true)
        let last = from
        const move = (ev: PointerEvent) => {
          last = clamp(from + ev.clientX - start)
          onLive(last)
        }
        const up = () => {
          setActive(false)
          el.removeEventListener('pointermove', move)
          el.removeEventListener('pointerup', up)
          el.removeEventListener('pointercancel', up)
          if (Math.abs(last - from) >= 2) onDone(last)
          else onLive(null)
        }
        el.addEventListener('pointermove', move)
        el.addEventListener('pointerup', up)
        el.addEventListener('pointercancel', up)
      }}
      onDoubleClick={() => onDone(null)}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        const th = e.currentTarget.parentElement as HTMLElement
        const base = width ?? th.getBoundingClientRect().width
        onDone(clamp(base + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 64 : 16)))
      }}
    />
  )
}
