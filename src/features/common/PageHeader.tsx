import { Fragment, lazy, Suspense, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { groupByKey, pageByKey, type PageDef } from '@/config/navigation'
import { DuoIcon } from '@/design-system/icons/Icon'
import { DECOR, iconOf, pageIconColor, useGlobalTokens } from '@/design-system/theme/decor'
import { useCity } from '../weather/useWeather'
import { StudyMenuButton, useInStudies } from '@/app/shell/StudyMenu'

/** O aviso do clima (só nas páginas em que ele serve e com a cidade escolhida). */
const WeatherTip = lazy(() => import('../weather/WeatherTip'))
const WITH_TIP = ['calendario', 'rotina', 'montar-rotina', 'habitos', 'casa', 'casa-rotina', 'saude-treinos', 'beleza', 'beleza-rotina', 'guarda-roupa', 'alimentacao', 'explorar']

/** Cabeçalho compartilhado das páginas (sem ornamento no canto, a pedido dela). Espiritualidade mantém o fundo próprio. */
export function PageHeader({ page, children, bare }: { page: PageDef; children?: ReactNode; /** só o caminho e o título, para pôr ao lado dos botões (sem a faixa) */ bare?: boolean }) {
  const tokens = useGlobalTokens()
  const accent = page.pillar || tokens[DECOR.color(page.key)] ? pageIconColor(page, tokens) : 'var(--v-ornament)'
  const special = page.key === 'espiritualidade'
  const inStudies = useInStudies()
  const hasCity = useCity().value.lat != null
  const crumbs = (
    <nav className="page-crumbs" aria-label="Onde você está" style={{ color: accent }}>
      <DuoIcon name={iconOf(page, tokens)} color={pageIconColor(page, tokens)} size="sm" />
      {crumbsOf(page).map((c, i) => (
        <Fragment key={i}>
          {i > 0 && <ChevronRight className="page-crumbs-sep" aria-hidden />}
          {c.path ? <Link to={c.path as never}>{c.label}</Link> : <span>{c.label}</span>}
        </Fragment>
      ))}
      {page.key !== 'dashboard' && (
        <>
          <ChevronRight className="page-crumbs-sep" aria-hidden />
          <span className="page-crumbs-here" aria-current="page">
            {page.label}
          </span>
        </>
      )}
    </nav>
  )
  if (bare)
    return (
      <header className="min-w-0">
        {crumbs}
        <h1 className="m-0 text-[clamp(1.75rem,3.4vw,2.15rem)] font-semibold leading-none">{page.label}</h1>
      </header>
    )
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
          {crumbs}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="m-0 text-[clamp(1.75rem,3.4vw,2.15rem)] font-semibold leading-none">{page.label}</h1>
            {inStudies && <StudyMenuButton />}
          </div>
          <p className="mb-0 mt-2 max-w-[60ch] text-sm text-muted">{page.summary}</p>
          {hasCity && WITH_TIP.includes(page.key) && (
            <Suspense fallback={null}>
              <WeatherTip pageKey={page.key} />
            </Suspense>
          )}
          {children}
        </div>
      </div>
      {page.pillar && <div className="h-[3px]" style={{ background: accent }} />}
    </header>
  )
}

/** Guiazinho do topo: Início › grupo ou pilar › página-mãe (a página atual entra no fim, 22/12). */
export function crumbsOf(page: PageDef): { label: string; path?: string }[] {
  if (page.key === 'dashboard') return [{ label: 'Início' }]
  const chain: PageDef[] = []
  let cur = page.parent ? pageByKey(page.parent) : undefined
  while (cur && !chain.includes(cur)) {
    chain.unshift(cur)
    cur = cur.parent ? pageByKey(cur.parent) : undefined
  }
  const group = groupByKey(page.group)
  const groupPage = group?.page ? pageByKey(group.page) : undefined
  const out: { label: string; path?: string }[] = [{ label: 'Início', path: '/' }]
  if (groupPage && groupPage.key !== page.key && chain[0]?.key !== groupPage.key) chain.unshift(groupPage)
  if (!groupPage && group && chain.length === 0) out.push({ label: group.label })
  for (const p of chain) out.push({ label: p.label, path: p.path })
  return out
}
