import { useLayoutEffect, useRef } from 'react'

/*
 * Todas as bolinhas da página são medidas juntas, numa vez só: primeiro lê o tamanho de todas,
 * depois mexe em todas. Medir e mexer uma por uma obrigava o navegador a recalcular a página
 * inteira para cada filtro (era o que travava ao abrir páginas com muitos blocos).
 */
const pending = new Set<HTMLElement>()
let frame = 0

function measure(el: HTMLElement): (() => void) | null {
  if (!el.isConnected) return null
  const pill = el.querySelector<HTMLElement>(':scope > .seg-pill')
  if (!pill) return null
  const sel = ['aria-checked', 'aria-selected', 'aria-pressed'].flatMap((a) => [`:scope > [${a}="true"]`, `:scope > * > [${a}="true"]`]).join(', ')
  const on = el.querySelector<HTMLElement>(sel)
  if (!on) return () => void (pill.style.opacity = '0')
  // soma as posições até o grupo: funciona também quando o botão está dentro de outro elemento (ex.: categoria com lápis)
  let x = 0
  let y = 0
  for (let n: HTMLElement | null = on; n && n !== el; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft
    y += n.offsetTop
  }
  const box = { w: on.offsetWidth, h: on.offsetHeight, x, y }
  return () => {
    pill.style.opacity = '1'
    pill.style.width = `${box.w}px`
    pill.style.height = `${box.h}px`
    pill.style.transform = `translate(${box.x}px, ${box.y}px)`
    // a primeira vez aparece no lugar; depois, desliza
    if (!el.dataset.pill) requestAnimationFrame(() => (el.dataset.pill = 'on'))
  }
}

function flush(els: Iterable<HTMLElement>) {
  const writes = [...els].map(measure)
  for (const w of writes) w?.()
}

const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((entries) => flush(new Set(entries.map((e) => e.target as HTMLElement))))

function schedule(el: HTMLElement) {
  pending.add(el)
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    const els = [...pending]
    pending.clear()
    flush(els)
  })
}

/**
 * Bolinha oval que desliza até a opção escolhida (filtros e abas).
 * O grupo precisa ter um `<span className="seg-pill" />` como primeiro filho.
 */
export function useSlidingPill<T extends HTMLElement>(active: unknown) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (!observer) return void flush([el])
    // ao aparecer e ao mudar de tamanho: o observador mede (antes de pintar)
    observer.observe(el)
    return () => observer.unobserve(el)
  }, [])
  useLayoutEffect(() => {
    if (ref.current) schedule(ref.current)
  }, [active])
  return ref
}
