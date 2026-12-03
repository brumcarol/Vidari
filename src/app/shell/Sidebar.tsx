import { Link } from '@tanstack/react-router'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { NAV_GROUPS, pagesInGroup, type PageDef } from '@/config/navigation'
import { Icon } from '@/design-system/icons/Icon'
import { MoonPhaseIcon, Pentagram, Sprig, StarGlyph } from '@/design-system/icons/ornaments'
import { pillarVar } from '@/domain/pillars'
import { moonPhase } from "@/lib/moon"
import { useInboxCount } from '@/features/inbox/inbox'
import { cn } from '@/lib/cn'

/** Menu lateral: expandido (nomes + grupos) ou recolhido (trilho de ícones). */
export function Sidebar({ collapsed, onToggle, onNavigate, className }: { collapsed: boolean; onToggle?: () => void; onNavigate?: () => void; className?: string }) {
  const phase = moonPhase()
  return (
    <nav
      aria-label="Menu principal"
      className={cn('flex h-full flex-col overflow-y-auto overflow-x-hidden bg-menu text-menu-ink', collapsed ? 'w-16 items-center px-2 py-4' : 'w-60 px-3 py-4', className)}
    >
      <div className={cn('flex items-center', collapsed ? 'mb-3 flex-col gap-3' : 'mb-1 justify-between px-2')}>
        <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5 text-ink no-underline" aria-label="VIDARI, ir para o Dashboard">
          <Pentagram className="h-7 w-7" />
          {!collapsed && <span className="font-display text-[1.6rem] font-bold tracking-[0.14em]">VIDARI</span>}
        </Link>
        {onToggle && (
          <button type="button" className="icon-btn" onClick={onToggle} aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'} aria-expanded={!collapsed}>
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        )}
      </div>
      {!collapsed && (
        <div className="orn mb-1 flex gap-1.5 px-2 pb-1" title="Fases da Lua ao longo do ciclo">
          {Array.from({ length: 8 }, (_, i) => (
            <MoonPhaseIcon key={i} phase={(phase + (i - 3) / 8 + 1) % 1} className={cn('h-3.5 w-3.5', i === 3 && 'h-4 w-4')} />
          ))}
        </div>
      )}

      {NAV_GROUPS.filter((g) => g.key !== 'sistema').map((g) => (
        <div key={g.key} className={cn('w-full', collapsed && 'border-t border-line pt-2 mt-2 first:border-0 first:mt-0 first:pt-0')}>
          {!collapsed && (
            <div className="flex items-center gap-1.5 px-2 pb-1 pt-3.5 text-xs text-menu-ink">
              <StarGlyph className="h-2 w-2" />
              {g.label}
            </div>
          )}
          <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
            {pagesInGroup(g.key).map((p) => (
              <NavItem key={p.key} page={p} collapsed={collapsed} onNavigate={onNavigate} />
            ))}
          </ul>
        </div>
      ))}

      <div className="mt-auto w-full border-t border-line pt-2.5">
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          {pagesInGroup('sistema').map((p) => (
            <NavItem key={p.key} page={p} collapsed={collapsed} onNavigate={onNavigate} />
          ))}
        </ul>
        {!collapsed && <Sprig level="rich" className="mx-auto mt-3 h-12 w-36 opacity-40" />}
      </div>
    </nav>
  )
}

function NavItem({ page, collapsed, onNavigate }: { page: PageDef; collapsed: boolean; onNavigate?: () => void }) {
  return (
    <li>
      <Link
        to={page.path}
        onClick={onNavigate}
        className={cn('nav-item relative', collapsed && 'justify-center px-0 py-2.5')}
        activeOptions={{ exact: page.path === '/' }}
        title={collapsed ? page.label : undefined}
        aria-label={collapsed ? page.label : undefined}
      >
        <Icon name={page.icon} className="h-4 w-4 shrink-0" />
        {!collapsed && <span className="truncate">{page.label}</span>}
        {page.key === 'inbox' && <InboxBadge collapsed={collapsed} />}
        {page.pillar && (
          <span
            className={cn('h-[7px] w-[7px] rounded-full', collapsed ? 'absolute right-1.5 top-1.5 h-[5px] w-[5px]' : 'ml-auto')}
            style={{ background: pillarVar(page.pillar) }}
          />
        )}
      </Link>
    </li>
  )
}

/** Quantos itens esperam na Caixa de entrada. */
function InboxBadge({ collapsed }: { collapsed: boolean }) {
  const n = useInboxCount()
  if (!n) return null
  const text = n > 99 ? '99+' : String(n)
  return (
    <span className={cn('nav-badge', collapsed && 'is-collapsed')} aria-label={`${n} ${n === 1 ? 'item esperando' : 'itens esperando'}`}>
      {text}
    </span>
  )
}
