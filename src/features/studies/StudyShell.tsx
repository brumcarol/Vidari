import { Fragment, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronDown, ChevronRight, FileText, PanelLeft, GraduationCap, BookOpen } from 'lucide-react'
import { STUDY_AREAS, type StudyArea, type StudyGroup, type StudyTopic } from '@/domain/entities'
import { AREA_ICONS, AREA_LABELS, languageTopics } from '@/domain/studies'
import { LEVELS } from '@/domain/studies-catalog'
import { cn } from '@/lib/cn'
import { StudyMenuButton } from '@/app/shell/StudyMenu'
import { HeaderFrame } from '../common/PageHeader'
import { ResizeHandle, useStoredSize } from '../common/Resize'
import type { StudyData } from './data'
import { AREA_TAB_COLORS } from './parts'
import { groupGlyph, topicGlyph } from './StudyIcons'

/**
 * As páginas gerais de Estudos com divisórias (21/12): Fichário, Materiais e Biblioteca.
 * Cada uma é a página geral e, ao mesmo tempo, a página de cada parte (área › idioma, categoria ou continente › nível › tópico),
 * escolhida na árvore do lado; a parte escolhida vai para o endereço (?a=&g=&l=&t=), então dá para voltar nela e abrir pelo menu.
 */
export type StudySel = { a?: StudyArea; g?: string; l?: string; t?: string }

export type TreeNode = { key: string; label: string; mark?: ReactNode; sel: StudySel; kids: TreeNode[]; count: number; muted?: boolean; color?: string }

const markOf = (g: StudyGroup) => groupGlyph(g, 'continent-shape is-mini') ?? <BookOpen className="fch-mark-ico" />

/** A árvore: áreas › idiomas, categorias, continentes › (níveis, nos idiomas) › subcategorias › tópicos › subtópicos. */
export function buildStudyTree(data: StudyData, opts: { topics: boolean; count: (t: StudyTopic) => number; hasNote?: (t: StudyTopic) => boolean }): TreeNode[] {
  const { groups, topics } = data
  const kidsOf = new Map<string, StudyTopic[]>()
  for (const t of topics) if (t.parentId) kidsOf.set(t.parentId, [...(kidsOf.get(t.parentId) ?? []), t])
  const topicNode = (t: StudyTopic, base: StudySel): TreeNode => {
    const kids = (kidsOf.get(t.id) ?? []).map((k) => topicNode(k, base))
    return { key: `t:${t.id}`, label: t.title, mark: topicGlyph(t), sel: { ...base, t: t.id }, kids, count: opts.count(t) + kids.reduce((s, k) => s + k.count, 0), muted: opts.hasNote ? !opts.hasNote(t) : false }
  }
  const sum = (ns: TreeNode[]) => ns.reduce((s, n) => s + n.count, 0)
  const groupNode = (g: StudyGroup, area: StudyArea, base: StudySel): TreeNode => {
    if (area === 'idiomas' && !g.parentId) {
      const mine = languageTopics(g, groups, topics).filter((t) => !t.parentId)
      const sel = { a: area, g: g.id }
      const lv: TreeNode[] = LEVELS.filter((L) => mine.some((t) => t.level === L.key)).map((L) => {
        const ts = mine.filter((t) => t.level === L.key).map((t) => topicNode(t, { ...sel, l: L.key }))
        return { key: `l:${g.id}:${L.key}`, label: `${L.name} · ${L.label}`, mark: <GraduationCap className="fch-mark-ico" />, sel: { ...sel, l: L.key }, kids: opts.topics ? ts : [], count: sum(ts) }
      })
      const loose = mine.filter((t) => !t.level).map((t) => topicNode(t, sel))
      return { key: `g:${g.id}`, label: g.name, mark: markOf(g), color: g.color ?? undefined, sel, kids: [...lv, ...(opts.topics ? loose : [])], count: sum(lv) + sum(loose) }
    }
    const sel = { ...base, a: area, g: g.id }
    const sub = groups.filter((x) => x.parentId === g.id).map((x) => groupNode(x, area, sel))
    const ts = topics.filter((t) => t.groupId === g.id && !t.parentId).map((t) => topicNode(t, sel))
    return { key: `g:${g.id}`, label: g.name, mark: markOf(g), color: g.color ?? undefined, sel, kids: [...sub, ...(opts.topics ? ts : [])], count: sum(sub) + sum(ts) }
  }
  return STUDY_AREAS.map((area) => {
    const sel = { a: area }
    const gs = groups.filter((g) => g.area === area && !g.parentId).map((g) => groupNode(g, area, sel))
    const loose = topics.filter((t) => t.area === area && !t.groupId && !t.parentId).map((t) => topicNode(t, sel))
    return { key: `a:${area}`, label: AREA_LABELS[area], mark: AREA_ICONS[area], color: AREA_TAB_COLORS[area], sel, kids: [...gs, ...(opts.topics ? loose : [])], count: sum(gs) + sum(loose) }
  })
}

