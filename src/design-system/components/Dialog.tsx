import { createContext, Fragment, useContext, useRef, useState, type ReactNode } from 'react'
import * as RD from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useSidePeekOpen } from './sidePeek'
import { PAGES } from '@/config/navigation'
import { DuoIcon } from '@/design-system/icons/Icon'
import { iconOf, pageIconColor, useGlobalTokens } from '@/design-system/theme/decor'

/**
 * “+ outro depois” (22/12): a janela pode recomeçar o formulário (limpo) sem fechar. `again` remonta o conteúdo;
 * `another` fica guardado aqui para continuar marcado entre um cadastro e outro.
 */
export const DialogFlowCtx = createContext<{ again: () => void; another: boolean; setAnother: (v: boolean) => void; /** a cor da coisa (ex.: o pilar escolhido) pinta a faixa do topo */ setTint: (c: string | null) => void } | null>(null)
export const useDialogFlow = () => useContext(DialogFlowCtx)

/** A página aberta (pelo endereço): a janela usa a cor e o ícone dela no topo (22/12). */
const pageOfPath = (path: string) =>
  PAGES.filter((p) => p.path === '/' ? path === '/' : path === p.path || path.startsWith(`${p.path}/`)).sort((a, b) => b.path.length - a.path.length)[0]

/**
 * Janela (mini página). Arredondada e leve; no celular sobe de baixo como uma folha,
 * e arrastar a alça para baixo fecha. `accent` pinta uma faixa fina no topo (ex.: cor do pilar);
 * `eyebrow` é a linha pequena acima do título.
 */
export function Dialog({ open, onOpenChange, title, description, eyebrow, accent, side, wide, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; eyebrow?: ReactNode; accent?: string; /** no computador, abre como painel do lado direito */ side?: boolean; /** janela mais larga (editores com prévia ao lado) */ wide?: boolean; children: ReactNode }) {
  const start = useRef<number | null>(null)
  const [drag, setDrag] = useState(0)
  const [round, setRound] = useState(0)
  const [another, setAnother] = useState(false)
  const [tint, setTint] = useState<string | null>(null)
  if (!open && another) setAnother(false)
  if (!open && tint) setTint(null)
  // aberta a partir da página lateral (ex.: “Editar”): vem do lado também
  const fromSide = useSidePeekOpen((s) => s.on)
  if (fromSide) side = true
  const tokens = useGlobalTokens()
  const page = typeof window === 'undefined' ? undefined : pageOfPath(window.location.pathname)
  const color = accent ?? tint ?? (page ? pageIconColor(page, tokens) : 'var(--v-brand)')
  const end = () => {
    if (drag > 90) onOpenChange(false)
    start.current = null
    setDrag(0)
  }
  return (
    <RD.Root open={open} onOpenChange={onOpenChange}>
      <RD.Portal>
        <RD.Overlay className="dialog-overlay" />
        <RD.Content className={cn('dialog-content', 'has-band', side && 'dialog-side', wide && 'dialog-wide')} style={{ '--dlg-accent': color, ...(drag ? { translate: `0 ${drag}px` } : {}) } as React.CSSProperties}>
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
          <div className="dialog-head is-band">
            {page && (
              <span className="dialog-ico">
                <DuoIcon name={iconOf(page, tokens)} color={color} />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="dialog-eyebrow">{eyebrow ?? page?.label ?? 'VIDARI'}</p>
              <RD.Title className="dialog-title">{title}</RD.Title>
            </div>
            <RD.Close className="dialog-close" aria-label="Fechar">
              <X className="h-4 w-4" />
            </RD.Close>
          </div>
          {description ? <RD.Description className="mb-4 mt-0 text-sm text-muted">{description}</RD.Description> : <RD.Description className="sr-only">{title}</RD.Description>}
          <DialogFlowCtx.Provider value={{ again: () => setRound((r) => r + 1), another, setAnother, setTint }}>
            <Fragment key={round}>{children}</Fragment>
          </DialogFlowCtx.Provider>
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  )
}
