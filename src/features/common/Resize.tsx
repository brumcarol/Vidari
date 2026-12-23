import { useCallback, useState, type CSSProperties } from 'react'
import { cn } from '@/lib/cn'

/**
 * Arrastar para mudar a largura (21/12): ela pediu para poder alargar e estreitar as páginas, os painéis e a árvore,
 * como na Claude. A largura fica guardada no aparelho (por `key`); dois cliques na alça voltam ao tamanho de sempre.
 */
export function useStoredSize(key: string, def: number, min: number, max: number) {
  const store = `vidari:largura:${key}`
  const [size, setSizeRaw] = useState<number>(() => {
    if (typeof localStorage === 'undefined') return def
    const v = Number(localStorage.getItem(store))
    return Number.isFinite(v) && v >= min && v <= max ? v : def
  })
  const setSize = useCallback(
    (v: number) => {
      const n = Math.round(Math.min(max, Math.max(min, v)))
      setSizeRaw(n)
      try {
        if (n === def) localStorage.removeItem(store)
        else localStorage.setItem(store, String(n))
      } catch {
        /* sem espaço no aparelho: só não guarda */
      }
    },
    [store, min, max, def],
  )
  return { size, setSize, reset: () => setSize(def), min, max }
}

/**
 * A alça de arrastar (uma barrinha vertical na beirada). `factor` 2 serve para o que fica no meio da tela
 * (a página centralizada cresce para os dois lados); `side` 'left' para a alça na beirada esquerda.
 */
export function ResizeHandle({ label, size, setSize, reset, min, max, factor = 1, side = 'right', limit, className, style }: { label: string; size: number; setSize: (v: number) => void; reset: () => void; min: number; max: number; factor?: number; side?: 'left' | 'right'; /** o que cabe na tela agora: arrastar começa e termina no que se vê */ limit?: () => number; className?: string; style?: CSSProperties }) {
  const [active, setActive] = useState(false)
  const dir = side === 'right' ? 1 : -1
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={size}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      title={`${label} (arraste; dois cliques voltam ao tamanho de sempre)`}
      className={cn('rs-handle', side === 'left' && 'is-left', active && 'is-active', className)}
      style={style}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        const start = e.clientX
        const room = limit?.() ?? max
        const from = Math.min(size, room)
        const el = e.currentTarget
        el.setPointerCapture(e.pointerId)
        setActive(true)
        const move = (ev: PointerEvent) => setSize(Math.min(room, from + (ev.clientX - start) * factor * dir))
        const up = () => {
          setActive(false)
          el.removeEventListener('pointermove', move)
          el.removeEventListener('pointerup', up)
          el.removeEventListener('pointercancel', up)
        }
        el.addEventListener('pointermove', move)
        el.addEventListener('pointerup', up)
        el.addEventListener('pointercancel', up)
      }}
      onDoubleClick={reset}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 64 : 16
        const next = e.key === 'ArrowRight' ? size + step * dir : e.key === 'ArrowLeft' ? size - step * dir : e.key === 'Home' || e.key === 'Enter' ? null : undefined
        if (next === undefined) return
        e.preventDefault()
        if (next === null) reset()
        else setSize(next)
      }}
    />
  )
}
