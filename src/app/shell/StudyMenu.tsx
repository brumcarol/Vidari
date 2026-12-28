import { useEffect, useMemo, type CSSProperties, type ReactNode } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { Link, useRouterState } from '@tanstack/react-router'
import { ArrowLeft, BookOpen, ChevronDown, ChevronRight, FileText, GraduationCap } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { DuoIcon } from '@/design-system/icons/Icon'
import { pageIconColor, useGlobalTokens, usePageIcon } from '@/design-system/theme/decor'
import { useCollection } from '@/data/hooks'
import { STUDY_AREAS, type StudyArea, type StudyGroup, type StudyTopic } from '@/domain/entities'
import { AREA_ICONS, AREA_LABELS, AREA_PATHS, byPosition, languageTopics } from '@/domain/studies'
import { LEVELS } from '@/domain/studies-catalog'
import { cn } from '@/lib/cn'
import { useUI } from '../ui-store'
import { MenuRail, RailGroup, RailLink, RailPage } from './MenuRail'
import { groupGlyph, topicGlyph } from '@/features/studies/StudyIcons'

/**
 * O menu de Estudos (21/12): dentro de Estudos, o menu lateral vira o de Estudos, no mesmo jeito do menu principal:
 * cada área é uma parte (Idiomas, Estudos Pessoais, Curiosidades, Países); dentro dela, os idiomas, as categorias ou os continentes;
 * dentro deles, os tópicos; e dentro dos tópicos, os subtópicos e os subtópicos dos subtópicos, cada um com a sua setinha.
 * “Menu geral” volta para o menu de sempre.
 */

/** O que ela abriu (true) ou fechou (false) no menu de Estudos; o resto segue o padrão: áreas abertas e o caminho do tópico aberto. */
const useStudyMenuState = create<{ seen: Record<string, boolean>; set: (k: string, open: boolean) => void; reveal: (keys: string[]) => void }>()(
  persist(
    (set) => ({
      seen: {},
      set: (k, open) => set((s) => ({ seen: { ...s.seen, [k]: open } })),
      reveal: (keys) => set((s) => (keys.some((k) => s.seen[k] === false) ? { seen: Object.fromEntries(Object.entries(s.seen).filter(([k, v]) => v || !keys.includes(k))) } : s)),
    }),
    { name: 'vidari:menu-estudos-2' },
  ),
)

const STUDY_PAGES = ['estudos-fichario', 'estudos-materiais', 'estudos-biblioteca', 'estudos-calendario']

/** Está numa página de Estudos (as páginas do pilar ou a página de um tópico)? */
export function useInStudies() {
  const path = useRouterState({ select: (s) => s.location.pathname })
  return path.startsWith('/pilares/estudos') || path.startsWith('/ver/estudo/')
}

type Node = { key: string; label: string; link?: ReactNode; kids: () => Node[] }

/** O símbolo de uma parte: bandeira, continente, ícone ou livro. */
const groupMark = (g: StudyGroup) => {
  const m = (g.meta.flag as string | undefined) ?? g.icon ?? ''
  const color = g.color ?? (g.meta.colors as string[] | undefined)?.[0] ?? 'var(--estudos)'
  if (m && /^[a-z-]+$/.test(m)) return <DuoIcon name={m} color={color} size="sm" className="study-nav-icon" />
  const glyph = groupGlyph(g, 'continent-shape is-mini')
  if (glyph) return <span className="study-nav-emoji" aria-hidden>{glyph}</span>
  return <DuoIcon name="book-open" color={color} size="sm" className="study-nav-icon" />
}

export function StudyMenu({ collapsed, ...props }: { collapsed?: boolean; onNavigate?: () => void; className?: string }) {
  return collapsed ? <StudyRail {...props} /> : <StudyFull {...props} />
}

