import { useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronDown, ChevronRight, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { childrenOf, NAV_GROUPS, pagesInGroup, type PageDef } from '@/config/navigation'
import { DuoIcon } from '@/design-system/icons/Icon'
import { MoonPhaseIcon, Pentagram, Sprig } from '@/design-system/icons/ornaments'
import { pageColor, usePageIcon } from '@/design-system/theme/decor'
import { moonPhase } from '@/lib/moon'
import { useInboxCount } from '@/features/inbox/inbox'
import { cn } from '@/lib/cn'
import { useUI } from '../ui-store'

/**
 * Menu A, claro e etéreo: grupos que recolhem na setinha (o estado fica salvo),
 * ícones duotom e subpáginas. Recolhido, mostra só os ícones; passar o mouse
 * ou tocar numa página com subpáginas mostra as subpáginas ao lado.
 */
export function Sidebar({ collapsed, onToggle, onNavigate, className }: { collapsed: boolean; onToggle?: () => void; onNavigate?: () => void; className?: string }) {
  const phase = moonPhase()
  const { closedGroups, toggleGroup } = useUI()
  return (
    <nav aria-label="Menu principal" className={cn('menu-a flex h-full flex-col overflow-y-auto overflow-x-hidden text-menu-ink', collapsed ? 'is-collapsed w-[4.25rem] items-center px-2 py-4' : 'w-64 px-3 py-4', className)}>
      <div className={cn('flex items-center', collapsed ? 'mb-3 flex-col gap-3' : 'mb-1 justify-between gap-2 pl-2')}>
        <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5 text-ink no-underline" aria-label="VIDARI, ir para o Dashboard">
          <Pentagram className="h-7 w-7" />
          {!collapsed && <span className="font-display text-[1.6rem] font-bold tracking-[0.14em]">VIDARI</span>}
        </Link>
        {onToggle && (
          <button type="button" className="icon-btn !h-9 !w-9" onClick={onToggle} aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'} aria-expanded={!collapsed}>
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

      {NAV_GROUPS.map((g) => {
        const open = collapsed || !closedGroups.includes(g.key)
        const listId = `menu-grupo-${g.key}`
        return (
          <div key={g.key} className={cn('w-full', g.key === 'sistema' && 'mt-auto', collapsed && 'mt-2 border-t border-line pt-2 first-of-type:mt-0')}>
            {!collapsed && (
              <button type="button" className="nav-group" aria-expanded={open} aria-controls={listId} onClick={() => toggleGroup(g.key)}>
                <span>{g.label}</span>
                {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
              </button>
            )}
            {open && (
              <ul id={listId} className="m-0 flex list-none flex-col gap-0.5 p-0">
                {pagesInGroup(g.key).map((p) => (
                  <NavItem key={p.key} page={p} collapsed={collapsed} onNavigate={onNavigate} />
                ))}
              </ul>
            )}
          </div>
        )
      })}
      {!collapsed && <Sprig level="rich" className="mx-auto mt-3 h-12 w-36 shrink-0 opacity-40" />}
    </nav>
  )
}

function NavItem({ page, collapsed, onNavigate }: { page: PageDef; collapsed: boolean; onNavigate?: () => void }) {
  const iconOf = usePageIcon()
  const subs = childrenOf(page.key)
  const { closedSubs, toggleSubs } = useUI()
  const link = (
    <Link
      to={page.path}
      onClick={onNavigate}
      className={cn('nav-item relative', collapsed && 'is-icon')}
      activeOptions={{ exact: true }}
      title={collapsed ? page.label : undefined}
      aria-label={collapsed ? page.label : undefined}
    >
      <DuoIcon name={iconOf(page)} color={pageColor(page)} />
      {!collapsed && <span className="truncate">{page.label}</span>}
      {page.key === 'inbox' && <InboxBadge collapsed={collapsed} />}
    </Link>
  )
  if (!subs.length) return <li>{link}</li>
  if (collapsed) return <FlyoutItem page={page} subs={subs} onNavigate={onNavigate} />

  const open = !closedSubs.includes(page.key)
  const listId = `menu-sub-${page.key}`
  return (
    <li>
      <div className="flex items-center gap-0.5">
        <div className="min-w-0 flex-1">{link}</div>
        <button type="button" className="nav-sub-toggle" aria-expanded={open} aria-controls={listId} aria-label={`${open ? 'Esconder' : 'Mostrar'} as subpáginas de ${page.label}`} onClick={() => toggleSubs(page.key)}>
          {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
        </button>
      </div>
      {open && (
        <ul id={listId} className="nav-sub">
          {subs.map((s) => (
            <li key={s.key}>
              <SubLink page={s} onNavigate={onNavigate} />
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

function SubLink({ page, onNavigate }: { page: PageDef; onNavigate?: () => void }) {
  const iconOf = usePageIcon()
  return (
    <Link to={page.path} onClick={onNavigate} className="nav-item is-sub" activeOptions={{ exact: true }}>
      <DuoIcon name={iconOf(page)} color={pageColor(page)} size="sm" />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate">{page.label}</span>
        {page.construction && <span className="nav-soon">em construção</span>}
      </span>
    </Link>
  )
}

/** Menu recolhido: a página e as subpáginas aparecem ao lado (passar o mouse, focar ou tocar). */
function FlyoutItem({ page, subs, onNavigate }: { page: PageDef; subs: PageDef[]; onNavigate?: () => void }) {
  const iconOf = usePageIcon()
  const ref = useRef<HTMLLIElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const show = () => {
    const r = ref.current?.getBoundingClientRect()
    if (r) setPos({ top: Math.min(r.top, window.innerHeight - 280), left: r.right + 6 })
  }
  const hide = () => setPos(null)
  return (
    <li
      ref={ref}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && hide()}
      onKeyDown={(e) => e.key === 'Escape' && hide()}
    >
      <button type="button" className="nav-item is-icon w-full border-0 bg-transparent" aria-label={`${page.label} e subpáginas`} aria-expanded={!!pos} onClick={() => (pos ? hide() : show())}>
        <DuoIcon name={iconOf(page)} color={pageColor(page)} />
      </button>
      {pos && (
        <div className="nav-flyout" style={{ top: pos.top, left: pos.left }} role="group" aria-label={`${page.label} e subpáginas`}>
          <Link to={page.path} onClick={() => (hide(), onNavigate?.())} className="nav-item" activeOptions={{ exact: true }}>
            <DuoIcon name={iconOf(page)} color={pageColor(page)} />
            <span className="truncate">{page.label}</span>
          </Link>
          <ul className="nav-sub">
            {subs.map((s) => (
              <li key={s.key}>
                <SubLink page={s} onNavigate={() => (hide(), onNavigate?.())} />
              </li>
            ))}
          </ul>
        </div>
      )}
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
