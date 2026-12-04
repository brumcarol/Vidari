import type { ReactNode } from 'react'
import { pageByKey, type PageDef } from '@/config/navigation'
import { DuoIcon } from '@/design-system/icons/Icon'
import { PageHelp, PageHelpToggle } from './PageHelp'
import { DECOR, iconOf, pageIconColor, useGlobalTokens } from '@/design-system/theme/decor'

/** Cabeçalho compartilhado das páginas (sem ornamento no canto, a pedido dela). Espiritualidade mantém o fundo próprio. */
export function PageHeader({ page, children }: { page: PageDef; children?: ReactNode }) {
  const tokens = useGlobalTokens()
  const accent = page.pillar || tokens[DECOR.color(page.key)] ? pageIconColor(page, tokens) : 'var(--v-ornament)'
  const special = page.key === 'espiritualidade'
  return (
    <header
      className={
        special
          ? 'relative overflow-hidden border-b border-line bg-[linear-gradient(160deg,color-mix(in_srgb,var(--v-strong)_6%,var(--v-bg)),color-mix(in_srgb,var(--v-pillar-beleza)_12%,var(--v-bg))_60%,color-mix(in_srgb,var(--v-pillar-espiritualidade)_10%,var(--v-bg)))]'
          : 'relative overflow-hidden border-b border-line'
      }
    >
      <div className="relative mx-auto max-w-[1240px] px-4 py-6 tablet:px-8 tablet:py-7">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[0.8125rem] font-semibold" style={{ color: accent }}>
            <DuoIcon name={iconOf(page, tokens)} color={pageIconColor(page, tokens)} size="sm" />
            {page.parent ? (pageByKey(page.parent)?.label ?? 'Pilar da vida') : page.pillar ? 'Pilar da vida' : groupLabel(page.group)}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="m-0 text-[clamp(1.75rem,3.4vw,2.15rem)] font-semibold leading-none">{page.label}</h1>
            <PageHelpToggle pageKey={page.key} />
          </div>
          <p className="mb-0 mt-2 max-w-[60ch] text-sm text-muted">{page.summary}</p>
          <PageHelp pageKey={page.key} />
          {children}
        </div>
      </div>
      {page.pillar && <div className="h-[3px]" style={{ background: accent }} />}
    </header>
  )
}

function groupLabel(g: PageDef['group']) {
  return { organizacao: 'Organização', interesses: 'Interesses e descobertas', pilares: 'Pilares da vida', sistema: 'Sistema' }[g]
}
