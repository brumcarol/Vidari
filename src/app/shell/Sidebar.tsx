import { Fragment, useRef, useState } from 'react'
import { usePageOrder } from '@/features/common/pageOrder'
import { Link, useRouterState } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { REVIEW_SUBPAGES } from '@/features/reviews/ReviewsHub'
import { childrenOf, groupByKey, NAV_GROUPS, pageByKey, pagesInGroup, type NavGroup, type PageDef } from '@/config/navigation'
import { DuoIcon } from '@/design-system/icons/Icon'
import { MoonPhaseIcon, Pentagram } from '@/design-system/icons/ornaments'
import { NO_ORNAMENT } from '@/design-system/icons/OrnamentView'
import { chosenPageColor, DECOR, pageIconColor, useGlobalTokens, usePageIcon } from '@/design-system/theme/decor'
import { MOON_PHASE_NAMES, brtISO, moonPhase, phaseNameOn } from '@/lib/moon'
import { useInboxCount } from '@/features/inbox/inbox'
import { cn } from '@/lib/cn'
import { useUI } from '../ui-store'
import { StudyMenu, useInStudies } from './StudyMenu'
import { useCollection } from '@/data/hooks'
import type { StudyArea } from '@/domain/entities'

/**
 * Menu A, claro e etéreo: grupos que recolhem na setinha (o estado fica salvo),
 * ícones duotom e subpáginas. Recolhido, mostra só os ícones; passar o mouse
 * ou tocar numa página com subpáginas mostra as subpáginas ao lado.
 */
/** Chave do título “Pilares” na lista de grupos recolhidos. */
const PILLARS_KEY = 'pilares'
/** As partes do menu, na ordem de sempre (ela muda em “Mudar a ordem”); o Sistema fica sempre no fim. */
const MENU_SCOPE = '__menu'
const MENU_SECTIONS: Record<string, string> = { 'secao-estudos': 'estudos', 'secao-espiritualidade': 'espiritualidade' }
const MENU_BLOCKS = [...NAV_GROUPS.filter((g) => !g.page && g.key !== 'sistema').map((g) => g.key as string), PILLARS_KEY, ...Object.keys(MENU_SECTIONS)]

