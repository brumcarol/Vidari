import { Fragment, lazy, Suspense, type CSSProperties, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { childrenOf, groupByKey, pageByKey, PAGES, type PageDef } from '@/config/navigation'
import { littleOf, LittleArt } from '@/design-system/components/LittleArt'
import { Icon } from '@/design-system/icons/Icon'
import { chosenPageColor, iconOf, pageIconColor, useGlobalTokens } from '@/design-system/theme/decor'
import { hexToHsl } from '@/design-system/theme/engine'
import { DEFAULT_TOKENS } from '@/design-system/tokens/definitions'
import { cn } from '@/lib/cn'
import { usePageOrder } from './pageOrder'
import { HUB_DEFAULT_COLORS } from './SubpageHub'
import { useCity } from '../weather/useWeather'
import { StudyMenuButton, useInStudies } from '@/app/shell/StudyMenu'
import { useSpiritPlace } from '@/app/shell/menuPlace'
import { SpiritMenuButton } from '@/app/shell/SpiritMenuButton'

/** O aviso do clima (só nas páginas em que ele serve e com a cidade escolhida). */
const WeatherTip = lazy(() => import('../weather/WeatherTip'))
const WITH_TIP = ['calendario', 'rotina', 'montar-rotina', 'habitos', 'casa', 'casa-rotina', 'saude-treinos', 'beleza', 'beleza-rotina', 'guarda-roupa', 'alimentacao', 'explorar']

/** Página, subpágina ou subpágina da subpágina: quantas páginas existem acima dela no caminho (1, 2 ou 3). */
export const levelOf = (page: PageDef) => Math.min(3, crumbsOf(page).filter((c) => c.path && c.path !== '/').length + 1) as 1 | 2 | 3

/** A cor do topo: a escolhida para a página; nas de dentro, a mesma do cartão dela na página-mãe. */
function useHeaderColor(page: PageDef) {
  const tokens = useGlobalTokens()
  const order = usePageOrder()
  const chosen = chosenPageColor(page, tokens) ?? page.color
  if (chosen) return chosen
  if (page.parent) {
    const i = order.sorted(page.parent, [...childrenOf(page.parent), ...PAGES.filter((p) => p.linkedTo === page.parent)]).findIndex((p) => p.key === page.key)
    if (i >= 0) return HUB_DEFAULT_COLORS[i % HUB_DEFAULT_COLORS.length]!
  }
  const key = `pillar.${page.pillar}`
  if (page.pillar && DEFAULT_TOKENS[key]) return tokens[key] ?? DEFAULT_TOKENS[key]
  return pageIconColor(page, tokens)
}

/** Cor amarela (como a da Saúde): escurecida para letra branca ela vira marrom, então fica clara, com letra escura. */
const isYellow = (color: string) => {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return false
  const [h, s, l] = hexToHsl(color)
  return h >= 32 && h <= 68 && s > 0.35 && l > 0.42
}

/** A moldura do topo. O jeito (faixa, símbolo ou centro) vem da Aparência › Blocos e cartões, só por CSS (`data-topo`). */
export function HeaderFrame({ level, color, icon, art, crumbs, children, className }: { /** desenho da cabana no lugar do símbolo (só nas páginas de Espiritualidade) */ art?: Parameters<typeof LittleArt>[0]['name'] | null; level: 1 | 2 | 3; color: string; icon: string; crumbs: ReactNode; children: ReactNode; className?: string }) {
  return (
    <header className={cn('topo', `is-l${level}`, art && 'has-art', isYellow(color) && 'is-yellow', className)} style={{ '--c': color } as CSSProperties}>
      <span className="topo-band" aria-hidden />
      <div className="topo-in mx-auto max-w-[1240px]">
        <span className="topo-ico" aria-hidden>
          {art ? <LittleArt name={art} width={level === 1 ? 230 : 160} /> : <Icon name={icon} />}
        </span>
        <div className="topo-tx">
          {crumbs}
          {children}
        </div>
      </div>
    </header>
  )
}

/** Cabeçalho compartilhado das páginas (23/12): um só desenho no site todo, menor a cada nível. */
export function PageHeader({ page, children, bare }: { page: PageDef; children?: ReactNode; /** só o símbolo, o caminho e o título, para pôr ao lado dos botões (sem a faixa) */ bare?: boolean }) {
  const tokens = useGlobalTokens()
  const color = useHeaderColor(page)
  const inStudies = useInStudies()
  const spirit = useSpiritPlace()
  const hasCity = useCity().value.lat != null
  const natural = levelOf(page)
  // em Espiritualidade todas as páginas têm a faixa (28/12, prévia aprovada)
  const level = page.group === 'espiritualidade' ? Math.min(natural, 2) as typeof natural : natural
  const crumbs = (
    <nav className="page-crumbs" aria-label="Onde você está">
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
  return (
    <HeaderFrame level={bare ? 3 : level} color={color} icon={iconOf(page, tokens)} art={!bare && page.group === 'espiritualidade' ? littleOf(page.key, true) : null} crumbs={crumbs} className={bare ? 'is-bare' : undefined}>
      <div className="topo-row">
        <h1>{page.label}</h1>
        {inStudies && !bare && <StudyMenuButton />}
        {spirit && !bare && <SpiritMenuButton />}
      </div>
      {!bare && level < 3 && page.summary && <p className="topo-sum">{page.summary}</p>}
      {!bare && hasCity && WITH_TIP.includes(page.key) && (
        <Suspense fallback={null}>
          <WeatherTip pageKey={page.key} />
        </Suspense>
      )}
      {!bare && children}
    </HeaderFrame>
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
