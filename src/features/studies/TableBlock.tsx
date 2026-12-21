import { useEffect, useRef, useState } from 'react'
import { ArrowDownAZ, ArrowLeft, ArrowRight, GripVertical, MoreHorizontal, Plus, Trash2 } from 'lucide-react'
import { NOTE_COL_TYPES, type NoteBlock, type NoteColType } from '@/domain/entities'
import { cn } from '@/lib/cn'

export const COL_TYPE_LABELS: Record<NoteColType, string> = { texto: 'Texto', numero: 'Número', data: 'Data', caixa: 'Caixinha', etiqueta: 'Etiqueta' }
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

/** A tabela do caderno: cabeçalho, linhas, tipos de coluna, ordenar, arrastar linhas, incluir e tirar linha ou coluna. */
export function TableBlock({ block, onPatch }: { block: NoteBlock; onPatch: (p: Partial<NoteBlock>) => void }) {
  const rows = block.rows?.length ? block.rows : [['Coluna 1'], ['']]
  const width = Math.max(1, ...rows.map((r) => r.length))
  const cols: NoteColType[] = Array.from({ length: width }, (_, i) => block.cols?.[i] ?? 'texto')
  const grid = rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ''))
  const [colMenu, setColMenu] = useState<number | null>(null)
  const [drag, setDrag] = useState<{ from: number; over: number | null } | null>(null)

  const set = (next: string[][], nextCols: NoteColType[] = cols) => onPatch({ rows: next, cols: nextCols })
  const cell = (r: number, c: number, v: string) => set(grid.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v.slice(0, 2000) : x)) : row)))
  const addRow = () => grid.length < MAX_ROWS + 1 && set([...grid, Array(width).fill('')])
  const addCol = () => width < MAX_COLS && set(grid.map((row, i) => [...row, i === 0 ? `Coluna ${width + 1}` : '']), [...cols, 'texto'])
  const delRow = (r: number) => set(grid.filter((_, i) => i !== r))
  const delCol = (c: number) => width > 1 && set(grid.map((row) => row.filter((_, j) => j !== c)), cols.filter((_, j) => j !== c))
  const moveCol = (c: number, d: -1 | 1) => {
    const t = c + d
    if (t < 0 || t >= width) return
    const sw = <T,>(a: T[]) => a.map((x, j) => (j === c ? a[t]! : j === t ? a[c]! : x))
    set(grid.map(sw), sw(cols))
  }
  const moveRow = (from: number, to: number) => {
    if (from === to || from < 1 || to < 1) return
    const next = [...grid]
    const [r] = next.splice(from, 1)
    next.splice(to, 0, r!)
    set(next)
  }
  const head = grid[0]!

  return (
    <div className="ntb-wrap">
      <div className="ntb-scroll">
        <table className="ntb">
          <thead>
            <tr>
              <th className="ntb-grip-h" aria-hidden />
              {head.map((h, c) => (
                <th key={c} className={`is-${cols[c]}`}>
                  <div className="ntb-head">
                    <input className="ntb-in ntb-in-head" value={h} aria-label={`Nome da coluna ${c + 1}`} onChange={(e) => cell(0, c, e.target.value)} />
                    <button type="button" className="ntb-icon" aria-label={`Opções da coluna ${h || c + 1}`} aria-expanded={colMenu === c} onClick={() => setColMenu(colMenu === c ? null : c)}>
                      <MoreHorizontal />
                    </button>
                  </div>
                  {colMenu === c && (
                    <ColMenu
                      type={cols[c]!}
                      first={c === 0}
                      last={c === width - 1}
                      only={width === 1}
                      onClose={() => setColMenu(null)}
                      onType={(t) => set(grid, cols.map((x, j) => (j === c ? t : x)))}
                      onSort={() => set(sortRows(grid, c, cols[c]!))}
                      onLeft={() => moveCol(c, -1)}
                      onRight={() => moveCol(c, 1)}
                      onDelete={() => delCol(c)}
                    />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.slice(1).map((row, k) => {
              const r = k + 1
              return (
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
                      <Cell type={cols[c]!} value={v} label={`${head[c] || `Coluna ${c + 1}`}, linha ${r}`} onChange={(x) => cell(r, c, x)} />
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="ntb-foot">
        <button type="button" className="ntb-add" onClick={addRow} disabled={grid.length > MAX_ROWS}>
          <Plus aria-hidden /> linha
        </button>
        <button type="button" className="ntb-add" onClick={addCol} disabled={width >= MAX_COLS}>
          <Plus aria-hidden /> coluna
        </button>
      </div>
    </div>
  )
}

function Cell({ type, value, label, onChange }: { type: NoteColType; value: string; label: string; onChange: (v: string) => void }) {
  if (type === 'caixa') return <input type="checkbox" className="ntb-check" checked={!!value} aria-label={label} onChange={(e) => onChange(e.target.checked ? '1' : '')} />
  if (type === 'data') return <input type="date" className="ntb-in" value={/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''} aria-label={label} onChange={(e) => onChange(e.target.value)} />
  if (type === 'etiqueta')
    return (
      <span className={cn('ntb-tag', value.trim() && 'is-on')} style={value.trim() ? ({ '--t': tagColor(value) } as React.CSSProperties) : undefined}>
        <input className="ntb-in" value={value} aria-label={label} onChange={(e) => onChange(e.target.value)} size={Math.max(4, value.length)} />
      </span>
    )
  return <input className={cn('ntb-in', type === 'numero' && 'is-num')} inputMode={type === 'numero' ? 'decimal' : undefined} value={value} aria-label={label} onChange={(e) => onChange(e.target.value)} />
}

/** A mesma etiqueta tem sempre a mesma cor. */
const TAG_COLORS = ['#7a4fa0', '#3f8f5a', '#c0642c', '#4778d0', '#c2577f', '#a07a1b', '#5f6f86']
function tagColor(v: string) {
  let h = 0
  for (const ch of v.trim().toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return TAG_COLORS[h % TAG_COLORS.length]
}

function ColMenu({ type, first, last, only, onClose, onType, onSort, onLeft, onRight, onDelete }: { type: NoteColType; first: boolean; last: boolean; only: boolean; onClose: () => void; onType: (t: NoteColType) => void; onSort: () => void; onLeft: () => void; onRight: () => void; onDelete: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const off = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && !(e.target as HTMLElement).closest?.('.ntb-icon') && onClose()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('mousedown', off)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', off)
      document.removeEventListener('keydown', esc)
    }
  }, [onClose])
  const act = (f: () => void) => () => (f(), onClose())
  return (
    <div ref={ref} className="note-menu ntb-menu" role="menu" aria-label="Opções da coluna">
      <p className="note-menu-k">Tipo da coluna</p>
      {NOTE_COL_TYPES.map((t) => (
        <button key={t} type="button" role="menuitemradio" aria-checked={t === type} className={cn('note-menu-opt', t === type && 'is-on')} onClick={act(() => onType(t))}>
          <b>{COL_TYPE_LABELS[t]}</b>
        </button>
      ))}
      <div className="note-menu-row">
        <button type="button" role="menuitem" className="note-menu-icon" aria-label="Ordenar as linhas por esta coluna" title="Ordenar por esta coluna" onClick={act(onSort)}>
          <ArrowDownAZ />
        </button>
        <button type="button" role="menuitem" className="note-menu-icon" aria-label="Mover a coluna para a esquerda" title="Para a esquerda" disabled={first} onClick={act(onLeft)}>
          <ArrowLeft />
        </button>
        <button type="button" role="menuitem" className="note-menu-icon" aria-label="Mover a coluna para a direita" title="Para a direita" disabled={last} onClick={act(onRight)}>
          <ArrowRight />
        </button>
        <button type="button" role="menuitem" className="note-menu-icon" aria-label="Apagar a coluna" title="Apagar a coluna" disabled={only} onClick={act(onDelete)}>
          <Trash2 />
        </button>
      </div>
    </div>
  )
}