export function Sidebar({ collapsed, onNavigate, className }: { collapsed: boolean; onNavigate?: () => void; className?: string }) {
  const { closedGroups, toggleGroup, studyMenu, setStudyMenu } = useUI()
  const order = usePageOrder()
  const [arranging, setArranging] = useState(false)
  const blocks = order.sortedKeys(MENU_SCOPE, MENU_BLOCKS)
  const inStudies = useInStudies()
  // dentro de Estudos, o menu é o de Estudos (21/12)
  if (inStudies && studyMenu && !collapsed) return <StudyMenu onNavigate={onNavigate} className={className} />
  return (
    <nav aria-label="Menu principal" className={cn('menu-a flex h-full flex-col overflow-y-auto overflow-x-hidden text-menu-ink', collapsed ? 'is-collapsed w-[4.25rem] items-center px-2 py-4' : 'w-56 px-2.5 py-4', className)}>
      <div className={cn('flex items-center', collapsed ? 'mb-3 flex-col gap-3' : 'mb-1 justify-between gap-2 pl-2')}>
        <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5 text-ink no-underline" aria-label="VIDARI, ir para o Dashboard">
          <Pentagram className="h-7 w-7" />
          {!collapsed && <span className="font-display text-[1.6rem] font-bold tracking-[0.14em]">VIDARI</span>}
        </Link>
      </div>
      {!collapsed && <MenuOrnament />}
      {inStudies && !collapsed && (
        <button type="button" className="study-menu-open" onClick={() => setStudyMenu(true)}>
          Abrir o menu de Estudos <ChevronRight aria-hidden="true" />
        </button>
      )}

      {blocks.map((key, bi) => {
        const arrange = arranging ? { first: bi === 0, last: bi === blocks.length - 1, move: (d: -1 | 1) => order.moveKey(MENU_SCOPE, MENU_BLOCKS, key, d) } : undefined
        // os pilares ficam embaixo de um título “Pilares”, igual aos outros grupos (14/12); a setinha dele esconde todos
        if (key === PILLARS_KEY) {
          const pillars = NAV_GROUPS.filter((g) => g.page)
          if (collapsed)
            return (
              <Fragment key={key}>
                {pillars.map((g) => (
                  <PillarGroup key={g.key} group={g} page={pageByKey(g.page!)!} collapsed arranging={false} onNavigate={onNavigate} />
                ))}
              </Fragment>
            )
          const pillarsOpen = arranging || !closedGroups.includes(PILLARS_KEY)
          return (
            <div key={key} className="w-full">
              <GroupHead label="Pilares" open={pillarsOpen} listId="menu-grupo-pilares" onToggle={() => toggleGroup(PILLARS_KEY)} arrange={arrange} />
              {pillarsOpen && (
                <div id="menu-grupo-pilares" className="contents">
                  {pillars.map((g) => (
                    <PillarGroup key={g.key} group={g} page={pageByKey(g.page!)!} collapsed={false} arranging={arranging} onNavigate={onNavigate} />
                  ))}
                </div>
              )}
            </div>
          )
        }
        // Estudos e Espiritualidade: além de pilares, têm uma parte própria no menu (20/12); o nome abre a página principal
        const section = MENU_SECTIONS[key]
        if (section) {
          if (collapsed) return null
          const page = pageByKey(section)!
          return <SectionGroup key={key} sectionKey={key} group={groupByKey(page.group)!} page={page} arranging={arranging} arrange={arrange} onNavigate={onNavigate} />
        }
        const g = groupByKey(key as NavGroup['key'])
        if (!g) return null
        const pages = order.sorted(g.key, pagesInGroup(g.key))
        const open = collapsed || arranging || !closedGroups.includes(g.key)
        const listId = `menu-grupo-${g.key}`
        return (
          <div key={g.key} className={cn('w-full', collapsed && 'mt-2 border-t border-line pt-2 first-of-type:mt-0')}>
            {!collapsed && <GroupHead label={g.label} open={open} listId={listId} onToggle={() => toggleGroup(g.key)} arrange={arrange} />}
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
      {(() => {
        // o Sistema (grupo de uma página só) não ganha título: vira a última linha do menu, depois de um traço (14/12)
        const sys = pagesInGroup('sistema')
        if (!sys.length) return null
        if (collapsed)
          return (
            <div className="mt-auto w-full border-t border-line pt-2">
              <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                {sys.map((p) => (
                  <NavItem key={p.key} page={p} collapsed onNavigate={onNavigate} />
                ))}
              </ul>
            </div>
          )
        return (
          <div className="mt-auto w-full">
            <div className="nav-sep" aria-hidden="true" />
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
              {sys.map((p) => (
                <NavItem key={p.key} page={p} collapsed={false} onNavigate={onNavigate} />
              ))}
            </ul>
          </div>
        )
      })()}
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

/** O título de uma parte do menu (Organização, Pilares…), com as setinhas de mudar a ordem no modo “Mudar a ordem”. */
function GroupHead({ label, open, listId, onToggle, arrange }: { label: string; open: boolean; listId: string; onToggle: () => void; arrange?: Arrange }) {
  const head = (
    <button type="button" className="nav-group" aria-expanded={open} aria-controls={listId} onClick={onToggle}>
      <span className="nav-group-name">{label}</span>
      {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
    </button>
  )
  if (!arrange) return head
  return (
    <div className="flex items-center gap-0.5">
      <div className="min-w-0 flex-1">{head}</div>
      <MoveArrows label={label} arrange={arrange} />
    </div>
  )
}

/**
 * Parte própria de um pilar no menu (Estudos e Espiritualidade, 20/12): o nome, na cor do pilar, abre a página principal;
 * a setinha recolhe ou mostra as páginas de dentro (a mesma ordem das páginas do pilar).
 */
function SectionGroup({ sectionKey, group, page, arranging, arrange, onNavigate }: { sectionKey: string; group: NavGroup; page: PageDef; arranging: boolean; arrange?: Arrange; onNavigate?: () => void }) {
  const { closedGroups, toggleGroup } = useUI()
  const order = usePageOrder()
  const tokens = useGlobalTokens()
  const pages = order.sorted(page.key, pagesInGroup(group.key))
  const open = arranging || !closedGroups.includes(sectionKey)
  const listId = `menu-secao-${group.key}`
  return (
    <div className="w-full" style={{ '--pillar-c': pageIconColor(page, tokens) } as React.CSSProperties}>
      <div className="nav-section">
        <Link to={page.path} onClick={onNavigate} className="nav-section-name" activeOptions={{ exact: true, includeSearch: false }}>
          {group.label}
        </Link>
        <span className="nav-section-line" aria-hidden="true" />
        <button type="button" className="nav-sub-toggle" aria-expanded={open} aria-controls={listId} aria-label={`${open ? 'Esconder' : 'Mostrar'} as páginas de ${group.label}`} onClick={() => toggleGroup(sectionKey)}>
          {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
        </button>
        {arrange && <MoveArrows label={group.label} arrange={arrange} />}
      </div>
      {open && (
        <ul id={listId} className="m-0 flex list-none flex-col gap-0.5 p-0" aria-label={`Páginas de ${group.label}`}>
          {pages.map((p, i) => (
            <NavItem key={p.key} page={p} collapsed={false} onNavigate={onNavigate} arrange={arranging ? { first: i === 0, last: i === pages.length - 1, move: (d) => order.move(page.key, pages, p.key, d) } : undefined} />
          ))}
        </ul>
      )}
    </div>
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
  if (STUDY_NAV_AREA[page.key] && !collapsed) return <StudyNavItem page={page} area={STUDY_NAV_AREA[page.key]!} link={link} onNavigate={onNavigate} />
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

/** Terceiro nível do menu (20/12): os idiomas em Idiomas, as categorias em Pessoais e Curiosidades, os continentes em Países. */
const STUDY_NAV_AREA: Record<string, StudyArea> = { 'estudos-idiomas': 'idiomas', 'estudos-pessoais': 'pessoais', 'estudos-curiosidades': 'curiosidades', 'estudos-paises': 'paises' }

/** Começa fechado e abre sozinho quando você está naquela página; a setinha abre e fecha. */
function StudyNavItem({ page, area, link, onNavigate }: { page: PageDef; area: StudyArea; link: React.ReactNode; onNavigate?: () => void }) {
  const groups = useCollection('study_groups')
  const loc = useRouterState({ select: (s) => s.location })
  const here = loc.pathname === page.path
  const g = (loc.search as { g?: string }).g
  const [manual, setManual] = useState<boolean | null>(null)
  const kids = (groups.data ?? []).filter((x) => x.area === area && !x.parentId && !x.hidden).sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))
  if (!kids.length) return <li>{link}</li>
  const open = manual ?? here
  const listId = `menu-sub-${page.key}`
  return (
    <li>
      <div className="flex items-center gap-0.5">
        <div className="min-w-0 flex-1">{link}</div>
        <button type="button" className="nav-sub-toggle" aria-expanded={open} aria-controls={listId} aria-label={`${open ? 'Esconder' : 'Mostrar'} as partes de ${page.label}`} onClick={() => setManual(!open)}>
          {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
        </button>
      </div>
      {open && (
        <ul id={listId} className="nav-sub" aria-label={`Partes de ${page.label}`}>
          {kids.map((k) => {
            const current = here && g === k.id
            const mark = (k.meta.flag as string | undefined) ?? k.icon ?? null
            return (
              <li key={k.id}>
                <Link to={page.path} search={{ g: k.id } as never} onClick={onNavigate} className={cn('nav-item is-sub', current && 'is-current')} activeOptions={{ exact: true, includeSearch: true }} aria-current={current ? 'page' : undefined}>
                  <span className="nav-kid-mark" aria-hidden="true" style={{ '--k': k.color ?? (k.meta.colors as string[] | undefined)?.[0] ?? 'var(--estudos)' } as React.CSSProperties}>
                    {mark && !/^[a-z-]+$/.test(mark) ? mark : ''}
                  </span>
                  <span className="truncate">{k.name}</span>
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
