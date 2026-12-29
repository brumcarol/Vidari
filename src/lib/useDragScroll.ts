import { useEffect, useRef } from 'react'

/** Fileira que anda para o lado arrastando com o mouse (no toque, o navegador já faz). Quem arrastou não abre o item ao soltar. */
export function useDragScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let from: { x: number; left: number } | null = null
    let moved = false
    const down = (e: PointerEvent) => {
      moved = false
      if (e.pointerType === 'mouse' && e.button === 0) from = { x: e.clientX, left: el.scrollLeft }
    }
    const move = (e: PointerEvent) => {
      if (!from) return
      const d = e.clientX - from.x
      if (!moved && Math.abs(d) < 6) return
      moved = true
      el.classList.add('is-dragging')
      el.scrollLeft = from.left - d
    }
    const up = () => {
      from = null
      el.classList.remove('is-dragging')
    }
    const click = (e: MouseEvent) => {
      if (!moved) return
      moved = false
      e.preventDefault()
      e.stopPropagation()
    }
    const no = (e: Event) => e.preventDefault()
    el.addEventListener('pointerdown', down)
    el.addEventListener('click', click, true)
    el.addEventListener('dragstart', no)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('click', click, true)
      el.removeEventListener('dragstart', no)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  })
  return ref
}
