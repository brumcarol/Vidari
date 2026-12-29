import { ColResize } from '../common/NotionTable'
import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDownAZ, ArrowLeft, ArrowRight, ArrowUpRight, ExternalLink, Filter, GripVertical, LayoutGrid, Link2, ListTree, MoreHorizontal, Paperclip, Plus, SquareKanban, Table2, Trash2, X, Pencil } from 'lucide-react'
import { CapLinksContext } from './capLinks'
import { CapPage } from './CapPage'
import { NOTE_COL_TYPES, type NoteBlock, type NoteColType, type NoteOpt } from '@/domain/entities'
import { cn } from '@/lib/cn'
import { MediaError, uploadFile, useFileUrl } from '@/data/media'
import { toast } from '@/design-system/components/Toaster'
import { ColorDots } from '../common/Capsule'

export const COL_TYPE_LABELS: Record<NoteColType, string> = { texto: 'Texto', numero: 'Número', etiqueta: 'Cápsulas', multi: 'Várias cápsulas', status: 'Status', data: 'Data', arquivo: 'Arquivo', caixa: 'Caixinha', link: 'Link' }
/** Tipos que mostram cápsulas com opções. */
export const isCap = (t: NoteColType) => t === 'etiqueta' || t === 'multi' || t === 'status'
export const STATUS_OPTS: NoteOpt[] = [{ l: 'Para fazer', c: '#8a8698' }, { l: 'Fazendo', c: '#4778d0' }, { l: 'Feito', c: '#3f8f5a' }]
/** As cápsulas de um valor (várias ficam separadas por “; ”). */
export const capsOf = (type: NoteColType, v: string) => (type === 'multi' ? v.split(';').map((x) => x.trim()).filter(Boolean) : v.trim() ? [v.trim()] : [])
const MAX_COLS = 30
const MAX_ROWS = 200

/** Ordena as linhas (sem o cabeçalho) pela coluna, do jeito certo para o tipo dela. */
export function sortRows(rows: string[][], col: number, type: NoteColType): string[][] {
  const [head, ...body] = rows
  const num = (v: string) => {
    const n = Number(v.replace(/\./g, '').replace(',', '.'))
    return v.trim() === '' || !Number.isFinite(n) ? Infinity : n
  }
  const sorted = [...body].sort((a, b) => {
    const x = a[col] ?? ''
    const y = b[col] ?? ''
    if (type === 'numero') return num(x) - num(y)
    if (type === 'caixa') return Number(!!y) - Number(!!x)
    if (!x.trim() !== !y.trim()) return x.trim() ? -1 : 1
    return x.localeCompare(y, 'pt-BR', { sensitivity: 'base', numeric: true })
  })
  return head ? [head, ...sorted] : sorted
}

/** As opções de uma coluna de cápsulas: as salvas e, depois, as que já estão escritas nas linhas (com a cor de sempre). */
export function colOptions(saved: NoteOpt[] | null | undefined, values: string[]): NoteOpt[] {
  const out = [...(saved ?? [])]
  const has = new Set(out.map((o) => o.l.trim().toLowerCase()))
  for (const v of values) {
    const k = v.trim().toLowerCase()
    if (k && !has.has(k)) {
      has.add(k)
      out.push({ l: v.trim(), c: tagColor(v) })
    }
  }
  return out
}

/** O nome que aparece de um valor (caixinha: marcada ou não; vazio: “Vazio”). */
const valueName = (type: NoteColType, v: string) => (type === 'caixa' ? (v ? 'Marcada' : 'Sem marcar') : (type === 'arquivo' ? fileName(v) : v.trim()) || 'Vazio')
/** Várias cápsulas contam uma por uma; o resto é um valor só. */
const keysOf = (type: NoteColType, v: string) => {
  const caps = type === 'multi' ? capsOf(type, v).map((x) => x.toLowerCase()) : []
  return caps.length ? caps : [valueKey(type, v)]
}
const renameCap = (type: NoteColType, v: string, r: { from: string; to: string | null }) =>
  capsOf(type, v)
    .map((x) => (x.toLowerCase() === r.from.toLowerCase() ? r.to : x))
    .filter(Boolean)
    .join('; ')
const valueKey = (type: NoteColType, v: string) => (type === 'caixa' ? (v ? '1' : '') : v.trim().toLowerCase())

