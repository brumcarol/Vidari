import { useState, type CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { Dialog } from '@/design-system/components'
import { Icon } from '@/design-system/icons/Icon'
import { iconOf, pageIconColor, useGlobalTokens } from '@/design-system/theme/decor'
import { cn } from '@/lib/cn'
import { blockOfPage, pageOfBlock } from './registry'
import { MAX_FABS, useDashPrefs } from './prefs'

/**
 * Os botões redondos das páginas (até 4), em todas as páginas do app.
 * Cada um abre a mini página: o bloco da página e o "Abrir a página".
 */
export function PageFabs() {
  const { value: prefs } = useDashPrefs()
  const tokens = useGlobalTokens()
  const [open, setOpen] = useState<string | null>(null)
  const list = prefs.fabs
    .slice(0, MAX_FABS)
    .map((key) => blockOfPage(key))
    .filter((b) => !!b)
  if (!list.length) return null
  const current = open ? blockOfPage(open) : undefined
  const page = current ? pageOfBlock(current) : undefined
  const C = current?.component
  return (
    <>
      <div className={cn('page-fabs', prefs.fabSide === 'esquerda' ? 'is-left' : 'is-right', prefs.fabSize === 'p' && 'is-small')} role="group" aria-label="Botões das páginas">
        {list.map((b) => {
          const p = pageOfBlock(b)!
          return (
            <button key={b.id} type="button" className="page-fab" style={{ '--c': pageIconColor(p, tokens) } as CSSProperties} aria-label={`Abrir a mini página de ${p.label}`} title={p.label} onClick={() => setOpen(p.key)}>
              <Icon name={iconOf(p, tokens)} />
            </button>
          )
        })}
      </div>
      <Dialog open={!!current} onOpenChange={(o) => !o && setOpen(null)} title={page?.label ?? ''} eyebrow="Mini página" accent={page ? pageIconColor(page, tokens) : undefined}>
        {C && page && (
          <div className="mini-block flex flex-col gap-3">
            <C />
            <Link to={page.path} className="btn btn-primary btn-sm self-end no-underline" onClick={() => setOpen(null)}>
              Abrir a página {page.label}
            </Link>
          </div>
        )}
      </Dialog>
    </>
  )
}
