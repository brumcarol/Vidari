import { useRef, useState, type ReactNode } from 'react'
import * as RD from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useSidePeekOpen } from './sidePeek'

/**
 * Janela (mini página). Arredondada e leve; no celular sobe de baixo como uma folha,
 * e arrastar a alça para baixo fecha. `accent` pinta uma faixa fina no topo (ex.: cor do pilar);
 * `eyebrow` é a linha pequena acima do título.
 */
export function Dialog({ open, onOpenChange, title, description, eyebrow, accent, side, wide, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; eyebrow?: ReactNode; accent?: string; /** no computador, abre como painel do lado direito */ side?: boolean; /** janela mais larga (editores com prévia ao lado) */ wide?: boolean; children: ReactNode }) {
  const start = useRef<number | null>(null)
  const [drag, setDrag] = useState(0)
  // aberta a partir da página lateral (ex.: “Editar”): vem do lado também
  const fromSide = useSidePeekOpen((s) => s.on)
  if (fromSide) side = true
  const end = () => {
    if (drag > 90) onOpenChange(false)
    start.current = null
    setDrag(0)
  }
  return (
    <RD.Root open={open} onOpenChange={onOpenChange}>
      <RD.Portal>
        <RD.Overlay className="dialog-overlay" />
        <RD.Content className={cn('dialog-content', accent && 'has-accent', side && 'dialog-side', wide && 'dialog-wide')} style={{ ...(accent ? { '--dlg-accent': accent } : {}), ...(drag ? { translate: `0 ${drag}px` } : {}) } as React.CSSProperties}>
          <div
            className="dialog-grab"
            aria-hidden="true"
            onPointerDown={(e) => {
              start.current = e.clientY
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => start.current !== null && setDrag(Math.max(0, e.clientY - start.current))}
            onPointerUp={end}
            onPointerCancel={end}
          >
            <span />
          </div>
          <div className="dialog-head">
            <div className="min-w-0">
              {eyebrow && <p className="dialog-eyebrow">{eyebrow}</p>}
              <RD.Title className="dialog-title">{title}</RD.Title>
            </div>
            <RD.Close className="dialog-close" aria-label="Fechar">
              <X className="h-4 w-4" />
            </RD.Close>
          </div>
          {description ? <RD.Description className="mb-4 mt-0 text-sm text-muted">{description}</RD.Description> : <RD.Description className="sr-only">{title}</RD.Description>}
          {children}
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  )
}
