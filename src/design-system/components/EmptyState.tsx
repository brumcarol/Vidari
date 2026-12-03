import type { ReactNode } from 'react'
import { type OrnamentName } from '../icons/ornaments'
import { OrnamentView, usePageKey } from '../icons/OrnamentView'
import { DECOR, useGlobalTokens } from '../theme/decor'

/** Estado vazio elegante. Usa o ornamento escolhido para a página em Personalizar › Ornamentos, ou o padrão da área. */
export function EmptyState({ title, children, ornament = 'sprig' }: { title: string; children?: ReactNode; ornament?: OrnamentName }) {
  const pageKey = usePageKey()
  const tokens = useGlobalTokens()
  const chosen = pageKey ? tokens[DECOR.emptyOrnament(pageKey)] : undefined
  return (
    <div className="flex flex-col items-center gap-1.5 px-2 py-4 text-center text-sm text-muted">
      <OrnamentView value={chosen || ornament} className="h-12 w-24 opacity-75" />
      <p className="m-0 font-semibold text-ink">{title}</p>
      {children && <div className="max-w-xs">{children}</div>}
    </div>
  )
}
