import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { GripVertical, MoreHorizontal } from 'lucide-react'
import { Card } from '@/design-system/components'
import { iconOf, pageIconColor, useGlobalTokens } from '@/design-system/theme/decor'
import { cn } from '@/lib/cn'
import { blockById, pageOfBlock } from './registry'
import { H_MIN, W_MAX, W_MIN, W_STEP, type BlockPlace, type BlockW } from './prefs'
import { BigNumber } from './pageBlocks'
import type { Counter } from './counters'
import type { DashState } from './useDashboard'
import { BlockOptions } from './BlockOptions'

/** Colunas da grade (12 no computador e no tablet; 2 no celular). Largura 1 = 4 colunas, 1½ = 6, 3 = 12 (passos de ¼ = 1 coluna).
 * No celular todos ocupam a largura toda, a não ser na "Arrumação própria no celular" (aí 1 = meia largura). */
const COLS = 12
const span = (w: BlockW) => Math.max(2, Math.min(COLS, Math.round(w * 4)))
const phoneSpan = (w: BlockW) => (w >= 1.5 ? 2 : 1)
/** Cada "andar" de altura são 11 linhas de 1rem (a folga entre os blocos fica dentro da célula); a altura vai de linha em linha. */
const ROWS = 11
const rowsOf = (h: number) => Math.max(4, Math.round(h * ROWS))
const FRAC: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' }
/** 1.5 → "1½", 0.75 → "¾", 2.25 → "2¼". */
export const widthLabel = (w: BlockW) => {
  const whole = Math.floor(w)
  const frac = FRAC[String(Math.round((w - whole) * 4) / 4)] ?? ''
  return `${whole || !frac ? whole : ''}${frac}`
}
/** 0 = a altura do conteúdo */
export const heightLabel = (h: number) => (h ? String(Math.round(h * 10) / 10).replace('.', ',') : 'a do conteúdo')

type Drag = { kind: 'move'; id: string } | { kind: 'size'; id: string; axis: 'x' | 'y' | 'xy'; x: number; y: number; w0: number; h0: number; colW: number; cols: number }

/** A grade da página principal. Com `editing`, cada bloco ganha a alça de mover, as bordas de aumentar e o ⋯. */
export function DashGrid({ dash, editing, counters }: { dash: DashState; editing: boolean; counters: Map<string, Counter> }) {
  const { blocks, setBlocks, phone, phoneMode } = dash
  const [draft, setDraft] = useState<BlockPlace[] | null>(null)
  const [options, setOptions] = useState<string | null>(null)
  const drag = useRef<Drag | null>(null)
  const grid = useRef<HTMLDivElement>(null)
  // ao abrir, o que já estava feito some sem animar; depois, o que for marcado some com a animação
  const [fresh, setFresh] = useState(true)
  useEffect(() => {
    const t = window.setTimeout(() => setFresh(false), 1500)
    return () => window.clearTimeout(t)
  }, [])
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
        w = d.cols === 2 ? (cells >= 2 ? 3 : 1) : Math.max(W_MIN, Math.min(W_MAX, cells * W_STEP))
      }
      if (d.axis !== 'x') {
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
        h = Math.max(4, Math.round((d.h0 + e.clientY - d.y) / rem)) / ROWS
      }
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
    const cols = phone ? 2 : COLS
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
      const w = phone ? (d > 0 ? 3 : 1) : Math.max(W_MIN, Math.min(W_MAX, Math.round((b.w + d * W_STEP) * 4) / 4))
      dash.patchBlock(b.id, { w })
    } else {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      const rows = b.h ? rowsOf(b.h) : Math.round((e.currentTarget as HTMLElement).closest<HTMLElement>('[data-block]')!.offsetHeight / rem)
      dash.patchBlock(b.id, { h: Math.max(H_MIN, (rows + d * 2) / ROWS) })
    }
  }

  return (
    <>
      <div ref={grid} className={cn('dash-grid', editing && 'is-editing', 'done-vanish', fresh && 'is-fresh')}>
        {list.map((b, i) => (
          <Cell key={b.id} b={b} i={i} editing={editing} counters={counters} phone={phone} phoneOwn={phoneMode} onMove={startMove} onSize={startSize} onKeyMove={keyMove} onKeySize={keySize} onOptions={() => setOptions(b.id)} dragging={drag.current?.id === b.id} />
        ))}
      </div>
      <BlockOptions dash={dash} id={options} counters={counters} onClose={() => setOptions(null)} />
    </>
  )
}

/** Bloco com a altura do conteúdo: mede o cartão (que pode chegar depois, quando o código baixa) e devolve em linhas da grade. */
function useAutoRows(on: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const [rows, setRows] = useState(12)
  useEffect(() => {
    const cell = ref.current
    if (!on || !cell) return
    const measure = () => {
      const card = cell.querySelector<HTMLElement>(':scope > .card')
      if (!card) return
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      setRows(Math.max(4, Math.ceil((card.offsetHeight + parseFloat(getComputedStyle(cell).paddingBottom)) / rem)))
    }
    const ro = new ResizeObserver(measure)
    const watch = () => {
      ro.disconnect()
      const card = cell.querySelector(':scope > .card')
      if (card) ro.observe(card)
    }
    const mo = new MutationObserver(watch)
    mo.observe(cell, { childList: true })
    watch()
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }, [on])
  return { ref, rows }
}

function Cell({ b, i, editing, counters, phone, phoneOwn, onMove, onSize, onKeyMove, onKeySize, onOptions, dragging }: {
  b: BlockPlace
  i: number
  editing: boolean
  counters: Map<string, Counter>
  phone: boolean
  phoneOwn: boolean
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
  const auto = !b.h
  const { ref, rows } = useAutoRows(auto)
  const style = { '--span': span(b.w), '--span-p': phoneOwn ? phoneSpan(b.w) : 2, '--rows': auto ? rows : rowsOf(b.h), ...(tint ? { '--tint': tint } : {}) } as CSSProperties
  return (
    <div ref={ref} className={cn('dash-cell', auto && 'is-auto-h', dragging && 'is-drag', tint && 'has-tint')} data-block={b.id} style={style}>
      {b.mode === 'numero' && counter && !def.id.startsWith('page:') ? (
        <Card icon={page ? iconOf(page, tokens) : undefined} title={def.label} action={page ? { label: 'Abrir', to: page.path } : undefined}>
          <BigNumber value={counter.count} unit={counter.unit} color={color} />
        </Card>
      ) : (
        <C mode={b.mode} />
      )}
      {editing && (
        <div className="dash-edit">
          <span className="dash-tools">
            <span className="dash-size" aria-hidden>
              {widthLabel(phone ? (phoneOwn && b.w < 1.5 ? 1 : 3) : b.w)} × {heightLabel(b.h)}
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
          <button type="button" className="dash-ry" aria-label={`Altura de ${def.label}: ${heightLabel(b.h)}`} onPointerDown={(e) => onSize(e, b, 'y')} onKeyDown={(e) => onKeySize(e, b, 'y')} />
          {(!phone || phoneOwn) && <span className="dash-rxy" aria-hidden onPointerDown={(e) => onSize(e, b, 'xy')} />}
        </div>
      )}
    </div>
  )
}