/** A tabela do caderno: cabeçalho, linhas, tipos de coluna (com cápsulas coloridas), filtrar, agrupar, ordenar e arrastar. */
export function TableBlock({ block, onPatch }: { block: NoteBlock; onPatch: (p: Partial<NoteBlock>) => void }) {
  const rows = block.rows?.length ? block.rows : [['Coluna 1'], ['']]
  const width = Math.max(1, ...rows.map((r) => r.length))
  const cols: NoteColType[] = Array.from({ length: width }, (_, i) => block.cols?.[i] ?? 'texto')
  const grid = rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ''))
  const copts = Array.from({ length: width }, (_, i) => block.copts?.[i] ?? null)
  const view = block.tview ?? {}
  const filter = view.f && view.f.c < width ? view.f : null
  const ownGroup = view.g != null && view.g < width ? view.g : null
  const group = ownGroup ?? (view.v === 'quadro' ? ([cols.indexOf('status'), cols.findIndex(isCap)].find((i) => i >= 0) ?? null) : null)
  const [colMenu, setColMenu] = useState<number | null>(null)
  const [drag, setDrag] = useState<{ from: number; over: number | null } | null>(null)
  const [tool, setTool] = useState<'f' | 'g' | null>(null)
  const toolsRef = useRef<HTMLDivElement>(null)

  const cw = Array.from({ length: width }, (_, i) => block.cw?.[i] ?? null)
  const [liveW, setLiveW] = useState<{ c: number; w: number } | null>(null)
  const set = (next: string[][], nextCols: NoteColType[] = cols, nextOpts: (NoteOpt[] | null)[] = copts, nextCw: (number | null)[] = cw) =>
    onPatch({ rows: next, cols: nextCols, copts: nextOpts.some(Boolean) ? nextOpts : undefined, cw: nextCw.some((x) => x != null) ? nextCw : undefined })
  const setWidth = (c: number, w: number | null) => {
    setLiveW(null)
    const next = cw.map((x, j) => (j === c ? w : x))
    onPatch({ cw: next.some((x) => x != null) ? next : undefined })
  }
  const mode = view.v ?? null
  const setView = (v: NoteBlock['tview']) => {
    const next = { v: mode, ...v }
    onPatch({ tview: next.f || next.g != null || next.v ? next : undefined })
  }
  // no quadro, as colunas são os valores do agrupar; sem escolha, a primeira coluna de status ou de cápsulas
  const firstCap = [cols.indexOf('status'), cols.findIndex(isCap)].find((i) => i >= 0)
  const setMode = (v: 'quadro' | 'galeria' | null) => {
    if (v === 'quadro' && firstCap === undefined && width < MAX_COLS)
      return onPatch({ rows: grid.map((row, i) => [...row, i === 0 ? 'Status' : '']), cols: [...cols, 'status'], copts: [...copts, STATUS_OPTS], cw: undefined, tview: { ...view, v } })
    setView({ f: filter, g: ownGroup, v })
  }
  const cell = (r: number, c: number, v: string) => set(grid.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v.slice(0, 2000) : x)) : row)))
  const addRow = () => {
    if (grid.length > MAX_ROWS) return
    const row = Array<string>(width).fill('')
    // com filtro, a linha nova já nasce com o valor do filtro (senão some na hora)
    if (filter?.v[0] !== undefined) row[filter.c] = cols[filter.c] === 'caixa' ? (filter.v[0] ? '1' : '') : (optsOf(filter.c).find((o) => o.l.toLowerCase() === filter.v[0])?.l ?? filter.v[0]!)
    set([...grid, row])
  }
  const addCol = () => width < MAX_COLS && set(grid.map((row, i) => [...row, i === 0 ? `Coluna ${width + 1}` : '']), [...cols, 'texto'], [...copts, null], [...cw, null])
  const delRow = (r: number) => set(grid.filter((_, i) => i !== r))
  const delCol = (c: number) => {
    if (width <= 1) return
    set(grid.map((row) => row.filter((_, j) => j !== c)), cols.filter((_, j) => j !== c), copts.filter((_, j) => j !== c), cw.filter((_, j) => j !== c))
    if (filter?.c === c || group === c) setView({ f: filter?.c === c ? null : filter, g: ownGroup === c ? null : group })
  }
  const moveCol = (c: number, d: -1 | 1) => {
    const t = c + d
    if (t < 0 || t >= width) return
    const sw = <T,>(a: T[]) => a.map((x, j) => (j === c ? a[t]! : j === t ? a[c]! : x))
    set(grid.map(sw), sw(cols), sw(copts), sw(cw))
    const at = (i: number | null | undefined) => (i === c ? t : i === t ? c : i)
    if (filter || group != null) setView({ f: filter ? { ...filter, c: at(filter.c)! } : null, g: at(group) ?? null })
  }
  const moveRow = (from: number, to: number) => {
    if (from === to || from < 1 || to < 1) return
    const next = [...grid]
    const [r] = next.splice(from, 1)
    next.splice(to, 0, r!)
    set(next)
  }
  const optsOf = (c: number) => colOptions(copts[c] ?? (cols[c] === 'status' ? STATUS_OPTS : null), grid.slice(1).flatMap((r) => capsOf(cols[c]!, r[c] ?? '')))
  // muda as opções de uma coluna de cápsulas (e, ao renomear ou apagar, as linhas que usam a opção)
  const editOpts = (c: number, next: NoteOpt[], rename?: { from: string; to: string | null }) => {
    const nextGrid = rename ? grid.map((row, i) => (i === 0 ? row : row.map((x, j) => (j === c ? renameCap(cols[c]!, x, rename) : x)))) : grid
    set(nextGrid, cols, copts.map((o, j) => (j === c ? next : o)))
  }
  const head = grid[0]!
  const after = (f: () => void) => {
    f()
    setColMenu(null)
  }

  // linhas que aparecem (filtro) e em que grupo (agrupar)
  const body = grid.map((row, r) => ({ row, r })).slice(1)
  const shown = filter ? body.filter(({ row }) => keysOf(cols[filter.c]!, row[filter.c] ?? '').some((k) => filter.v.includes(k))) : body
  const groups: { key: string; name: string; color?: string; items: typeof shown }[] = []
  if (group != null) {
    const t = cols[group]!
    const order = isCap(t) ? optsOf(group).map((o) => o.l.toLowerCase()) : []
    for (const it of shown)
      for (const k of keysOf(t, it.row[group] ?? '')) {
        let g = groups.find((x) => x.key === k)
        if (!g) {
          const opt = isCap(t) ? optsOf(group).find((o) => o.l.toLowerCase() === k) : undefined
          g = { key: k, name: opt?.l ?? valueName(t, it.row[group] ?? ''), color: opt?.c, items: [] }
          groups.push(g)
        }
        g.items.push(it)
      }
    const rank = (k: string) => (k === '' ? 1e6 : order.includes(k) ? order.indexOf(k) : 1e5)
    groups.sort((a, b) => rank(a.key) - rank(b.key) || a.name.localeCompare(b.name, 'pt-BR', { numeric: true }))
  }

  const field = (r: number, c: number, v: string) => <ValueField type={cols[c]!} value={v} options={optsOf(c)} label={`${head[c] || `Coluna ${c + 1}`}, linha ${r}`} onChange={(x) => cell(r, c, x)} onOptions={(next, rename) => editOpts(c, next, rename)} />
  const rowEl = ({ row, r }: { row: string[]; r: number }) => (
    <tr
      key={r}
      className={cn(drag?.over === r && 'is-drop')}
      onDragOver={(e) => {
        if (!drag) return
        e.preventDefault()
        if (drag.over !== r) setDrag({ ...drag, over: r })
      }}
      onDrop={(e) => {
        e.preventDefault()
        if (drag) moveRow(drag.from, r)
        setDrag(null)
      }}
    >
      <td className="ntb-grip">
        <span className="ntb-row-tools">
          <button type="button" className="ntb-icon" draggable onDragStart={() => setDrag({ from: r, over: null })} onDragEnd={() => setDrag(null)} aria-label={`Arrastar a linha ${r}`} title="Arraste para mudar a ordem">
            <GripVertical />
          </button>
          <button type="button" className="ntb-icon" aria-label={`Apagar a linha ${r}`} onClick={() => delRow(r)}>
            <Trash2 />
          </button>
        </span>
      </td>
      {row.map((v, c) => (
        <td key={c} className={`is-${cols[c]}`}>
          {field(r, c, v)}
        </td>
      ))}
    </tr>
  )

  const colName = (c: number) => head[c]?.trim() || `Coluna ${c + 1}`
  return (
    <div className="ntb-wrap">
      <div ref={toolsRef} className="ntb-tools">
        <span className="ntb-modes" role="group" aria-label="Ver a tabela como">
          {([[null, 'Tabela', Table2], ['quadro', 'Quadro', SquareKanban], ['galeria', 'Galeria', LayoutGrid]] as const).map(([v, label, Ico]) => (
            <button key={label} type="button" aria-pressed={mode === v} onClick={() => setMode(v)}>
              <Ico aria-hidden /> {label}
            </button>
          ))}
        </span>
        <button type="button" className={cn('ntb-tool', filter && 'is-on')} aria-expanded={tool === 'f'} onClick={() => setTool(tool === 'f' ? null : 'f')}>
          <Filter aria-hidden /> {filter ? `${colName(filter.c)}: ${filter.v.length}` : 'Filtrar'}
        </button>
        {filter && (
          <button type="button" className="ntb-tool-x" aria-label="Tirar o filtro" onClick={() => setView({ f: null, g: ownGroup })}>
            <X />
          </button>
        )}
        <button type="button" className={cn('ntb-tool', group != null && 'is-on')} aria-expanded={tool === 'g'} onClick={() => setTool(tool === 'g' ? null : 'g')}>
          <ListTree aria-hidden /> {group != null ? `Grupos: ${colName(group)}` : 'Agrupar'}
        </button>
        {group != null && (
          <button type="button" className="ntb-tool-x" aria-label="Tirar os grupos" onClick={() => setView({ f: filter, g: null })}>
            <X />
          </button>
        )}
        {tool && (
          <Floating anchor={toolsRef} onClose={() => setTool(null)} label={tool === 'f' ? 'Filtrar a tabela' : 'Agrupar a tabela'}>
            {tool === 'f' ? (
              <FilterMenu head={head} cols={cols} grid={grid} optsOf={optsOf} value={filter} onChange={(f) => setView({ f, g: ownGroup })} />
            ) : (
              <>
                <p className="note-menu-k">Agrupar por</p>
                <button type="button" role="menuitemradio" aria-checked={group == null} className={cn('note-menu-opt', group == null && 'is-on')} onClick={() => (setView({ f: filter, g: null }), setTool(null))}>
                  <b>Sem grupos</b>
                </button>
                {head.map((_, c) => (
                  <button key={c} type="button" role="menuitemradio" aria-checked={group === c} className={cn('note-menu-opt', group === c && 'is-on')} onClick={() => (setView({ f: filter, g: c }), setTool(null))}>
                    <b>{colName(c)}</b>
                    <small>{COL_TYPE_LABELS[cols[c]!]}</small>
                  </button>
                ))}
              </>
            )}
          </Floating>
        )}
      </div>
      {mode && <CardsView board={mode === 'quadro' && group != null} rows={shown} groups={groups} head={head} cols={cols} group={group} opts={group != null ? optsOf(group) : []} field={field} onDel={delRow} onMove={(r, l) => group != null && cell(r, group, l)} onAdd={(l) => set([...grid, Array.from({ length: width }, (_, i) => (i === group && l ? l : ''))])} />}
      {!mode && <div className="ntb-scroll">
        <table className="ntb">
          <thead>
            <tr>
              <th className="ntb-grip-h" aria-hidden />
              {head.map((h, c) => {
                const w = liveW?.c === c ? liveW.w : cw[c]
                return (
                <th key={c} className={`is-${cols[c]}`} style={w ? { width: w, minWidth: w, maxWidth: w } : undefined}>
                  <ColHead
                    name={h}
                    index={c}
                    type={cols[c]!}
                    open={colMenu === c}
                    onOpen={() => setColMenu(colMenu === c ? null : c)}
                    onName={(v) => cell(0, c, v)}
                    menu={
                      <ColMenu
                        type={cols[c]!}
                        first={c === 0}
                        last={c === width - 1}
                        only={width === 1}
                        onType={(t) => after(() => set(grid, cols.map((x, j) => (j === c ? t : x)), isCap(t) ? copts.map((o, j) => (j === c ? optsOf(c) : o)) : copts))}
                        onSort={() => after(() => set(sortRows(grid, c, cols[c]!)))}
                        onLeft={() => after(() => moveCol(c, -1))}
                        onRight={() => after(() => moveCol(c, 1))}
                        onDelete={() => after(() => delCol(c))}
                        onFilter={() => after(() => setTool('f'))}
                        onGroup={() => after(() => setView({ f: filter, g: c }))}
                      />
                    }
                    onClose={() => setColMenu(null)}
                  />
                  <ColResize label={`Largura da coluna ${colName(c)}`} width={w ?? undefined} onLive={(v) => setLiveW(v == null ? null : { c, w: v })} onDone={(v) => setWidth(c, v)} />
                </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {group == null
              ? shown.map(rowEl)
              : groups.map((g) => [
                  <tr key={`g-${g.key}`} className="ntb-group">
                    <td colSpan={width + 1}>
                      {isCap(cols[group]!) && g.key ? (
                        <span className="ntb-cap" style={{ '--t': g.color } as React.CSSProperties}>
                          {g.name}
                        </span>
                      ) : (
                        <b>{g.name}</b>
                      )}
                      <small>{g.items.length}</small>
                    </td>
                  </tr>,
                  ...g.items.map(rowEl),
                ])}
            {filter && !shown.length && (
              <tr>
                <td colSpan={width + 1} className="ntb-none">
                  Nenhuma linha com esse filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>}
      {!mode && <div className="ntb-foot">
        <button type="button" className="ntb-add" onClick={addRow} disabled={grid.length > MAX_ROWS}>
          <Plus aria-hidden /> linha
        </button>
        <button type="button" className="ntb-add" onClick={addCol} disabled={width >= MAX_COLS}>
          <Plus aria-hidden /> coluna
        </button>
      </div>}
    </div>
  )
}

function ColHead({ name, index, type, open, onOpen, onName, menu, onClose }: { name: string; index: number; type: NoteColType; open: boolean; onOpen: () => void; onName: (v: string) => void; menu: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  return (
    <div ref={ref} className="ntb-head" data-type={type}>
      <input className="ntb-in ntb-in-head" value={name} aria-label={`Nome da coluna ${index + 1}`} onChange={(e) => onName(e.target.value)} />
      <button type="button" className="ntb-icon" aria-label={`Opções da coluna ${name || index + 1}`} aria-expanded={open} onClick={onOpen}>
        <MoreHorizontal />
      </button>
      {open && (
        <Floating anchor={ref} onClose={onClose} label="Opções da coluna">
          {menu}
        </Floating>
      )}
    </div>
  )
}

type RowAt = { row: string[]; r: number }
/** A tabela em cartões: o quadro (arrastar de uma coluna para a outra troca a cápsula) e a galeria. Tudo se escreve no próprio cartão. */
function CardsView({ board, rows, groups, head, cols, group, opts, field, onDel, onMove, onAdd }: { board: boolean; rows: RowAt[]; groups: { key: string; name: string; color?: string; items: RowAt[] }[]; head: string[]; cols: NoteColType[]; group: number | null; opts: NoteOpt[]; field: (r: number, c: number, v: string) => ReactNode; onDel: (r: number) => void; onMove: (r: number, label: string) => void; onAdd: (label?: string) => void }) {
  const [drag, setDrag] = useState<number | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const card = ({ row, r }: RowAt) => (
    <li key={r} className={cn('ntb-card', drag === r && 'is-drag')} draggable={board} onDragStart={() => setDrag(r)} onDragEnd={() => (setDrag(null), setOver(null))}>
      {!board && <i className="ntb-card-top" aria-hidden style={{ '--t': tagColor(row[0] || String(r)) } as React.CSSProperties} />}
      <div className="ntb-card-name">
        {field(r, 0, row[0] ?? '')}
        <button type="button" className="ntb-icon" aria-label={`Apagar o cartão ${row[0] || r}`} onClick={() => onDel(r)}>
          <Trash2 />
        </button>
      </div>
      {row.slice(1).map((v, i) => (
        <div key={i} className="ntb-card-f">
          <small>{head[i + 1]?.trim() || `Coluna ${i + 2}`}</small>
          {field(r, i + 1, v)}
        </div>
      ))}
    </li>
  )
  if (!board)
    return (
      <ul className="ntb-gal" aria-label="Galeria">
        {rows.map(card)}
        <li>
          <button type="button" className="ntb-card-new" onClick={() => onAdd()}>
            <Plus aria-hidden /> Novo cartão
          </button>
        </li>
      </ul>
    )
  const t = cols[group!]!
  const all = [...opts.map((o) => ({ key: o.l.toLowerCase(), label: o.l, color: o.c as string | undefined })), ...groups.filter((g) => !opts.some((o) => o.l.toLowerCase() === g.key)).map((g) => ({ key: g.key, label: g.key ? g.name : '', color: undefined }))]
  return (
    <div className="ntb-board" role="group" aria-label="Quadro">
      {all.map((c) => {
        const items = groups.find((g) => g.key === c.key)?.items ?? []
        return (
          <section
            key={c.key}
            className={cn(over === c.key && 'is-over')}
            aria-label={c.label || 'Vazio'}
            style={{ '--t': c.color ?? 'var(--v-muted)' } as React.CSSProperties}
            onDragOver={(e) => (e.preventDefault(), setOver(c.key))}
            onDrop={(e) => {
              e.preventDefault()
              if (drag != null) onMove(drag, t === 'caixa' ? c.key : c.label)
              setDrag(null)
              setOver(null)
            }}
          >
            <header>
              <span className="ntb-cap">{c.label || 'Vazio'}</span>
              <small>{items.length}</small>
            </header>
            <ul>{items.map(card)}</ul>
            <button type="button" className="ntb-card-new" onClick={() => onAdd(c.label)} aria-label={`Novo cartão em ${c.label || 'Vazio'}`}>
              <Plus aria-hidden /> Novo
            </button>
          </section>
        )
      })}
    </div>
  )
}

/** Um valor de qualquer tipo, para escrever no lugar (tabela, cartões e propriedades da página). */
export function ValueField({ type, value, options, label, onChange, onOptions }: { type: NoteColType; value: string; options: NoteOpt[]; label: string; onChange: (v: string) => void; /** sem isto, as opções são fixas: só escolher */ onOptions?: (next: NoteOpt[], rename?: { from: string; to: string | null }) => void }) {
  if (isCap(type)) return <CapsuleCell type={type} value={value} options={options} label={label} onChange={onChange} onOptions={onOptions} />
  if (type === 'arquivo') return <FileCell value={value} label={label} onChange={onChange} />
  return (
    <span className="ntb-val">
      <Cell type={type} value={value} label={label} onChange={onChange} />
      {type === 'link' && /^(https?:\/\/|www\.)\S+$/i.test(value.trim()) && (
        <a className="ntb-icon" href={/^https?:/i.test(value.trim()) ? value.trim() : `https://${value.trim()}`} target="_blank" rel="noreferrer" aria-label={`Abrir ${value}`} title="Abrir">
          <ExternalLink />
        </a>
      )}
      {type === 'texto' && value.trim() && onOptions && <CellPage value={value.trim()} options={options} label={label} onOptions={onOptions} />}
    </span>
  )
}

/** Guarda a página de uma célula: fica junto das opções da coluna, pelo que está escrito nela. */
const linkOpt = (options: NoteOpt[], l: string, to: string | undefined): NoteOpt[] => {
  const i = options.findIndex((o) => o.l.toLowerCase() === l.toLowerCase())
  return i < 0 ? [...options, { l: l.slice(0, 80), c: tagColor(l), to }] : options.map((o, j) => (j === i ? { ...o, to } : o))
}
/** Nos livros de Espiritualidade, uma célula de texto também abre a página dela (29/12): a seta abre, a corrente liga. */
function CellPage({ value, options, label, onOptions }: { value: string; options: NoteOpt[]; label: string; onOptions: (next: NoteOpt[]) => void }) {
  const links = useContext(CapLinksContext)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  if (!links || value.length > 80) return null
  const to = options.find((o) => o.l.toLowerCase() === value.toLowerCase())?.to
  const page = links.resolve(value, undefined, to)
  return (
    <span ref={ref} className={cn('ntb-cellpage', page && 'has-page')}>
      {page && (
        <button type="button" className="ntb-icon" aria-label={`Abrir ${page.title}`} title={`Abrir ${page.title}`} onClick={() => links.open(page.id)}>
          <ArrowUpRight />
        </button>
      )}
      <button type="button" className="ntb-icon is-link" aria-label={`${label}: ligar ${value} a uma página`} title="Ligar a uma página" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Link2 />
      </button>
      {open && (
        <Floating anchor={ref} onClose={() => setOpen(false)} label={`Página de ${value}`} wide>
          <CapPage label={value} to={to} onChange={(x) => onOptions(linkOpt(options, value, x))} />
        </Floating>
      )}
    </span>
  )
}

/** Arquivo guardado como “endereço|nome”. */
const fileName = (v: string) => v.split('|').slice(1).join('|') || v.trim()
function FileCell({ value, label, onChange }: { value: string; label: string; onChange: (v: string) => void }) {
  const [busy, setBusy] = useState(false)
  const url = useFileUrl(value ? value.split('|')[0] : null)
  if (value)
    return (
      <span className="ntb-val">
        <a href={url ?? undefined} target="_blank" rel="noreferrer" className="ntb-file" aria-label={`${label}: abrir ${fileName(value)}`}>
          <Paperclip aria-hidden /> {fileName(value)}
        </a>
        <button type="button" className="ntb-icon" aria-label={`${label}: tirar o arquivo`} onClick={() => onChange('')}>
          <X />
        </button>
      </span>
    )
  return (
    <label className="ntb-file is-empty">
      <Paperclip aria-hidden /> {busy ? 'Enviando…' : 'Pôr arquivo'}
      <input
        type="file"
        className="sr-only"
        accept="image/*,video/*,application/pdf"
        aria-label={label}
        disabled={busy}
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          setBusy(true)
          try {
            onChange(`${(await uploadFile(f, 'estudos')).ref}|${f.name.replace(/\|/g, ' ').slice(0, 120)}`)
          } catch (err) {
            toast({ message: err instanceof MediaError ? err.message : 'Não deu para enviar o arquivo.' })
          } finally {
            setBusy(false)
          }
        }}
      />
    </label>
  )
}

function Cell({ type, value, label, onChange }: { type: NoteColType; value: string; label: string; onChange: (v: string) => void }) {
  if (type === 'caixa') return <input type="checkbox" className="ntb-check" checked={!!value} aria-label={label} onChange={(e) => onChange(e.target.checked ? '1' : '')} />
  if (type === 'data') return <input type="date" className="ntb-in" value={/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''} aria-label={label} onChange={(e) => onChange(e.target.value)} />
  return <input className={cn('ntb-in', type === 'numero' && 'is-num')} inputMode={type === 'numero' ? 'decimal' : undefined} value={value} aria-label={label} onChange={(e) => onChange(e.target.value)} />
}

/**
 * Célula de cápsula, como no Notion (pedido de 21/12): tocar abre as opções para escolher ou criar;
 * passar o mouse numa opção mostra um lápis pequeno para mudar o nome e a cor (com o círculo de qualquer cor) ou apagar.
 */
function CapsuleCell({ type, value, options, label, onChange, onOptions }: { type: NoteColType; value: string; options: NoteOpt[]; label: string; onChange: (v: string) => void; onOptions?: (next: NoteOpt[], rename?: { from: string; to: string | null }) => void }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<number | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const many = type === 'multi'
  const caps = capsOf(type, value)
  const has = (l: string) => caps.some((x) => x.toLowerCase() === l.toLowerCase())
  const colorOf = (l: string) => options.find((o) => o.l.toLowerCase() === l.toLowerCase())?.c ?? tagColor(l)
  // nos livros de Espiritualidade, a cápsula com página abre a página (29/12)
  const links = useContext(CapLinksContext)
  const linked = links ? caps.flatMap((l) => ((p) => (p ? [{ l, ...p }] : []))(links.resolve(l, label, options.find((o) => o.l.toLowerCase() === l.toLowerCase())?.to))) : []
  // na própria janelinha da célula: a página da cápsula escolhida
  const [link, setLink] = useState('')
  const linkOf = caps.find((l) => l === link) ?? caps[0]
  const [dragOpt, setDragOpt] = useState<number | null>(null)
  const moveOpt = (from: number, to: number) => {
    if (from === to || to < 0 || to >= options.length) return
    const next = [...options]
    next.splice(to, 0, ...next.splice(from, 1))
    onOptions?.(next)
  }
  const found = options.filter((o) => !q.trim() || o.l.toLowerCase().includes(q.trim().toLowerCase()))
  const exact = options.some((o) => o.l.toLowerCase() === q.trim().toLowerCase())
  const pick = (l: string) => {
    if (many && l) {
      onChange((has(l) ? caps.filter((x) => x.toLowerCase() !== l.toLowerCase()) : [...caps, l.replace(/;/g, ',')]).join('; '))
      setQ('')
      return
    }
    onChange(l)
    setOpen(false)
    setQ('')
  }
  const create = () => {
    const l = q.trim().slice(0, 80)
    if (!l) return
    if (!exact && !onOptions) return
    if (!exact) onOptions?.([...options, { l, c: tagColor(l) }])
    pick(options.find((o) => o.l.toLowerCase() === l.toLowerCase())?.l ?? l)
  }
  const close = () => {
    setOpen(false)
    setEdit(null)
    setQ('')
  }
  return (
    <div ref={ref} className="ntb-capcell">
      {linked.length > 0 ? (
        <div className="ntb-capbtn is-link">
          {caps.map((l) => {
            const page = linked.find((x) => x.l === l)
            const style = { '--t': colorOf(l) } as React.CSSProperties
            return page ? (
              <button key={l} type="button" className="ntb-cap" style={style} title={`Abrir ${page.title}`} aria-label={`Abrir ${page.title}`} onClick={() => links!.open(page.id)}>
                {l}
              </button>
            ) : (
              <span key={l} className="ntb-cap" style={style}>
                {l}
              </span>
            )
          })}
          <button type="button" className="ntb-cappen" aria-label={`${label}: ${value.trim()} (tocar para trocar)`} aria-expanded={open} onClick={() => setOpen(!open)}>
            <Pencil aria-hidden />
          </button>
        </div>
      ) : (
        <button type="button" className="ntb-capbtn" aria-label={`${label}: ${value.trim() || 'vazio'} (tocar para trocar)`} aria-expanded={open} onClick={() => setOpen(!open)}>
          {caps.length ? (
            caps.map((l) => (
              <span key={l} className="ntb-cap" style={{ '--t': colorOf(l) } as React.CSSProperties}>
                {l}
              </span>
            ))
          ) : (
            <span className="ntb-cap-empty">Escolher</span>
          )}
        </button>
      )}
      {open && (
        <Floating anchor={ref} onClose={close} label={`Opções de ${label}`} wide>
          {edit !== null && options[edit] ? (
            <OptEditor
              group={label}
              opt={options[edit]}
              onBack={() => setEdit(null)}
              onSave={(o) => {
                const old = options[edit]!
                onOptions?.(
                  options.map((x, i) => (i === edit ? o : x)),
                  old.l !== o.l ? { from: old.l, to: o.l } : undefined,
                )
              }}
              onDelete={() => {
                const old = options[edit]!
                onOptions?.(
                  options.filter((_, i) => i !== edit),
                  { from: old.l, to: null },
                )
                setEdit(null)
              }}
            />
          ) : (
            <>
              <input
                className="ntb-capq"
                autoFocus
                placeholder={onOptions ? 'Procure ou crie uma opção' : 'Procurar'}
                aria-label={onOptions ? 'Procurar ou criar uma opção' : 'Procurar uma opção'}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return
                  e.preventDefault()
                  if (found.length === 1 && q.trim()) pick(found[0]!.l)
                  else create()
                }}
              />
              <div className="ntb-opts" role="listbox" aria-label="Opções">
                {found.map((o) => {
                  const i = options.indexOf(o)
                  return (
                    <div key={o.l} className={cn('ntb-opt', dragOpt === i && 'is-drag')} onDragOver={(e) => dragOpt != null && e.preventDefault()} onDrop={(e) => (e.preventDefault(), dragOpt != null && moveOpt(dragOpt, i), setDragOpt(null))}>
                      {onOptions && (
                        <button
                          type="button"
                          className="ntb-opt-grip"
                          draggable
                          aria-label={`Mudar a ordem: ${o.l} (setas para cima e para baixo)`}
                          title="Arraste para mudar a ordem"
                          onDragStart={() => setDragOpt(i)}
                          onDragEnd={() => setDragOpt(null)}
                          onKeyDown={(e) => {
                            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
                            e.preventDefault()
                            moveOpt(i, i + (e.key === 'ArrowUp' ? -1 : 1))
                          }}
                        >
                          <GripVertical />
                        </button>
                      )}
                      <button type="button" role="option" aria-selected={has(o.l)} className="ntb-opt-pick" onClick={() => pick(o.l)}>
                        <span className="ntb-cap" style={{ '--t': o.c } as React.CSSProperties}>
                          {o.l}
                        </span>
                      </button>
                      {onOptions && (
                        <button type="button" className="ntb-opt-pen" aria-label={`Editar a opção ${o.l}`} title="Nome, cor e excluir" onClick={() => setEdit(i)}>
                          <MoreHorizontal />
                        </button>
                      )}
                    </div>
                  )
                })}
                {onOptions && q.trim() && !exact && (
                  <button type="button" className="ntb-opt-new" onClick={create}>
                    Criar <span className="ntb-cap" style={{ '--t': tagColor(q) } as React.CSSProperties}>{q.trim()}</span>
                  </button>
                )}
                {!found.length && !q.trim() && <p className="ntb-none">{onOptions ? 'Escreva para criar a primeira opção.' : 'Nada para escolher ainda.'}</p>}
              </div>
              {links && onOptions && linkOf && (
                <div className="ntb-cellcap">
                  {caps.length > 1 && (
                    <div className="ntb-cellcaps" role="group" aria-label="Qual cápsula ligar">
                      {caps.map((l) => (
                        <button key={l} type="button" className="ntb-cap" aria-pressed={l === linkOf} style={{ '--t': colorOf(l) } as React.CSSProperties} onClick={() => setLink(l)}>
                          {l}
                        </button>
                      ))}
                    </div>
                  )}
                  <CapPage key={linkOf} name={linkOf} label={linkOf} group={label} to={options.find((o) => o.l.toLowerCase() === linkOf.toLowerCase())?.to} onChange={(to) => onOptions(linkOpt(options, linkOf, to))} />
                </div>
              )}
              {value.trim() && (
                <button type="button" className="ntb-opt-clear" onClick={() => pick('')}>
                  <X aria-hidden /> Deixar vazio
                </button>
              )}
            </>
          )}
        </Floating>
      )}
    </div>
  )
}

function OptEditor({ group, opt, onBack, onSave, onDelete }: { group: string; opt: NoteOpt; onBack: () => void; onSave: (o: NoteOpt) => void; onDelete: () => void }) {
  const [name, setName] = useState(opt.l)
  const saveName = () => name.trim() && name.trim() !== opt.l && onSave({ ...opt, l: name.trim().slice(0, 80) })
  return (
    <div className="ntb-optedit">
      <button type="button" className="ntb-opt-back" onClick={onBack}>
        <ArrowLeft aria-hidden /> Opções
      </button>
      <input
        className="ntb-capq"
        aria-label="Nome da opção"
        value={name}
        autoFocus
        onChange={(e) => setName(e.target.value)}
        onBlur={saveName}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            saveName()
            onBack()
          }
        }}
      />
      <p className="note-menu-k">Cor</p>
      <ColorDots label={`Cor de ${opt.l}`} value={opt.c} colors={OPT_COLORS} onPick={(hex) => hex && onSave({ ...opt, l: name.trim() || opt.l, c: hex })} />
      <CapPage label={opt.l} group={group} to={opt.to} onChange={(to) => onSave({ ...opt, to })} />
      <button type="button" className="ntb-opt-del" onClick={onDelete}>
        <Trash2 aria-hidden /> Apagar a opção
      </button>
    </div>
  )
}

