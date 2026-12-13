import { useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/cn'

/**
 * Texto longo (sinopse) que começa com poucas linhas e abre inteiro em “Ler tudo” (e fecha em “Recolher”).
 * O botão só aparece quando o texto não cabe nas linhas mostradas.
 */
export function ExpandText({ text, lines = 3, className }: { text: string; lines?: number; className?: string }) {
  const [open, setOpen] = useState(false)
  const [overflows, setOverflows] = useState(false)
  const ref = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const check = () => setOverflows(open || el.scrollHeight > el.clientHeight + 2)
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => ro.disconnect()
  }, [text, open, lines])
  return (
    <div className="expand-text">
      <p ref={ref} className={cn(className, 'expand-text-p', !open && 'is-clamped')} style={{ '--lines': lines } as React.CSSProperties}>
        {text}
      </p>
      {overflows && (
        <button type="button" className="expand-text-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? 'Recolher' : 'Ler tudo'}
        </button>
      )}
    </div>
  )
}