const sameSel = (a: StudySel, b: StudySel) => (a.a ?? '') === (b.a ?? '') && (a.g ?? '') === (b.g ?? '') && (a.l ?? '') === (b.l ?? '') && (a.t ?? '') === (b.t ?? '')

/** O caminho (nós) até a parte escolhida. */
export function pathTo(nodes: TreeNode[], sel: StudySel): TreeNode[] {
  for (const n of nodes) {
    if (sameSel(n.sel, sel)) return [n]
    const deeper = pathTo(n.kids, sel)
    if (deeper.length) return [n, ...deeper]
  }
  return []
}

/** O tópico está dentro da parte escolhida? (área, idioma/categoria e os de dentro, nível, tópico e os subtópicos dele) */
export function topicIn(t: StudyTopic, sel: StudySel, data: StudyData): boolean {
  if (sel.a && t.area !== sel.a) return false
  if (sel.g) {
    let g = t.groupId ? data.groupById.get(t.groupId) : undefined
    let ok = false
    for (let i = 0; g && i < 6; i++) {
      if (g.id === sel.g) ok = true
      g = g.parentId ? data.groupById.get(g.parentId) : undefined
    }
    if (!ok) return false
  }
  if (sel.l) {
    let top: StudyTopic | undefined = t
    for (let i = 0; top?.parentId && i < 12; i++) top = data.topicById.get(top.parentId)
    if ((top?.level ?? t.level) !== sel.l) return false
  }
  if (sel.t) {
    let x: StudyTopic | undefined = t
    for (let i = 0; x && i < 12; i++) {
      if (x.id === sel.t) return true
      x = x.parentId ? data.topicById.get(x.parentId) : undefined
    }
    return false
  }
  return true
}

/** A árvore do lado (as divisórias). */
function Tree({ nodes, sel, onSel, label, rootLabel, rootCount, color }: { nodes: TreeNode[]; sel: StudySel; onSel: (s: StudySel) => void; label: string; rootLabel: string; rootCount: number; color: string }) {
  const onPath = useMemo(() => new Set(pathTo(nodes, sel).map((n) => n.key)), [nodes, sel])
  // aberto: o caminho da parte escolhida e o que ela abriu; fechado: o que ela fechou
  const [opened, setOpened] = useState<string[]>([])
  const [shut, setShut] = useState<string[]>([])
  const isOpen = (k: string) => !shut.includes(k) && (onPath.has(k) || opened.includes(k))
  const flip = (k: string) => {
    const now = isOpen(k)
    setShut((x) => (now ? [...x, k] : x.filter((y) => y !== k)))
    setOpened((x) => (now ? x.filter((y) => y !== k) : [...x, k]))
  }
  const row = (n: TreeNode, depth: number): ReactNode => {
    const open = n.kids.length > 0 && isOpen(n.key)
    const on = sameSel(n.sel, sel)
    return (
      <Fragment key={n.key}>
        <li className={cn('fch-row', on && 'is-on', n.muted && 'is-muted', depth === 0 && 'is-area')} style={{ '--d': depth, ...(n.color && { '--c': n.color }) } as CSSProperties}>
          {n.kids.length ? (
            <button type="button" className="nbp-caret" aria-expanded={open} aria-label={`${open ? 'Fechar' : 'Abrir'} ${n.label}`} onClick={() => flip(n.key)}>
              {open ? <ChevronDown aria-hidden /> : <ChevronRight aria-hidden />}
            </button>
          ) : (
            <span className="nbp-caret" aria-hidden />
          )}
          <button
            type="button"
            className="fch-name"
            aria-pressed={on}
            onClick={() => {
              onSel(n.sel)
              if (shut.includes(n.key)) setShut((x) => x.filter((y) => y !== n.key))
            }}
          >
            {n.mark ? <span className="fch-mark" aria-hidden>{n.mark}</span> : n.sel.t ? <FileText aria-hidden /> : null}
            <span className="truncate">{n.label}</span>
            {n.count > 0 && <small>{n.count}</small>}
          </button>
        </li>
        {open && n.kids.map((k) => row(k, depth + 1))}
      </Fragment>
    )
  }
  return (
    <nav className="fch-tree-nav" aria-label={label}>
      <ul className="nbp-list">
        <li className={cn('fch-row is-area', !sel.a && 'is-on')} style={{ '--d': 0, '--c': color } as CSSProperties}>
          <span className="nbp-caret" aria-hidden />
          <button type="button" className="fch-name" aria-pressed={!sel.a} onClick={() => onSel({})}>
            <span className="truncate">{rootLabel}</span>
            {rootCount > 0 && <small>{rootCount}</small>}
          </button>
        </li>
        {nodes.map((n) => row(n, 0))}
      </ul>
    </nav>
  )
}