function FilterMenu({ head, cols, grid, optsOf, value, onChange }: { head: string[]; cols: NoteColType[]; grid: string[][]; optsOf: (c: number) => NoteOpt[]; value: { c: number; v: string[] } | null; onChange: (f: { c: number; v: string[] } | null) => void }) {
  const [c, setC] = useState(value?.c ?? Math.max(0, cols.findIndex(isCap)))
  const t = cols[c]!
  // os valores que dá para escolher: as opções (cápsulas) ou o que está escrito nas linhas
  const values: { key: string; name: string; color?: string }[] = []
  if (isCap(t)) for (const o of optsOf(c)) values.push({ key: o.l.toLowerCase(), name: o.l, color: o.c })
  for (const row of grid.slice(1)) {
    for (const k of keysOf(t, row[c] ?? '')) if (!values.some((x) => x.key === k)) values.push({ key: k, name: valueName(t, row[c] ?? '') })
  }
  if (t === 'caixa') for (const k of ['1', '']) if (!values.some((x) => x.key === k)) values.push({ key: k, name: valueName(t, k) })
  const sel = value?.c === c ? value.v : []
  const toggle = (k: string) => {
    const next = sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k]
    onChange(next.length ? { c, v: next } : null)
  }
  return (
    <div className="ntb-filter">
      <label className="ntb-filter-col">
        <span className="note-menu-k">Coluna</span>
        <select value={c} onChange={(e) => setC(Number(e.target.value))} aria-label="Coluna do filtro">
          {head.map((h, i) => (
            <option key={i} value={i}>
              {h.trim() || `Coluna ${i + 1}`}
            </option>
          ))}
        </select>
      </label>
      <p className="note-menu-k">Mostrar só</p>
      <div className="ntb-filter-vals">
        {values.slice(0, 60).map((x) => (
          <label key={x.key} className="ntb-filter-val">
            <input type="checkbox" checked={sel.includes(x.key)} onChange={() => toggle(x.key)} />
            {x.color ? (
              <span className="ntb-cap" style={{ '--t': x.color } as React.CSSProperties}>
                {x.name}
              </span>
            ) : (
              <span>{x.name}</span>
            )}
          </label>
        ))}
      </div>
      {sel.length > 0 && (
        <button type="button" className="ntb-opt-clear" onClick={() => onChange(null)}>
          <X aria-hidden /> Tirar o filtro
        </button>
      )}
    </div>
  )
}

