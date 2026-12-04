import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { ChevronDown, ChevronUp, GripVertical, MoreHorizontal } from 'lucide-react'
import { Card } from '@/design-system/components'
import { iconOf, pageIconColor, useGlobalTokens } from '@/design-system/theme/decor'
import { cn } from '@/lib/cn'
import { blockById, pageOfBlock } from './registry'
import { BLOCK_WIDTHS, type BlockH, type BlockPlace, type BlockW } from './prefs'
import { BigNumber } from './pageBlocks'
import type { Counter } from './counters'
import type { DashState } from './useDashboard'
import { BlockOptions } from './BlockOptions'

/** Colunas da grade (6 no computador e no tablet; 2 no celular). Largura 1 = 2 colunas, 1½ = 3, 2 = 4, 3 = 6.
 * No celular todos ocupam a largura toda, a não ser na "Arrumação própria no celular" (aí 1 = meia largura). */
const span = (w: BlockW) => Math.round(w * 2)
const phoneSpan = (w: BlockW) => (w >= 1.5 ? 2 : 1)
/** Cada altura são 11 linhas de 1rem (a folga entre os blocos fica dentro da célula). */
const ROWS = 11
export const widthLabel = (w: BlockW) => (w === 1.5 ? '1½' : String(w))

type Drag = { kind: 'move'; id: string } | { kind: 'size'; id: string; axis: 'x' | 'y' | 'xy'; x: number; y: number; w0: number; h0: number; colW: number; cols: number }

