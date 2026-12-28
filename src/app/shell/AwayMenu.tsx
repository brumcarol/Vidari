import { useEffect, useRef, useState } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { cn } from '@/lib/cn'
import { Sidebar } from './Sidebar'

/**
 * O menu escondido do Fichário e dos livros (28/12): aparece por cima ao passar a seta na beirada esquerda (ou ao tocar no risquinho)
 * e some ao sair. É no movimento (e não na entrada) para não abrir sozinho quando a página carrega debaixo da seta. É o menu que estava aberto antes: o de Estudos, o de Espiritualidade, o de Bruxaria ou o principal.
 */
export function AwayMenu() {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLElement>(null)
  const edge = useRef<HTMLButtonElement>(null)
  const href = useRouterState({ select: (s) => s.location.href })
  useEffect(() => setOpen(false), [href])
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node) && !edge.current?.contains(e.target as Node)) setOpen(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      edge.current?.focus()
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  return (
    <>
      <button ref={edge} type="button" className="menu-away-edge" aria-label="Mostrar o menu" aria-expanded={open} onPointerMove={(e) => e.pointerType === 'mouse' && setOpen(true)} onClick={() => setOpen(true)} />
      <aside ref={box} className={cn('app-aside menu-away', open && 'is-open')} onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(false)}>
        <Sidebar collapsed={false} onNavigate={() => setOpen(false)} />
      </aside>
    </>
  )
}
