import type { ReactNode } from 'react'
import { pageByKey, type PageDef } from '@/config/navigation'
import { DuoIcon } from '@/design-system/icons/Icon'
import { Crescent, Crystal, Grimoire, RoseIllustration, Sprig, TripleMoon } from '@/design-system/icons/ornaments'
import { NO_ORNAMENT, OrnamentView } from '@/design-system/icons/OrnamentView'
import { DECOR, iconOf, pageIconColor, useGlobalTokens } from '@/design-system/theme/decor'

/**
 * Cabeçalho compartilhado das páginas. A estrutura é a mesma, mas cada
 * página recebe seu próprio ornamento; Espiritualidade tem ilustração própria.
 */
const ORNAMENT_BY_PAGE: Record<string, ReactNode> = {
  espiritualidade: <RoseIllustration className="h-full max-h-56 w-full" />,
  inbox: <Grimoire className="h-20 w-40 opacity-80" />,
  calendario: <Crescent level="subtle" className="h-20 w-20" />,
  habitos: <TripleMoon level="subtle" className="h-12 w-32" />,
  casa: <Sprig level="subtle" className="h-16 w-36" />,
  biblioteca: <Crystal level="subtle" className="h-20 w-16" />,
  estudos: <Crystal level="subtle" className="h-20 w-16" />,
  beleza: <Sprig level="subtle" className="h-16 w-36" />,
  saude: <Sprig level="subtle" className="h-16 w-36" />,
  financas: <TripleMoon level="subtle" className="h-12 w-32" />,
}

export function PageHeader({ page, children }: { page: PageDef; children?: ReactNode }) {
  const tokens = useGlobalTokens()
  const accent = page.pillar || tokens[DECOR.color(page.key)] ? pageIconColor(page, tokens) : 'var(--v-ornament)'
  // ornamento escolhido em Personalizar › Ornamentos (vazio = o padrão da página)
  const chosen = tokens[DECOR.headerOrnament(page.key)]
  const special = page.key === 'espiritualidade' && !chosen
  // sem escolha para a página: o ornamento próprio dela, ou o enfeite padrão do topo (Lua e estrelas)
  const fallback = tokens[DECOR.headerBackdrop] || 'lua-estrelas'
  const ornament = chosen
    ? chosen === NO_ORNAMENT
      ? null
      : <OrnamentView value={chosen} className="h-24 w-28" />
    : (ORNAMENT_BY_PAGE[page.key] ?? (fallback === NO_ORNAMENT ? null : <OrnamentView value={fallback} className="h-24 w-28" />))
  return (
    <header
      className={
        special
          ? 'relative overflow-hidden border-b border-line bg-[linear-gradient(160deg,color-mix(in_srgb,var(--v-strong)_6%,var(--v-bg)),color-mix(in_srgb,var(--v-pillar-beleza)_12%,var(--v-bg))_60%,color-mix(in_srgb,var(--v-pillar-espiritualidade)_10%,var(--v-bg)))]'
          : 'relative overflow-hidden border-b border-line'
      }
    >
      <div className="relative mx-auto grid max-w-[1240px] items-center gap-6 px-4 py-8 tablet:grid-cols-[minmax(0,1fr)_auto] tablet:px-8 tablet:py-10">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[0.8125rem] font-semibold" style={{ color: accent }}>
            <DuoIcon name={iconOf(page, tokens)} color={pageIconColor(page, tokens)} size="sm" />
            {page.parent ? (pageByKey(page.parent)?.label ?? 'Pilar da vida') : page.pillar ? 'Pilar da vida' : groupLabel(page.group)}
          </div>
          <h1 className="m-0 text-[clamp(2.25rem,5vw,3.25rem)] font-semibold leading-none tracking-[-0.01em]">{page.label}</h1>
          <p className="mb-0 mt-3 max-w-[60ch] text-muted">{page.summary}</p>
          {children}
        </div>
        {ornament && <div className={special ? 'h-48 w-full tablet:w-72' : 'hidden tablet:block'}>{ornament}</div>}
      </div>
      {page.pillar && <div className="h-[3px]" style={{ background: accent }} />}
    </header>
  )
}

function groupLabel(g: PageDef['group']) {
  return { organizacao: 'Organização', interesses: 'Interesses e descobertas', pilares: 'Pilares da vida', sistema: 'Sistema' }[g]
}