/** A grade da página principal. Com `editing`, cada bloco ganha a alça de mover, as bordas de aumentar e o ⋯. */
export function DashGrid({ dash, editing, counters }: { dash: DashState; editing: boolean; counters: Map<string, Counter> }) {
  const { blocks, setBlocks, prefs, phone, phoneMode } = dash
  const [draft, setDraft] = useState<BlockPlace[] | null>(null)
  const [options, setOptions] = useState<string | null>(null)
  const drag = useRef<Drag | null>(null)
  const grid = useRef<HTMLDivElement>(null)
  const list = draft ?? blocks
  const live = useRef(list)
  live.current = list

  useEffect(() => {
    if (!editing) setDraft(null)
  }, [editing])

  // arrastar: mexe no rascunho e só grava quando solta
  useEffect(() => {
    const move = (e: globalThis.PointerEvent) => {
      const d = drag.current
      if (!d) return
      const cur = live.current
      if (d.kind === 'move') {
        const over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-block]')
        const to = over ? cur.findIndex((b) => b.id === over.dataset.block) : -1
        const from = cur.findIndex((b) => b.id === d.id)
        if (to < 0 || to === from) return
        const next = [...cur]
        const [it] = next.splice(from, 1)
        next.splice(to, 0, it!)
        setDraft(next)
        return
      }
      const b = cur.find((x) => x.id === d.id)
      if (!b) return
      let { w, h } = b
      if (d.axis !== 'y') {
        const cells = Math.round((d.w0 + e.clientX - d.x) / d.colW)
        w = d.cols === 2 ? (cells >= 2 ? 3 : 1) : BLOCK_WIDTHS.reduce((a, c) => (Math.abs(span(c) - cells) < Math.abs(span(a) - cells) ? c : a))
      }
      if (d.axis !== 'x') h = Math.max(1, Math.min(3, Math.round((d.h0 + e.clientY - d.y) / (parseFloat(getComputedStyle(document.documentElement).fontSize) * ROWS)))) as BlockH
      if (w !== b.w || h !== b.h) setDraft(cur.map((x) => (x.id === b.id ? { ...x, w, h } : x)))
    }
    const up = () => {
      if (!drag.current) return
      drag.current = null
      document.body.classList.remove('is-dragging')
      if (live.current !== blocks) setBlocks(live.current)
      setDraft(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [blocks, setBlocks])

  const startMove = (e: PointerEvent, id: string) => {
    e.preventDefault()
    drag.current = { kind: 'move', id }
    document.body.classList.add('is-dragging')
    setDraft(blocks)
  }
  const startSize = (e: PointerEvent, b: BlockPlace, axis: 'x' | 'y' | 'xy') => {
    e.preventDefault()
    const cell = (e.currentTarget as HTMLElement).closest<HTMLElement>('[data-block]')!
    const g = grid.current!
    const cols = phone ? 2 : 6
    const gap = parseFloat(getComputedStyle(g).columnGap) || 0
    drag.current = { kind: 'size', id: b.id, axis, x: e.clientX, y: e.clientY, w0: cell.offsetWidth + gap, h0: cell.offsetHeight, colW: (g.clientWidth + gap) / cols, cols }
    document.body.classList.add('is-dragging')
    setDraft(blocks)
  }
  // teclado: setas na alça mudam a ordem; nas bordas, a largura e a altura
  const keyMove = (e: KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0
    const j = i + d
    if (!d || j < 0 || j >= blocks.length) return
    e.preventDefault()
    const next = [...blocks]
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    setBlocks(next)
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-block="${blocks[i]!.id}"] .dash-move`)?.focus())
  }
  const keySize = (e: KeyboardEvent, b: BlockPlace, axis: 'x' | 'y') => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    e.preventDefault()
    if (axis === 'x') {
      const ws = phone ? ([1, 3] as BlockW[]) : [...BLOCK_WIDTHS]
      const i = Math.max(0, ws.findIndex((w) => w >= b.w))
      const w = ws[(i + d + ws.length) % ws.length]!
      dash.patchBlock(b.id, { w })
    } else dash.patchBlock(b.id, { h: ((((b.h - 1 + d) % 3) + 3) % 3) + 1 as BlockH })
  }

  return (
    <>
      <div ref={grid} className={cn('dash-grid', editing && 'is-editing', prefs.doneMode === 'somem' && 'done-vanish')}>
        {list.map((b, i) => (
          <Cell key={b.id} b={b} i={i} editing={editing} counters={counters} phone={phone} phoneOwn={phoneMode} onCollapse={() => dash.patchBlock(b.id, { collapsed: !b.collapsed })} onMove={startMove} onSize={startSize} onKeyMove={keyMove} onKeySize={keySize} onOptions={() => setOptions(b.id)} dragging={drag.current?.id === b.id} />
        ))}
      </div>
      <BlockOptions dash={dash} id={options} counters={counters} onClose={() => setOptions(null)} />
    </>
  )
}

function Cell({ b, i, editing, counters, phone, phoneOwn, onCollapse, onMove, onSize, onKeyMove, onKeySize, onOptions, dragging }: {
  b: BlockPlace
  i: number
  editing: boolean
  counters: Map<string, Counter>
  phone: boolean
  phoneOwn: boolean
  onCollapse: () => void
  onMove: (e: PointerEvent, id: string) => void
  onSize: (e: PointerEvent, b: BlockPlace, axis: 'x' | 'y' | 'xy') => void
  onKeyMove: (e: KeyboardEvent, i: number) => void
  onKeySize: (e: KeyboardEvent, b: BlockPlace, axis: 'x' | 'y') => void
  onOptions: () => void
  dragging: boolean
}) {
  const tokens = useGlobalTokens()
  const def = blockById(b.id)!
  const page = pageOfBlock(def)
  const color = page ? pageIconColor(page, tokens) : 'var(--v-brand)'
  const C = def.component
  const counter = counters.get(b.id)
  const tint = b.tint === 'pagina' ? color : b.tint
  const style = { '--span': span(b.w), '--span-p': phoneOwn ? phoneSpan(b.w) : 2, '--rows': b.collapsed ? 4 : b.h * ROWS, ...(tint ? { '--tint': tint } : {}) } as CSSProperties
  return (
    <div className={cn('dash-cell', b.collapsed && 'is-collapsed', dragging && 'is-drag', tint && 'has-tint')} data-block={b.id} style={style}>
      {b.mode === 'numero' && counter && !def.id.startsWith('page:') ? (
        <Card icon={page ? iconOf(page, tokens) : undefined} title={def.label} action={page ? { label: 'Abrir', to: page.path } : undefined}>
          <BigNumber value={counter.count} unit={counter.unit} color={color} />
        </Card>
      ) : (
        <C mode={b.mode} />
      )}
      {!editing && (
        <button type="button" className="dash-collapse" aria-expanded={!b.collapsed} aria-label={b.collapsed ? `Abrir o bloco ${def.label}` : `Recolher o bloco ${def.label}`} onClick={onCollapse}>
          {b.collapsed ? <ChevronDown /> : <ChevronUp />}
        </button>
      )}
      {editing && (
        <div className="dash-edit">
          <span className="dash-tools">
            <span className="dash-size" aria-hidden>
              {widthLabel(phone ? (phoneOwn && b.w < 1.5 ? 1 : 3) : b.w)} × {b.h}
            </span>
            <button type="button" className="dash-tool" aria-label={`Opções do bloco ${def.label}`} onClick={onOptions}>
              <MoreHorizontal />
            </button>
            <button type="button" className="dash-tool dash-move" aria-label={`Mover ${def.label} (setas mudam a ordem)`} onPointerDown={(e) => onMove(e, b.id)} onKeyDown={(e) => onKeyMove(e, i)}>
              <GripVertical />
            </button>
          </span>
          {/* no celular sem arrumação própria todos têm a largura toda: só a altura muda */}
          {(!phone || phoneOwn) && <button type="button" className="dash-rx" aria-label={`Largura de ${def.label}: ${widthLabel(b.w)}`} onPointerDown={(e) => onSize(e, b, 'x')} onKeyDown={(e) => onKeySize(e, b, 'x')} />}
          <button type="button" className="dash-ry" aria-label={`Altura de ${def.label}: ${b.h}`} onPointerDown={(e) => onSize(e, b, 'y')} onKeyDown={(e) => onKeySize(e, b, 'y')} />
          {(!phone || phoneOwn) && <span className="dash-rxy" aria-hidden onPointerDown={(e) => onSize(e, b, 'xy')} />}
        </div>
      )}
    </div>
  )
}
