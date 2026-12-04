import { Info, X } from 'lucide-react'
import { useUI } from '@/app/ui-store'
import { PAGE_HELP } from './page-help'

/** Botão "Como usar" (aparece quando a caixa está fechada). */
export function PageHelpToggle({ pageKey }: { pageKey: string }) {
  const closed = useUI((s) => s.helpClosed.includes(pageKey))
  const toggle = useUI((s) => s.toggleHelp)
  if (!PAGE_HELP[pageKey] || !closed) return null
  return (
    <button type="button" className="help-toggle" onClick={() => toggle(pageKey)}>
      <Info className="h-3.5 w-3.5" aria-hidden /> Como usar
    </button>
  )
}

/** Caixa "Como usar esta página": aberta até ela tocar em "Entendi"; o botão "Como usar" abre de novo. */
export function PageHelp({ pageKey }: { pageKey: string }) {
  const closed = useUI((s) => s.helpClosed.includes(pageKey))
  const toggle = useUI((s) => s.toggleHelp)
  const tips = PAGE_HELP[pageKey]
  if (!tips || closed) return null
  return (
    <section className="page-help" aria-label="Como usar esta página">
      <header className="flex items-center gap-2">
        <Info className="h-4 w-4 text-[color:var(--v-brand)]" aria-hidden />
        <h2 className="m-0 flex-1 text-sm font-semibold">Como usar esta página</h2>
        <button type="button" className="icon-btn icon-btn-sm" aria-label="Fechar Como usar" onClick={() => toggle(pageKey)}>
          <X className="h-4 w-4" />
        </button>
      </header>
      <dl className="page-help-list">
        {tips.map((t) => (
          <div key={t.title}>
            <dt>{t.title}</dt>
            <dd>{t.text}</dd>
          </div>
        ))}
      </dl>
      <div className="flex justify-end">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggle(pageKey)}>
          Entendi
        </button>
      </div>
    </section>
  )
}
