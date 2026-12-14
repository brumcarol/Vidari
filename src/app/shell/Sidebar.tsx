import { Fragment, useRef, useState } from 'react'
import { usePageOrder } from '@/features/common/pageOrder'
import { Link, useRouterState } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { REVIEW_SUBPAGES } from '@/features/reviews/ReviewsHub'
import { childrenOf, NAV_GROUPS, pageByKey, pagesInGroup, type NavGroup, type PageDef } from '@/config/navigation'
import { DuoIcon } from '@/design-system/icons/Icon'
import { MoonPhaseIcon, Pentagram } from '@/design-system/icons/ornaments'
import { NO_ORNAMENT } from '@/design-system/icons/OrnamentView'
import { chosenPageColor, DECOR, pageIconColor, useGlobalTokens, usePageIcon } from '@/design-system/theme/decor'
import { MOON_PHASE_NAMES, brtISO, moonPhase, phaseNameOn } from '@/lib/moon'
import { useInboxCount } from '@/features/inbox/inbox'
import { cn } from '@/lib/cn'
import { useUI } from '../ui-store'

/**
 * Menu A, claro e etéreo: grupos que recolhem na setinha (o estado fica salvo),
 * ícones duotom e subpáginas. Recolhido, mostra só os ícones; passar o mouse
 * ou tocar numa página com subpáginas mostra as subpáginas ao lado.
 */
/** Chave do título “Pilares” na lista de grupos recolhidos. */
const PILLARS_KEY = 'pilares'