/** O menu encolhido: as páginas de Estudos e as partes de cada área, só com os ícones. */
function StudyRail({ onNavigate, className }: { onNavigate?: () => void; className?: string }) {
  const setStudyMenu = useUI((s) => s.setStudyMenu)
  const groupsQ = useCollection('study_groups')
  const groups = useMemo(() => (groupsQ.data ?? []).filter((g) => !g.deletedAt && !g.hidden && !g.parentId).sort(byPosition), [groupsQ.data])
  return (
    <MenuRail home={pageByKey('estudos')!} onGeneral={() => setStudyMenu(false)} onNavigate={onNavigate} className={className}>
      <RailGroup label="Páginas de Estudos">
        {STUDY_PAGES.map((k) => pageByKey(k)).map((p) => p && <RailPage key={p.key} page={p} exactSearch onNavigate={onNavigate} />)}
      </RailGroup>
      {STUDY_AREAS.map((area) => (
        <RailGroup key={area} label={AREA_LABELS[area]}>
          <RailLink to={AREA_PATHS[area]} label={AREA_LABELS[area]} exactSearch onNavigate={onNavigate}>
            <span className="study-nav-emoji" aria-hidden>{AREA_ICONS[area]}</span>
          </RailLink>
          {groups.filter((g) => g.area === area).map((g) => (
            <RailLink key={g.id} to={AREA_PATHS[area]} search={{ g: g.id }} label={g.name} exactSearch onNavigate={onNavigate}>
              {groupMark(g)}
            </RailLink>
          ))}
        </RailGroup>
      ))}
    </MenuRail>
  )
}

