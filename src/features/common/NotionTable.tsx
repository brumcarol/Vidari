import { Fragment, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { ArrowDownUp, ChevronDown, Columns3, Filter, LayoutList, Plus, Search, X, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { matchesQuery } from '@/lib/search'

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
  /** a coluna do nome: não some */
  fixed?: boolean
  /** começa escondida */
  hiddenByDefault?: boolean
  className?: string
}

export interface NotionSettings {
  sort?: { key: string; dir: 1 | -1 } | null
  group?: string | null
  filters?: Record<string, string[]>
  hidden?: string[]
  shown?: string[]
}

/**
 * Tabela no jeito Notion: linhas finas, ordenar, agrupar, filtrar, mostrar e esconder colunas, busca,
 * a conta no rodapé e "+ Nova" na última linha. As escolhas ficam guardadas (`stored`/`onStore`) quando a página guarda.
 */
export function NotionTable<T>({
  label,
  rows,
  columns,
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
}: {
  /** 'list' = Lista Notion: a mesma barra, uma linha fina por coisa, com as outras colunas como etiquetas */
  layout?: 'table' | 'list'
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
  const [closed, setClosed] = useState<Set<string>>(new Set())

  const isHidden = (c: NCol<T>) => !c.fixed && (c.hiddenByDefault ? !s.shown?.includes(c.key) : !!s.hidden?.includes(c.key))
  const visible = columns.filter((c) => !isHidden(c))
  const sortCol = columns.find((c) => c.key === s.sort?.key && c.sort)
  const groupCol = columns.find((c) => c.key === s.group && c.group)
  const filters = s.filters ?? {}
  const activeFilters = Object.values(filters).filter((v) => v.length).length

  const shownRows = useMemo(() => {
    const needle = q.trim()
    let list = rows.filter((r) => (!needle || matchesQuery(searchText(r), needle)) && columns.every((c) => !c.filter || !filters[c.key]?.length || filters[c.key]!.includes(c.filter(r).key)))
    if (sortCol) {
      const dir = s.sort!.dir
      list = list
        .map((r, i) => ({ r, i, v: sortCol.sort!(r) }))
        .sort((a, b) => (a.v < b.v ? -dir : a.v > b.v ? dir : a.i - b.i))
        .map((x) => x.r)
    }
    return list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, JSON.stringify(filters), sortCol?.key, s.sort?.dir])

  const groups = useMemo(() => {
    if (!groupCol) return [{ key: '', label: '', tone: undefined, rows: shownRows }]
    const map = new Map<string, { key: string; label: string; order: number; tone?: 'late'; rows: T[] }>()
    for (const r of shownRows) {
      const g = groupCol.group!(r)
      if (!map.has(g.key)) map.set(g.key, { key: g.key, label: g.label, order: g.order ?? 0, tone: g.tone, rows: [] })
      map.get(g.key)!.rows.push(r)
    }
    return [...map.values()].sort((a, b) => a.order - b.order || a.label.localeCompare(b.label))
  }, [groupCol, shownRows])

  const span = visible.length + (lead ? 1 : 0)
  const clickSort = (c: NCol<T>) => save({ sort: s.sort?.key === c.key ? (s.sort.dir === 1 ? { key: c.key, dir: -1 } : null) : { key: c.key, dir: 1 } })

  return (
    <div className="nt">
      <div className="nt-bar" role="toolbar" aria-label={`Opções: ${label}`}>
        <Menu icon={ArrowDownUp} text={sortCol ? `Classificar: ${sortCol.label.toLowerCase()}${s.sort!.dir === -1 ? ' ↓' : ''}` : 'Classificar'} on={!!sortCol} title="Classificar">
          <MenuRadio checked={!sortCol} onClick={() => save({ sort: null })}>
            Sem classificar
          </MenuRadio>
          {columns
            .filter((c) => c.sort)
            .map((c) => (
              <MenuRadio key={c.key} checked={sortCol?.key === c.key} onClick={() => save({ sort: { key: c.key, dir: sortCol?.key === c.key ? s.sort!.dir : 1 } })}>
                {c.label}
              </MenuRadio>
            ))}
          {sortCol && (
            <div className="nt-dir" role="group" aria-label="Direção">
              <button type="button" className="chip" aria-pressed={s.sort!.dir === 1} onClick={() => save({ sort: { key: sortCol.key, dir: 1 } })}>
                ↑ Crescente
              </button>
              <button type="button" className="chip" aria-pressed={s.sort!.dir === -1} onClick={() => save({ sort: { key: sortCol.key, dir: -1 } })}>
                ↓ Decrescente
              </button>
            </div>
          )}
        </Menu>
        <Menu icon={LayoutList} text={groupCol ? `Agrupar: ${groupCol.label.toLowerCase()}` : 'Agrupar'} on={!!groupCol} title="Agrupar">
          <MenuRadio checked={!groupCol} onClick={() => save({ group: null })}>
            Sem agrupar
          </MenuRadio>
          {columns
            .filter((c) => c.group)
            .map((c) => (
              <MenuRadio key={c.key} checked={groupCol?.key === c.key} onClick={() => save({ group: c.key })}>
                {c.label}
              </MenuRadio>
            ))}
        </Menu>
        {columns.some((c) => c.filter) && (
          <Menu icon={Filter} text={activeFilters ? `Filtro · ${activeFilters}` : 'Filtro'} on={activeFilters > 0} title="Filtro">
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
        <Menu icon={Columns3} text="Propriedades" title="Propriedades">
          {columns
            .filter((c) => !c.fixed)
            .map((c) => (
              <label key={c.key} className="pages-opt">
                <input
                  type="checkbox"
                  checked={!isHidden(c)}
                  onChange={() =>
                    c.hiddenByDefault
                      ? save({ shown: isHidden(c) ? [...(s.shown ?? []), c.key] : (s.shown ?? []).filter((k) => k !== c.key) })
                      : save({ hidden: isHidden(c) ? (s.hidden ?? []).filter((k) => k !== c.key) : [...(s.hidden ?? []), c.key] })
                  }
                />{' '}
                {c.label}
              </label>
            ))}
        </Menu>
        <label className="nt-search">
          <Search aria-hidden />
          <input type="search" placeholder="Buscar" aria-label={`Pesquisar em ${label}`} value={q} onChange={(e) => setQ(e.target.value)} />
          {q && (
            <button type="button" aria-label="Limpar a pesquisa" onClick={() => setQ('')}>
              <X />
            </button>
          )}
        </label>
      </div>

      {layout === 'list' ? (
        <>
          <ul className="n-list" aria-label={label}>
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
                        <li key={rowKey(r)} style={rowStyle?.(r)} className={cn('n-row', rowClass?.(r) || undefined)}>
                          {lead?.(r)}
                          <span className="n-title">{first?.cell(r)}</span>
                          <span className="n-props">
                            {rest.filter((c) => !c.isEmpty?.(r)).map((c) => (
                              <span key={c.key} className="n-prop" title={c.label}>
                                {c.cell(r)}
                              </span>
                            ))}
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
          <table className="nt-table" aria-label={label}>
            <thead>
              <tr>
                {lead && (
                  <th scope="col" className="nt-lead">
                    <span className="sr-only">{leadLabel}</span>
                  </th>
                )}
                {visible.map((c) => {
                  const Icon = c.icon
                  return (
                    <th key={c.key} scope="col" className={c.className} aria-sort={sortCol?.key === c.key ? (s.sort!.dir === 1 ? 'ascending' : 'descending') : undefined}>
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
                      <tr key={rowKey(r)} style={rowStyle?.(r)} className={rowClass?.(r) || undefined}>
                        {lead && <td className="nt-lead">{lead(r)}</td>}
                        {visible.map((c) => (
                          <td key={c.key} className={c.className}>
                            {c.cell(r)}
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
    cell: (r) => v(r) || '—',
    isEmpty: (r) => v(r) === '',
    ...extra,
  }
}
