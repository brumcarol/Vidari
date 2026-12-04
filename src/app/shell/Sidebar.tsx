import { useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronDown, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { childrenOf, NAV_GROUPS, pagesInGroup, type PageDef } from '@/config/navigation'
import { DuoIcon } from '@/design-system/icons/Icon'
import { MoonPhaseIcon, Pentagram, Sprig } from '@/design-system/icons/ornaments'
import { NO_ORNAMENT, OrnamentView } from '@/design-system/icons/OrnamentView'
import { chosenPageColor, DECOR, pageIconColor, useGlobalTokens, usePageIcon } from '@/design-system/theme/decor'
import { moonPhase, moonPhaseName } from '@/lib/moon'
import { useInboxCount } from '@/features/inbox/inbox'
import { cn } from '@/lib/cn'
import { useUI } from '../ui-store'

/**
 * Menu A, claro e etéreo: grupos que recolhem na setinha (o estado fica salvo),
 * ícones duotom e subpáginas. Recolhido, mostra só os ícones; passar o mouse
 * ou tocar numa página com subpáginas mostra as subpáginas ao lado.
 */
export function Sidebar({ collapsed, onToggle, onNavigate, className }: { collapsed: boolean; onToggle?: () => void; onNavigate?: () => void; className?: string }) {
  const { closedGroups, toggleGroup } = useUI()
  return (
    <nav aria-label="Menu principal" className={cn('menu-a flex h-full flex-col overflow-y-auto overflow-x-hidden text-menu-ink', collapsed ? 'is-collapsed w-[4.25rem] items-center px-2 py-4' : 'w-64 px-3 py-4', className)}>
      <div className={cn('flex items-center', collapsed ? 'mb-3 flex-col gap-3' : 'mb-1 justify-between gap-2 pl-2')}>
        <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5 text-ink no-underline" aria-label="VIDARI, ir para o Dashboard">
          <Pentagram className="h-7 w-7" />
          {!collapsed && <span className="font-display text-[1.6rem] font-bold tracking-[0.14em]">VIDARI</span>}
        </Link>
        {onToggle && (
          <button type="button" className="menu-toggle" onClick={onToggle} aria-label={collapsed ? 'Expandir menu' : 'Encolher menu'} title={collapsed ? 'Expandir menu' : 'Encolher menu'} aria-expanded={!collapsed}>
            {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
          </button>
        )}
      </div>
      {!collapsed && <MenuOrnament />}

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

/** Enfeite abaixo do nome VIDARI: escolhido em Personalizar › Ornamentos. */
function MenuOrnament() {
  const tokens = useGlobalTokens()
  const v = tokens[DECOR.menuOrnament] || 'moon-cycle'
  if (v === NO_ORNAMENT) return null
  if (v === 'moon-cycle') return <MoonCycle />
  if (v === 'moon-today') {
    const phase = moonPhase()
    return (
      <div className="orn menu-moon-today" title="Lua de hoje">
        <MoonPhaseIcon phase={phase} className="h-7 w-7" />
        <span>{moonPhaseName(phase)}</span>
      </div>
    )
  }
  return (
    <div className="orn mb-1 flex justify-center px-2">
      <OrnamentView value={v} className="h-9 w-36" />
    </div>
  )
}

/** As 8 fases da Lua na ordem do ciclo (nova → minguante), desenhadas como se vê no hemisfério sul; a de hoje fica com um anel. */
export function MoonCycle() {
  const today = Math.round(moonPhase() * 8) % 8
  return (
    <ol className="orn moon-cycle" aria-label={`Fases da Lua. Hoje: ${moonPhaseName(today / 8)}`}>
      {Array.from({ length: 8 }, (_, i) => (
        <li key={i} className={cn(i === today && 'is-today')} title={moonPhaseName(i / 8) + (i === today ? ' (hoje)' : '')}>
          <MoonPhaseIcon phase={i / 8} className="h-3.5 w-3.5" />
        </li>
      ))}
    </ol>
  )
}

function NavItem({ page, collapsed, onNavigate }: { page: PageDef; collapsed: boolean; onNavigate?: () => void }) {
  const iconOf = usePageIcon()
  const tokens = useGlobalTokens()
  const accent = chosenPageColor(page, tokens)
  const subs = childrenOf(page.key)
  const { closedSubs, toggleSubs } = useUI()
  const link = (
    <Link
      to={page.path}
      onClick={onNavigate}
      className={cn('nav-item relative', collapsed && 'is-icon')}
      activeOptions={{ exact: true, includeSearch: false }}
      title={collapsed ? page.label : undefined}
      aria-label={collapsed ? page.label : undefined}
      style={accent ? ({ '--nav-c': accent } as React.CSSProperties) : undefined}
    >
      <DuoIcon name={iconOf(page)} color={pageIconColor(page, tokens)} />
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
  const tokens = useGlobalTokens()
  const accent = chosenPageColor(page, tokens)
  return (
    <Link to={page.path} onClick={onNavigate} className="nav-item is-sub" activeOptions={{ exact: true, includeSearch: false }} style={accent ? ({ '--nav-c': accent } as React.CSSProperties) : undefined}>
      <DuoIcon name={iconOf(page)} color={pageIconColor(page, tokens)} size="sm" />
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
  const tokens = useGlobalTokens()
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
        <DuoIcon name={iconOf(page)} color={pageIconColor(page, tokens)} />
      </button>
      {pos && (
        <div className="nav-flyout" style={{ top: pos.top, left: pos.left }} role="group" aria-label={`${page.label} e subpáginas`}>
          <Link to={page.path} onClick={() => (hide(), onNavigate?.())} className="nav-item" activeOptions={{ exact: true, includeSearch: false }}>
            <DuoIcon name={iconOf(page)} color={pageIconColor(page, tokens)} />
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