export function Sidebar({ collapsed, onNavigate, className }: { collapsed: boolean; onNavigate?: () => void; className?: string }) {
  const { closedGroups, toggleGroup } = useUI()
  const order = usePageOrder()
  const [arranging, setArranging] = useState(false)
  return (
    <nav aria-label="Menu principal" className={cn('menu-a flex h-full flex-col overflow-y-auto overflow-x-hidden text-menu-ink', collapsed ? 'is-collapsed w-[4.25rem] items-center px-2 py-4' : 'w-56 px-2.5 py-4', className)}>
      <div className={cn('flex items-center', collapsed ? 'mb-3 flex-col gap-3' : 'mb-1 justify-between gap-2 pl-2')}>
        <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5 text-ink no-underline" aria-label="VIDARI, ir para o Dashboard">
          <Pentagram className="h-7 w-7" />
          {!collapsed && <span className="font-display text-[1.6rem] font-bold tracking-[0.14em]">VIDARI</span>}
        </Link>
      </div>
      {!collapsed && <MenuOrnament />}

      {NAV_GROUPS.map((g) => {
        const main = g.page ? pageByKey(g.page) : undefined
        // pilar: o nome abre a página do pilar e a setinha (separada) abre as páginas de dentro; a ordem delas é a do pilar
        if (main) {
          const first = NAV_GROUPS.find((x) => x.page)?.key === g.key
          // os pilares ficam embaixo de um título “Pilares”, igual aos outros grupos (14/12); a setinha dele esconde todos
          const pillarsOpen = collapsed || arranging || !closedGroups.includes(PILLARS_KEY)
          const group = pillarsOpen ? <PillarGroup group={g} page={main} collapsed={collapsed} arranging={arranging} onNavigate={onNavigate} /> : null
          if (!first || collapsed) return <Fragment key={g.key}>{group}</Fragment>
          return (
            <Fragment key={g.key}>
              <button type="button" className="nav-group" aria-expanded={pillarsOpen} aria-controls="menu-grupo-pilares" onClick={() => toggleGroup(PILLARS_KEY)}>
                <span className="nav-group-name">Pilares</span>
                {pillarsOpen ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
              </button>
              <div id="menu-grupo-pilares" className="contents">
                {group}
              </div>
            </Fragment>
          )
        }
        const pages = order.sorted(g.key, pagesInGroup(g.key))
        // um grupo de uma página só (o Sistema) não ganha título: vira a última linha do menu, depois de um traço (14/12)
        if (pages.length === 1 && !collapsed)
          return (
            <div key={g.key} className={cn('w-full', g.key === 'sistema' && 'mt-auto')}>
              <div className="nav-sep" aria-hidden="true" />
              <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                <NavItem page={pages[0]!} collapsed={false} onNavigate={onNavigate} />
              </ul>
            </div>
          )
        const open = collapsed || arranging || !closedGroups.includes(g.key)
        const listId = `menu-grupo-${g.key}`
        return (
          <div key={g.key} className={cn('w-full', g.key === 'sistema' && 'mt-auto', collapsed && 'mt-2 border-t border-line pt-2 first-of-type:mt-0')}>
            {!collapsed && (
              <button type="button" className="nav-group" aria-expanded={open} aria-controls={listId} onClick={() => toggleGroup(g.key)}>
                <span className="nav-group-name">{g.label}</span>
                {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
              </button>
            )}
            {open && (
              <ul id={listId} className="m-0 flex list-none flex-col gap-0.5 p-0">
                {pages.map((p, i) => (
                  <NavItem
                    key={p.key}
                    page={p}
                    collapsed={collapsed}
                    onNavigate={onNavigate}
                    arrange={arranging ? { first: i === 0, last: i === pages.length - 1, move: (d) => order.move(g.key, pages, p.key, d) } : undefined}
                  />
                ))}
              </ul>
            )}
          </div>
        )
      })}
      {!collapsed && (
        <div className="menu-arrange">
          <button type="button" className={cn('menu-arrange-btn', arranging && 'is-on')} aria-pressed={arranging} onClick={() => setArranging(!arranging)}>
            {arranging ? <Check aria-hidden="true" /> : <ArrowUpDown aria-hidden="true" />}
            {arranging ? 'Pronto' : 'Mudar a ordem'}
          </button>
          {arranging && order.hasCustom && (
            <button type="button" className="menu-arrange-reset" onClick={order.reset}>
              Voltar à ordem de sempre
            </button>
          )}
        </div>
      )}
    </nav>
  )
}

/**
 * Um pilar no menu (14/12): o nome é um link para a página principal do pilar (o painel dele) e a setinha ao lado,
 * independente, recolhe ou mostra as páginas de dentro. Recolhido (só ícones), vira o ícone do pilar com as páginas ao lado.
 */
function PillarGroup({ group, page, collapsed, arranging, onNavigate }: { group: NavGroup; page: PageDef; collapsed: boolean; arranging: boolean; onNavigate?: () => void }) {
  const { closedGroups, toggleGroup } = useUI()
  const order = usePageOrder()
  const iconOf = usePageIcon()
  const tokens = useGlobalTokens()
  const pages = order.sorted(page.key, pagesInGroup(group.key))
  if (collapsed)
    return (
      <div className="mt-2 w-full border-t border-line pt-2">
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          <NavItem page={page} collapsed onNavigate={onNavigate} />
        </ul>
      </div>
    )
  const open = arranging || !closedGroups.includes(group.key)
  const listId = `menu-grupo-${group.key}`
  const accent = chosenPageColor(page, tokens)
  return (
    <div className="w-full" style={{ '--pillar-c': pageIconColor(page, tokens) } as React.CSSProperties}>
      <div className="nav-pillar">
        <Link to={page.path} onClick={onNavigate} className="nav-pillar-link" activeOptions={{ exact: true, includeSearch: false }} style={accent ? ({ '--nav-c': accent } as React.CSSProperties) : undefined}>
          <DuoIcon name={iconOf(page)} color={pageIconColor(page, tokens)} />
          <span className="truncate">{group.label}</span>
        </Link>
        {pages.length > 0 && (
          <button type="button" className="nav-sub-toggle" aria-expanded={open} aria-controls={listId} aria-label={`${open ? 'Esconder' : 'Mostrar'} as páginas de ${group.label}`} onClick={() => toggleGroup(group.key)}>
            {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
          </button>
        )}
      </div>
      {open && pages.length > 0 && (
        <ul id={listId} className="nav-pillar-pages">
          {pages.map((p, i) => (
            <NavItem key={p.key} page={p} collapsed={false} onNavigate={onNavigate} arrange={arranging ? { first: i === 0, last: i === pages.length - 1, move: (d) => order.move(page.key, pages, p.key, d) } : undefined} />
          ))}
        </ul>
      )}
    </div>
  )
}

/** Setinhas para subir e descer uma página no modo "Mudar a ordem". */
function MoveArrows({ label, arrange }: { label: string; arrange: Arrange }) {
  return (
    <span className="nav-move" role="group" aria-label={`Mudar a ordem de ${label}`}>
      <button type="button" disabled={arrange.first} onClick={() => arrange.move(-1)} aria-label={`Subir ${label}`}>
        <ArrowUp aria-hidden="true" />
      </button>
      <button type="button" disabled={arrange.last} onClick={() => arrange.move(1)} aria-label={`Descer ${label}`}>
        <ArrowDown aria-hidden="true" />
      </button>
    </span>
  )
}
type Arrange = { first: boolean; last: boolean; move: (d: -1 | 1) => void }

/** Bolinha discreta na borda do menu para encolher (só ícones) ou expandir. */
export function MenuEdgeToggle({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const label = collapsed ? 'Expandir menu' : 'Encolher menu'
  return (
    <button type="button" className="menu-edge-toggle" onClick={onToggle} aria-label={label} title={label} aria-expanded={!collapsed}>
      {collapsed ? <ChevronRight aria-hidden="true" /> : <ChevronLeft aria-hidden="true" />}
    </button>
  )
}

/** Enfeite abaixo do nome VIDARI: só a Lua (o ciclo ou a de hoje), o único ornamento que ela quis manter. */
function MenuOrnament() {
  const tokens = useGlobalTokens()
  const v = tokens[DECOR.menuOrnament] || 'moon-cycle'
  if (v === NO_ORNAMENT) return null
  if (v === 'moon-today') {
    const phase = moonPhase()
    return (
      <div className="orn menu-moon-today" title="Lua de hoje">
        <MoonPhaseIcon phase={phase} className="h-7 w-7" />
        <span>{phaseNameOn(brtISO(new Date()))}</span>
      </div>
    )
  }
  return <MoonCycle />
}

/** As 8 fases da Lua na ordem do ciclo (nova → minguante), desenhadas como se vê no hemisfério sul; a de hoje fica com um anel. */
export function MoonCycle() {
  const today = MOON_PHASE_NAMES.indexOf(phaseNameOn(brtISO(new Date())))
  return (
    <ol className="orn moon-cycle" aria-label={`Fases da Lua. Hoje: ${MOON_PHASE_NAMES[today]}`}>
      {Array.from({ length: 8 }, (_, i) => (
        <li key={i} className={cn(i === today && 'is-today')} title={MOON_PHASE_NAMES[i] + (i === today ? ' (hoje)' : '')}>
          <MoonPhaseIcon phase={i / 8} className="h-3.5 w-3.5" />
        </li>
      ))}
    </ol>
  )
}

function NavItem({ page, collapsed, onNavigate, arrange }: { page: PageDef; collapsed: boolean; onNavigate?: () => void; arrange?: Arrange }) {
  const iconOf = usePageIcon()
  const tokens = useGlobalTokens()
  const accent = chosenPageColor(page, tokens)
  const order = usePageOrder()
  const subs = order.sorted(page.key, childrenOf(page.key))
  const { closedSubs, toggleSubs } = useUI()
  const link = (
    <Link
      to={page.path}
      onClick={onNavigate}
      className={cn('nav-item relative', collapsed && 'is-icon')}
      // Avaliações geral: com uma subpágina aberta (?aba=), só a subpágina fica marcada
      activeOptions={{ exact: true, includeSearch: page.key === 'avaliacoes' && !collapsed }}
      title={collapsed ? page.label : undefined}
      aria-label={collapsed ? page.label : undefined}
      style={accent ? ({ '--nav-c': accent } as React.CSSProperties) : undefined}
    >
      <DuoIcon name={iconOf(page)} color={pageIconColor(page, tokens)} />
      {!collapsed && <span className="truncate">{page.label}</span>}
      {page.key === 'inbox' && <InboxBadge collapsed={collapsed} />}
    </Link>
  )
  if (arrange)
    return (
      <li>
        <div className="flex items-center gap-0.5">
          <div className="min-w-0 flex-1">{link}</div>
          <MoveArrows label={page.label} arrange={arrange} />
        </div>
        {subs.length > 0 && (
          <ul className="nav-sub">
            {subs.map((s, i) => (
              <li key={s.key} className="flex items-center gap-0.5">
                <div className="min-w-0 flex-1">
                  <SubLink page={s} onNavigate={onNavigate} />
                </div>
                <MoveArrows label={s.label} arrange={{ first: i === 0, last: i === subs.length - 1, move: (d) => order.move(page.key, subs, s.key, d) }} />
              </li>
            ))}
          </ul>
        )}
      </li>
    )
  if (page.key === 'avaliacoes' && !collapsed && !arrange) return <ReviewsNavItem page={page} link={link} onNavigate={onNavigate} />
  if (!subs.length)
    return (
      <li>
        {link}
      </li>
    )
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
  const link = (
    <Link to={page.path} onClick={onNavigate} className="nav-item is-sub" activeOptions={{ exact: true, includeSearch: false }} style={accent ? ({ '--nav-c': accent } as React.CSSProperties) : undefined}>
      <DuoIcon name={iconOf(page)} color={pageIconColor(page, tokens)} size="sm" />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate">{page.label}</span>
        {page.construction && <span className="nav-soon">em construção</span>}
      </span>
    </Link>
  )
  // só a Avaliações geral tem sub-subpáginas no menu; nas outras páginas a divisão fica em abas dentro da página (pedido de 07/12)
  return link
}

const REVIEW_SUB_ICONS: Record<string, string> = { escritas: 'notebook-pen', escrever: 'hourglass' }

/** Avaliações geral: Escritas e Para escrever aparecem no menu como as outras subpáginas (pedido de 07/12). */
function ReviewsNavItem({ page, link, onNavigate }: { page: PageDef; link: React.ReactNode; onNavigate?: () => void }) {
  const { closedSubs, toggleSubs } = useUI()
  const tokens = useGlobalTokens()
  const loc = useRouterState({ select: (s) => s.location })
  const here = loc.pathname === page.path
  const aba = (loc.search as { aba?: string }).aba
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
        <ul id={listId} className="nav-sub" aria-label={`Subpáginas de ${page.label}`}>
          {REVIEW_SUBPAGES.map((r) => {
            const current = here && aba === r.aba
            return (
              <li key={r.aba}>
                <Link to={page.path} search={{ aba: r.aba } as never} onClick={onNavigate} className={cn('nav-item is-sub', current && 'is-current')} activeOptions={{ exact: true, includeSearch: true }} aria-current={current ? 'page' : undefined}>
                  <DuoIcon name={REVIEW_SUB_ICONS[r.aba] ?? 'star'} color={pageIconColor(page, tokens)} size="sm" />
                  <span className="truncate">{r.label}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </li>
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
