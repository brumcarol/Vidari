import type { CSSProperties, ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import type { PageDef } from '@/config/navigation'
import { DuoIcon } from '@/design-system/icons/Icon'
import { pageIconColor, useGlobalTokens, usePageIcon } from '@/design-system/theme/decor'
import { cn } from '@/lib/cn'

/** Um menu próprio (Estudos, Espiritualidade ou Bruxaria) encolhido: só os ícones dele, com o nome ao passar o mouse (28/12). */
export function MenuRail({ home, onGeneral, onNavigate, className, children }: { home: PageDef; onGeneral: () => void; onNavigate?: () => void; className?: string; children: ReactNode }) {
  const tokens = useGlobalTokens()
  return (
    <nav aria-label={`Menu de ${home.label}`} className={cn('menu-a menu-rail is-collapsed flex h-full w-[4.25rem] flex-col items-center overflow-y-auto overflow-x-hidden px-2 py-4 text-menu-ink', className)} style={{ '--pillar-c': pageIconColor(home, tokens) } as CSSProperties}>
      <button type="button" className="icon-btn mb-2" aria-label="Menu geral" title="Menu geral" onClick={onGeneral}>
        <ArrowLeft aria-hidden />
      </button>
      <RailGroup label={home.label} first>
        <RailPage page={home} onNavigate={onNavigate} />
      </RailGroup>
      {children}
    </nav>
  )
}

export function RailGroup({ label, children, first }: { label: string; children: ReactNode; first?: boolean }) {
  return (
    <ul aria-label={label} className={cn('m-0 flex w-full list-none flex-col gap-0.5 p-0', !first && 'mt-2 border-t border-line pt-2')}>
      {children}
    </ul>
  )
}

export function RailLink({ to, search, label, onNavigate, children, exactSearch, active }: { to: string; search?: object; label: string; onNavigate?: () => void; children: ReactNode; exactSearch?: boolean; active?: boolean }) {
  return (
    <li>
      <Link to={to as never} search={search as never} onClick={onNavigate} className={cn('nav-item is-icon', active && 'active')} title={label} aria-label={label} activeOptions={{ exact: true, includeSearch: !!exactSearch }}>
        {children}
      </Link>
    </li>
  )
}

export function RailPage({ page, onNavigate, exactSearch }: { page: PageDef; onNavigate?: () => void; exactSearch?: boolean }) {
  const iconOf = usePageIcon()
  const tokens = useGlobalTokens()
  return (
    <RailLink to={page.path} label={page.label} onNavigate={onNavigate} exactSearch={exactSearch}>
      <DuoIcon name={iconOf(page)} color={pageIconColor(page, tokens)} />
    </RailLink>
  )
}