function StudyFull({ onNavigate, className }: { onNavigate?: () => void; className?: string }) {
  const setStudyMenu = useUI((s) => s.setStudyMenu)
  const groupsQ = useCollection('study_groups')
  const topicsQ = useCollection('study_topics')
  const iconOf = usePageIcon()
  const tokens = useGlobalTokens()
  const seen = useStudyMenuState((x) => x.seen)
  const setSeen = useStudyMenuState((x) => x.set)
  const reveal = useStudyMenuState((x) => x.reveal)
  const path = useRouterState({ select: (s) => s.location.pathname })
  const home = pageByKey('estudos')!
  const groups = useMemo(() => (groupsQ.data ?? []).filter((g) => !g.deletedAt && !g.hidden).sort(byPosition), [groupsQ.data])
  const topics = useMemo(() => (topicsQ.data ?? []).filter((t) => !t.deletedAt).sort(byPosition), [topicsQ.data])

  // o caminho do tópico aberto fica aberto no menu
  const CUR = ['/ver/estudo/', '/pilares/estudos/caderno/'].find((x) => path.startsWith(x))
  const currentId = CUR ? path.slice(CUR.length).split('/')[0] : null
  const onPath = useMemo(() => {
    const keys = new Set<string>()
    let t = currentId ? topics.find((x) => x.id === currentId) : undefined
    let guard = 0
    while (t && guard++ < 12) {
      keys.add(`t:${t.id}`)
      if (!t.parentId) break
      t = topics.find((x) => x.id === t!.parentId)
    }
    if (t) {
      const g = groups.find((x) => x.id === t!.groupId)
      if (g) keys.add(`g:${g.id}`)
      if (g?.parentId) keys.add(`g:${g.parentId}`)
      if (t.level && g) keys.add(`l:${g.parentId ?? g.id}:${t.level}`)
    }
    return keys
  }, [currentId, topics, groups])
  // ao abrir outro tópico, o caminho dele aparece, mesmo que ela tenha fechado antes
  useEffect(() => {
    if (onPath.size) reveal([...onPath])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId, onPath.size])
  const isOpen = (key: string, def: boolean) => seen[key] ?? (def || onPath.has(key))

  const topicNode = (t: StudyTopic): Node => ({
    key: `t:${t.id}`,
    label: t.title,
    link: (
      <Link to="/ver/$tipo/$id" params={{ tipo: 'estudo', id: t.id } as never} onClick={onNavigate} className={cn('nav-item is-sub', currentId === t.id && 'active')} aria-current={currentId === t.id ? 'page' : undefined}>
        {topicGlyph(t) ? <span className="nav-kid-mark is-plain" aria-hidden>{topicGlyph(t)}</span> : <FileText className="study-nav-page" aria-hidden />}
        <span className="truncate">{t.title}</span>
      </Link>
    ),
    kids: () => topics.filter((x) => x.parentId === t.id).map(topicNode),
  })
  const groupLink = (g: StudyGroup, area: StudyArea) => (
    <Link to={AREA_PATHS[area] as never} search={{ g: g.parentId ?? g.id } as never} onClick={onNavigate} className="nav-item is-sub" activeOptions={{ exact: true, includeSearch: true }}>
      {groupMark(g)}
      <span className="truncate">{g.name}</span>
    </Link>
  )
  const groupNode = (g: StudyGroup, area: StudyArea): Node => {
    if (area === 'idiomas' && !g.parentId) {
      // idioma › nível › tópicos
      const mine = languageTopics(g, groups, topics).filter((t) => !t.parentId)
      return {
        key: `g:${g.id}`,
        label: g.name,
        link: groupLink(g, area),
        kids: () => [
          ...LEVELS.filter((L) => mine.some((t) => t.level === L.key)).map((L) => ({
            key: `l:${g.id}:${L.key}`,
            label: `${L.name} · ${L.label}`,
            kids: () => mine.filter((t) => t.level === L.key).map(topicNode),
          })),
          ...mine.filter((t) => !t.level).map(topicNode),
        ],
      }
    }
    return {
      key: `g:${g.id}`,
      label: g.name,
      link: groupLink(g, area),
      kids: () => [...groups.filter((x) => x.parentId === g.id).map((x) => groupNode(x, area)), ...topics.filter((t) => t.groupId === g.id && !t.parentId).map(topicNode)],
    }
  }

  const row = (n: Node, depth: number): ReactNode => {
    const kids = n.kids()
    const open = kids.length > 0 && isOpen(n.key, false)
    const id = `menu-estudos-${n.key.replace(/[^a-z0-9]/gi, '-')}`
    return (
      <li key={n.key}>
        <div className="flex items-center gap-0.5">
          <div className="min-w-0 flex-1">
            {n.link ?? (
              <button type="button" className="nav-item is-sub study-nav-level w-full border-0 bg-transparent" aria-expanded={open} aria-controls={id} onClick={() => setSeen(n.key, !open)}>
                {n.key.startsWith('l:') && <GraduationCap className="study-nav-page" aria-hidden />}
                <span className="truncate">{n.label}</span>
              </button>
            )}
          </div>
          {kids.length > 0 && (
            <button type="button" className="nav-sub-toggle" aria-expanded={open} aria-controls={id} aria-label={`${open ? 'Esconder' : 'Mostrar'} o que tem dentro de ${n.label}`} onClick={() => setSeen(n.key, !open)}>
              {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
            </button>
          )}
        </div>
        {open && (
          <ul id={id} className={cn('nav-sub', depth > 2 && 'is-deep')}>
            {kids.map((k) => row(k, depth + 1))}
          </ul>
        )}
      </li>
    )
  }

  return (
    <nav aria-label="Menu de Estudos" className={cn('menu-a study-menu flex h-full flex-col overflow-y-auto overflow-x-hidden px-2.5 py-4 text-menu-ink', className)} style={{ '--pillar-c': pageIconColor(home, tokens) } as CSSProperties}>
      <button type="button" className="study-menu-back" onClick={() => setStudyMenu(false)}>
        <ArrowLeft aria-hidden /> Menu geral
      </button>
      <Link to={home.path} onClick={onNavigate} className="study-menu-title" activeOptions={{ exact: true, includeSearch: false }}>
        <DuoIcon name={iconOf(home)} color={pageIconColor(home, tokens)} />
        <span>Estudos</span>
      </Link>
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0" aria-label="Páginas de Estudos">
        {STUDY_PAGES.map((k) => pageByKey(k)).filter(Boolean).map((p) => {
          // Fichário, Materiais e Biblioteca: a página geral e, na setinha, a de cada área e de cada idioma, categoria ou continente
          const scoped = p!.key !== 'estudos-calendario'
          const key = `p:${p!.key}`
          const open = scoped && isOpen(key, false)
          const id = `menu-estudos-${p!.key}`
          return (
            <li key={p!.key}>
              <div className="flex items-center gap-0.5">
                <div className="min-w-0 flex-1">
                  <Link to={p!.path} onClick={onNavigate} className="nav-item" activeOptions={{ exact: true, includeSearch: true }}>
                    <DuoIcon name={iconOf(p!)} color={pageIconColor(p!, tokens)} />
                    <span className="truncate">{p!.label}</span>
                  </Link>
                </div>
                {scoped && (
                  <button type="button" className="nav-sub-toggle" aria-expanded={open} aria-controls={id} aria-label={`${open ? 'Esconder' : 'Mostrar'} as partes de ${p!.label}`} onClick={() => setSeen(key, !open)}>
                    {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
                  </button>
                )}
              </div>
              {open && (
                <ul id={id} className="nav-sub">
                  {STUDY_AREAS.map((area) =>
                    row(
                      {
                        key: `${key}:${area}`,
                        label: AREA_LABELS[area],
                        link: (
                          <Link to={p!.path as never} search={{ a: area } as never} onClick={onNavigate} className="nav-item is-sub" activeOptions={{ exact: true, includeSearch: true }}>
                            <span className="study-nav-emoji" aria-hidden>{AREA_ICONS[area]}</span>
                            <span className="truncate">{AREA_LABELS[area]}</span>
                          </Link>
                        ),
                        kids: () =>
                          groups
                            .filter((g) => g.area === area && !g.parentId)
                            .map((g) => ({
                              key: `${key}:g:${g.id}`,
                              label: g.name,
                              link: (
                                <Link to={p!.path as never} search={{ a: area, g: g.id } as never} onClick={onNavigate} className="nav-item is-sub" activeOptions={{ exact: true, includeSearch: true }}>
                                  {groupMark(g)}
                                  <span className="truncate">{g.name}</span>
                                </Link>
                              ),
                              kids: () => [],
                            })),
                      },
                      2,
                    ),
                  )}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
      {STUDY_AREAS.map((area) => {
        const key = `a:${area}`
        const open = isOpen(key, true)
        const id = `menu-estudos-${area}`
        const nodes: Node[] = [...groups.filter((g) => g.area === area && !g.parentId).map((g) => groupNode(g, area)), ...topics.filter((t) => t.area === area && !t.groupId && !t.parentId).map(topicNode)]
        return (
          <div key={area} className="w-full">
            <div className="nav-section">
              <Link to={AREA_PATHS[area] as never} onClick={onNavigate} className="nav-section-name" activeOptions={{ exact: true, includeSearch: false }}>
                {AREA_LABELS[area]}
              </Link>
              <span className="nav-section-line" aria-hidden="true" />
              <button type="button" className="nav-sub-toggle" aria-expanded={open} aria-controls={id} aria-label={`${open ? 'Esconder' : 'Mostrar'} ${AREA_LABELS[area]}`} onClick={() => setSeen(key, !open)}>
                {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
              </button>
            </div>
            {open && (
              <ul id={id} className="m-0 flex list-none flex-col gap-0.5 p-0" aria-label={AREA_LABELS[area]}>
                {nodes.length ? nodes.map((n) => row(n, 1)) : <li className="study-menu-empty">Nada aqui ainda</li>}
              </ul>
            )}
          </div>
        )
      })}
    </nav>
  )
}

/** Botão “Menu de Estudos”, no cabeçalho das páginas de Estudos (21/12): traz o menu de Estudos para o lado (e abre o menu no celular). */
export function StudyMenuButton() {
  const { studyMenu, setStudyMenu, setMobileMenu } = useUI()
  const phone = typeof window !== 'undefined' && window.matchMedia('(max-width: 47.99rem)').matches
  if (studyMenu && !phone) return null
  return (
    <button
      type="button"
      className="study-menu-btn is-icon"
      aria-label="Abrir o menu de Estudos"
      title="Abrir o menu de Estudos"
      onClick={() => {
        setStudyMenu(true)
        if (phone) setMobileMenu(true)
      }}
    >
      <BookOpen aria-hidden />
    </button>
  )
}
