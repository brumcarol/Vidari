import { useEffect, useLayoutEffect, useState } from 'react'
import { ChevronDown, ChevronUp, Feather, GripHorizontal, Music, Sparkles, Wallet } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { DOCK_IDS, DOCK_LABEL, dockOrder, dockSpots, type DockId } from '@/domain/dock-order'
import { DragHandle, useDragReorder } from '../common/Reorder'
import { usePreference } from '../prefs/usePreference'

const ICON = { musica: Music, escrever: Sparkles, gasto: Wallet, captura: Feather }
const HOLD = 550
const BUTTONS = '.fab, .floating-candle, .music-pill-main'

/** Põe cada botão do canto no lugar escolhido (29/12) e abre “Ordem dos botões” no pontinho de baixo ou segurando um botão. */
export function DockOrder({ candle }: { /** a vela está à mostra nesta página */ candle: boolean }) {
  const { value, save } = usePreference<{ order: DockId[] }>('botoes-canto', { order: [...DOCK_IDS] })
  const [open, setOpen] = useState(false)
  const order = dockOrder(value.order)
  const key = order.join()
  useLayoutEffect(() => {
    const d = dockSpots(key.split(',') as DockId[], candle)
    const css = document.documentElement.style
    const put = (k: string, v: string) => css.setProperty(`--dk-${k}`, v)
    for (const id of DOCK_IDS) {
      put(id, `${d.spots[id] ?? 0}rem`)
      put(`${id}-r`, `${id === d.top ? '1.625rem 1.625rem' : '0 0'} ${id === d.bottom ? '1.625rem 1.625rem' : '0 0'}`)
      put(`${id}-l`, id === d.top ? 'transparent' : 'var(--v-line)')
    }
    put('base', `${d.base}rem`)
    put('h', `${d.height}rem`)
    put('total', `${d.total}rem`)
    document.documentElement.toggleAttribute('data-dock-candle-in', candle && !d.loose)
  }, [key, candle])
  useEffect(() => {
    let timer = 0
    let held = false
    const on = (e: Event) => (e.target as Element | null)?.closest?.(BUTTONS)
    const down = (e: PointerEvent) => {
      held = false
      window.clearTimeout(timer)
      if (e.button === 0 && on(e)) timer = window.setTimeout(() => ((held = true), setOpen(true)), HOLD)
    }
    const stop = () => window.clearTimeout(timer)
    // quem segurou não abre o botão ao soltar
    const click = (e: MouseEvent) => {
      if (!held || !on(e)) return
      held = false
      e.preventDefault()
      e.stopPropagation()
    }
    const menu = (e: MouseEvent) => {
      if (!on(e)) return
      e.preventDefault()
      stop()
      setOpen(true)
    }
    document.addEventListener('pointerdown', down)
    for (const n of ['pointerup', 'pointercancel', 'scroll'] as const) document.addEventListener(n, stop, true)
    document.addEventListener('click', click, true)
    document.addEventListener('contextmenu', menu)
    return () => {
      stop()
      document.removeEventListener('pointerdown', down)
      for (const n of ['pointerup', 'pointercancel', 'scroll'] as const) document.removeEventListener(n, stop, true)
      document.removeEventListener('click', click, true)
      document.removeEventListener('contextmenu', menu)
    }
  }, [])
  const move = (id: DockId, to: number) => {
    const next = order.filter((x) => x !== id)
    next.splice(Math.max(0, Math.min(next.length, to)), 0, id)
    save({ order: next })
  }
  const drag = useDragReorder(null, order.map((id, position) => ({ id, position })), { onMove: (id, to) => move(id as DockId, to) })
  return (
    <>
      <span className="dock-bg" aria-hidden />
      <button type="button" className="dock-grip" aria-label="Mudar a ordem dos botões" title="Mudar a ordem" onClick={() => setOpen(true)}>
        <GripHorizontal aria-hidden />
      </button>
      <Dialog open={open} onOpenChange={setOpen} title="Ordem dos botões" eyebrow="Botões do canto">
        <p className="m-0 mb-3 text-sm text-muted">Arraste ou use as setas. A coluna do canto muda na hora.</p>
        <ul className="dock-list" {...drag.listProps}>
          {order.map((id, i) => {
            const I = id === 'vela' ? null : ICON[id]
            return (
              <li key={id} {...drag.rowProps(id)}>
                <DragHandle {...drag.handleProps(id, DOCK_LABEL[id])} />
                <span className="dock-ic" aria-hidden>
                  {I ? <I /> : <CandleMini />}
                </span>
                <b>{DOCK_LABEL[id]}</b>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Subir ${DOCK_LABEL[id]}`} disabled={!i} onClick={() => move(id, i - 1)}>
                  <ChevronUp aria-hidden />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Descer ${DOCK_LABEL[id]}`} disabled={i === order.length - 1} onClick={() => move(id, i + 1)}>
                  <ChevronDown aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => setOpen(false)}>Pronto</Button>
          <Button variant="secondary" onClick={() => save({ order: [...DOCK_IDS] })}>
            Voltar à ordem de sempre
          </Button>
        </div>
      </Dialog>
    </>
  )
}
const CandleMini = () => (
  <svg viewBox="0 0 64 64">
    <path d="M30 5c5.4 7 5.4 14 0 16c-5.4-2-5.4-9 0-16z" fill="#e98b4e" />
    <rect x="25" y="22" width="10" height="27" rx="2" fill="#f7efe6" stroke="#e3d5cb" />
    <path d="M49 50q9-3 8 3t-10 2" stroke="#3a2a2a" strokeWidth="3" fill="none" />
    <path d="M10 48h40q-3 9-20 9t-20-9z" fill="#3a2a2a" />
  </svg>
)
