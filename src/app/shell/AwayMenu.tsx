import { useEffect, useRef, useState } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { Pin, PinOff } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useUI } from '../ui-store'
import { Sidebar } from './Sidebar'

/** O alfinete: deixar o menu aberto ou escondido na beirada (29/12). */
export function MenuPin() {
  const pinned = useUI((s) => s.menuPinned)
  const setPinned = useUI((s) => s.setMenuPinned)
  const label = pinned ? 'Esconder o menu' : 'Deixar o menu aberto'
  return (
    <button type="button" className="menu-pin" aria-label={label} title={label} onClick={() => setPinned(!pinned)}>
      {pinned ? <PinOff aria-hidden /> : <Pin aria-hidden />}
    </button>
  )
}

/**
 * O menu escondido (28/12 no Fichário e nos livros; 29/12 em todas as páginas): aparece por cima ao passar a seta na beirada esquerda (ou ao tocar no risquinho)
 * e some ao sair. É no movimento (e não na entrada) para não abrir sozinho quando a página carrega debaixo da seta. É o menu que estava aberto antes: o de Estudos, o de Espiritualidade, o de Bruxaria ou o principal.
 */
export function AwayMenu({ canPin }: { canPin: boolean }) {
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
        {canPin && <MenuPin />}
      </aside>
    </>
  )
}
