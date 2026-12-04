import { ChevronDown, Info } from 'lucide-react'
import { useUI } from '@/app/ui-store'
import { cn } from '@/lib/cn'
import { PAGE_HELP } from './page-help'

const useHelpState = (pageKey: string) => useUI((s) => s.help[pageKey] ?? 'aberta')

/** O ⓘ ao lado do título: só aparece quando ela fechou a ajuda, e traz de volta. */
export function PageHelpToggle({ pageKey }: { pageKey: string }) {
  const state = useHelpState(pageKey)
  const setHelp = useUI((s) => s.setHelp)
  if (!PAGE_HELP[pageKey] || state !== 'fechada') return null
  return (
    <button type="button" className="help-reopen" aria-label="Como usar esta página" title="Como usar" onClick={() => setHelp(pageKey, 'aberta')}>
      <Info className="h-4 w-4" />
    </button>
  )
}

/** Ajuda "Como usar" (jeito A): uma linha que abre e encolhe; "Não mostrar" fecha. Cada página lembra como ficou. */
export function PageHelp({ pageKey }: { pageKey: string }) {
  const state = useHelpState(pageKey)
  const setHelp = useUI((s) => s.setHelp)
  const tips = PAGE_HELP[pageKey]
  if (!tips || state === 'fechada') return null
  const open = state === 'aberta'
  const id = `ajuda-${pageKey}`
  return (
    <div className="page-help">
      <div className="page-help-bar">
        <button type="button" className="page-help-sum" aria-expanded={open} aria-controls={id} onClick={() => setHelp(pageKey, open ? 'encolhida' : 'aberta')}>
          <Info className="h-4 w-4" aria-hidden /> Como usar esta página <ChevronDown className={cn('page-help-chev h-4 w-4', open && 'is-open')} aria-hidden />
        </button>
        <button type="button" className="page-help-x" onClick={() => setHelp(pageKey, 'fechada')}>
          Não mostrar
        </button>
      </div>
      {open && (
        <div id={id} className="page-help-body">
          {tips.map((t) => (
            <p key={t.title}>
              <b>{t.title}.</b> {t.text}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