/** Um menu solto por cima da página (fora da rolagem da tabela), embaixo do que foi tocado. */
export function Floating({ anchor, onClose, label, wide, children }: { anchor: React.RefObject<HTMLElement | null>; onClose: () => void; label: string; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  useLayoutEffect(() => {
    const place = () => {
      const r = anchor.current?.getBoundingClientRect()
      if (!r) return
      const w = ref.current?.offsetWidth ?? 240
      const h = ref.current?.offsetHeight ?? 200
      const below = r.bottom + 4 + h < window.innerHeight || r.top < h
      setPos({ left: Math.max(8, Math.min(window.innerWidth - w - 8, r.left)), top: below ? r.bottom + 4 : r.top - h - 4 })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [anchor])
  useEffect(() => {
    const off = (e: MouseEvent) => {
      const t = e.target as Node
      if (ref.current?.contains(t) || anchor.current?.contains(t)) return
      onClose()
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('mousedown', off)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', off)
      document.removeEventListener('keydown', esc)
    }
  }, [onClose, anchor])
  return createPortal(
    <div ref={ref} className={cn('note-menu ntb-float', wide && 'is-wide')} role="dialog" aria-label={label} style={{ left: pos?.left ?? -9999, top: pos?.top ?? 0 }}>
      {children}
    </div>,
    document.body,
  )
}

/** A mesma etiqueta tem sempre a mesma cor (até ela escolher outra). */
const OPT_COLORS = [['#8a8698', 'Cinza'], ['#9a6a4a', 'Marrom'], ['#c0642c', 'Laranja'], ['#b8901a', 'Amarelo'], ['#3f8f5a', 'Verde'], ['#4778d0', 'Azul'], ['#7a4fa0', 'Roxo'], ['#c2577f', 'Rosa'], ['#c0433a', 'Vermelho']] as const
const TAG_COLORS = ['#7a4fa0', '#3f8f5a', '#c0642c', '#4778d0', '#c2577f', '#a07a1b', '#5f6f86']
function tagColor(v: string) {
  let h = 0
  for (const ch of v.trim().toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return TAG_COLORS[h % TAG_COLORS.length]!
}

function ColMenu({ type, first, last, only, onType, onSort, onLeft, onRight, onDelete, onFilter, onGroup }: { type: NoteColType; first: boolean; last: boolean; only: boolean; onType: (t: NoteColType) => void; onSort: () => void; onLeft: () => void; onRight: () => void; onDelete: () => void; onFilter: () => void; onGroup: () => void }) {
  return (
    <div role="menu" aria-label="Opções da coluna">
      <p className="note-menu-k">Tipo da coluna</p>
      {NOTE_COL_TYPES.map((t) => (
        <button key={t} type="button" role="menuitemradio" aria-checked={t === type} className={cn('note-menu-opt', t === type && 'is-on')} onClick={() => onType(t)}>
          <b>{COL_TYPE_LABELS[t]}</b>
        </button>
      ))}
      <button type="button" role="menuitem" className="note-menu-opt is-icon" onClick={onFilter}>
        <b>
          <Filter aria-hidden /> Filtrar
        </b>
      </button>
      <button type="button" role="menuitem" className="note-menu-opt is-icon" onClick={onGroup}>
        <b>
          <ListTree aria-hidden /> Agrupar por esta coluna
        </b>
      </button>
      <div className="note-menu-row is-foot">
        <button type="button" role="menuitem" className="note-menu-icon" aria-label="Ordenar as linhas por esta coluna" title="Ordenar por esta coluna" onClick={onSort}>
          <ArrowDownAZ />
        </button>
        <button type="button" role="menuitem" className="note-menu-icon" aria-label="Mover a coluna para a esquerda" title="Para a esquerda" disabled={first} onClick={onLeft}>
          <ArrowLeft />
        </button>
        <button type="button" role="menuitem" className="note-menu-icon" aria-label="Mover a coluna para a direita" title="Para a direita" disabled={last} onClick={onRight}>
          <ArrowRight />
        </button>
        <button type="button" role="menuitem" className="note-menu-icon" aria-label="Apagar a coluna" title="Apagar a coluna" disabled={only} onClick={onDelete}>
          <Trash2 />
        </button>
      </div>
    </div>
  )
}