/**
 * A página em tela inteira com a árvore do lado (como a página inteira do caderno, que ela amou):
 * caminho no topo, título, ferramentas e o conteúdo. A árvore e a página mudam de largura arrastando a beirada.
 */
export function StudyShell({ id, color, nodes, sel, onSel, treeLabel, rootLabel, rootCount, crumbs, title, tools, back, children }: { id: string; color: string; nodes: TreeNode[]; sel: StudySel; onSel: (s: StudySel) => void; treeLabel: string; rootLabel: string; rootCount: number; crumbs: { label: string; sel?: StudySel; to?: string }[]; title: ReactNode; tools?: ReactNode; back?: ReactNode; children: ReactNode }) {
  const tree = useStoredSize(`${id}-arvore`, 272, 200, 480)
  const [treeOpen, setTreeOpen] = useState(false)
  return (
    <div className="fch" style={{ '--c': color, '--tree-w': `${tree.size}px` } as CSSProperties}>
      <aside className={cn('fch-tree', treeOpen && 'is-open')}>
        <Tree nodes={nodes} sel={sel} onSel={(s) => (onSel(s), setTreeOpen(false))} label={treeLabel} rootLabel={rootLabel} rootCount={rootCount} color={color} />
      </aside>
      <ResizeHandle label="Largura das divisórias" {...tree} className="fch-tree-rs" />
      <div className="fch-main">
        <div className="fch-head">
          <HeaderFrame
            className="is-inset"
            level={crumbs.length > 3 ? 3 : 2}
            color={color}
            icon="archive"
            crumbs={
              <nav className="page-crumbs fch-crumbs" aria-label="Onde você está">
                {crumbs.map((c, i) => (
                  <Fragment key={i}>
                    {i > 0 && <ChevronRight className="page-crumbs-sep" aria-hidden />}
                    {i === crumbs.length - 1 ? (
                      <span aria-current="page">{c.label}</span>
                    ) : c.to ? (
                      <Link to={c.to as never}>{c.label}</Link>
                    ) : (
                      <button type="button" className="fch-crumb" onClick={() => c.sel && onSel(c.sel)}>
                        {c.label}
                      </button>
                    )}
                  </Fragment>
                ))}
              </nav>
            }
          >
            <div className="fch-title-row">
              <button type="button" className="nb-tool fch-tree-btn" aria-expanded={treeOpen} onClick={() => setTreeOpen(!treeOpen)}>
                <PanelLeft aria-hidden /> Divisórias
              </button>
              <h1 className="fch-title">{title}</h1>
              <StudyMenuButton />
            </div>
          </HeaderFrame>
          {back}
          {tools && <div className="fch-tools">{tools}</div>}
        </div>
        {children}
      </div>
    </div>
  )
}

/** O nome da parte escolhida (para o título: “Fichário de Inglês”). */
export function selName(nodes: TreeNode[], sel: StudySel, data: StudyData): string | null {
  if (!sel.a) return null
  const p = pathTo(nodes, sel).filter((n) => !n.sel.t)
  const last = p[p.length - 1]
  // nível de idioma: “Inglês A1”
  if (last?.key.startsWith('l:') && p.length > 1) return `${p[p.length - 2]!.label} ${sel.l}`
  if (last) return last.label
  if (sel.t) return data.topicById.get(sel.t)?.title ?? null
  if (sel.g) return data.groupById.get(sel.g)?.name ?? null
  return AREA_LABELS[sel.a]
}
