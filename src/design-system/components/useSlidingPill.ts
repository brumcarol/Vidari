import { useLayoutEffect, useRef } from 'react'

/**
 * Bolinha oval que desliza até a opção escolhida (filtros e abas).
 * O grupo precisa ter um `<span className="seg-pill" />` como primeiro filho.
 */
export function useSlidingPill<T extends HTMLElement>(active: unknown) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const place = () => {
      const pill = el.querySelector<HTMLElement>(':scope > .seg-pill')
      const on = el.querySelector<HTMLElement>(':scope > [aria-checked="true"], :scope > [aria-selected="true"], :scope > [aria-pressed="true"]')
      if (!pill) return
      if (!on) {
        pill.style.opacity = '0'
        return
      }
      pill.style.opacity = '1'
      pill.style.width = `${on.offsetWidth}px`
      pill.style.height = `${on.offsetHeight}px`
      pill.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`
      // a primeira vez aparece no lugar; depois, desliza
      if (!el.dataset.pill) requestAnimationFrame(() => (el.dataset.pill = 'on'))
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(el)
    return () => ro.disconnect()
  }, [active])
  return ref
}
