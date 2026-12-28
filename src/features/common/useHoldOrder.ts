import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'

const NEAR = 6
const HOLD = 320

/**
 * Arrastar o próprio bloco para mudar a ordem (28/12, os números da página inicial): no computador é só puxar;
 * no celular, segurar um instante e puxar. Um toque simples continua abrindo a página.
 * Os outros abrem espaço enquanto arrasta; ao soltar, `onOrder` recebe a ordem nova.
 */
export function useHoldOrder(keys: string[], onOrder: ((ids: string[]) => void) | undefined) {
  const [live, setLive] = useState<{ id: string; order: string[] } | null>(null)
  const box = useRef<HTMLUListElement>(null)
  const moved = useRef(false)
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])

  const onPointerDown = (id: string) => (e: PointerEvent<HTMLElement>) => {
    if (!onOrder || e.button !== 0) return
    stop.current?.()
    moved.current = false
    const { clientX: x0, clientY: y0, pointerId, pointerType } = e
    let order = keys
    let on = false
    const start = () => {
      on = true
      moved.current = true
      setLive({ id, order })
    }
    const timer = pointerType === 'mouse' ? 0 : window.setTimeout(start, HOLD)
    const move = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      const far = Math.hypot(ev.clientX - x0, ev.clientY - y0) > NEAR
      if (!on) {
        if (!far) return
        // no dedo, mexer antes de segurar é rolar a página
        if (pointerType !== 'mouse') return end(false)
        start()
      }
      const els = Array.from(box.current?.querySelectorAll<HTMLElement>('[data-hold-id]') ?? [])
      const at = els.find((el) => {
        const r = el.getBoundingClientRect()
        return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom
      })?.dataset.holdId
      if (!at || at === id) return
      const to = order.indexOf(at)
      order = order.filter((k) => k !== id)
      order.splice(to, 0, id)
      setLive({ id, order })
    }
    const end = (save: boolean) => {
      window.clearTimeout(timer)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('touchmove', hold)
      stop.current = null
      setLive(null)
      if (save && on && order !== keys) onOrder(order)
    }
    const up = (ev: globalThis.PointerEvent) => ev.pointerId === pointerId && end(true)
    const cancel = (ev: globalThis.PointerEvent) => ev.pointerId === pointerId && end(false)
    // arrastando com o dedo, a página não rola
    const hold = (ev: TouchEvent) => on && ev.cancelable && ev.preventDefault()
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('touchmove', hold, { passive: false })
    stop.current = () => end(false)
  }

  /** quem acabou de arrastar não abre a página */
  const onClickCapture = (e: MouseEvent<HTMLElement>) => {
    if (!moved.current) return
    moved.current = false
    e.preventDefault()
    e.stopPropagation()
  }
  return { box, order: live?.order ?? keys, dragging: live?.id ?? null, onPointerDown, onClickCapture }
}
