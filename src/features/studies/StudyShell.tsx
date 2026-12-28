import { Fragment, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { Archive, ChevronDown, ChevronRight, FileText, PanelLeft, PanelLeftClose, PanelLeftOpen, GraduationCap, BookOpen, Plus } from 'lucide-react'
import { STUDY_AREAS, type StudyArea, type StudyGroup, type StudyTopic } from '@/domain/entities'
import { AREA_ICONS, AREA_LABELS, languageTopics } from '@/domain/studies'
import { LEVELS } from '@/domain/studies-catalog'
import { cn } from '@/lib/cn'
import { SearchBox } from '../common/SearchBox'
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
function Tree({ nodes, sel, onSel, label }: { nodes: TreeNode[]; sel: StudySel; onSel: (s: StudySel) => void; label: string }) {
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
            <span className="nbp-caret fch-dot" aria-hidden />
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
        {nodes.map((n) => row(n, 0))}
      </ul>
    </nav>
  )
}

/**
 * O Fichário em tela inteira (prévia de 27/12): a coluna clara do lado, com a busca, as favoritas, as divisórias e “+ Nova página”,
 * e a página branca à direita. No celular a coluna abre pelo botão “Divisórias”.
 */
export function StudyShell({ color, nodes, sel, onSel, q, onQ, favorites, onNew, open, onOpen, shut, onShut, children }: { /** no computador, a coluna encolhida só com os ícones */ shut: boolean; onShut: (shut: boolean) => void; color: string; nodes: TreeNode[]; sel: StudySel; onSel: (s: StudySel) => void; q: string; onQ: (v: string) => void; favorites: TreeNode[]; onNew: () => void; open: boolean; onOpen: (o: boolean) => void; children: ReactNode }) {
  const tree = useStoredSize('fichario-arvore', 264, 200, 480)
  const go = (s: StudySel) => (onSel(s), onOpen(false))
  return (
    <div className={cn('fch', shut && 'is-shut')} style={{ '--c': color, '--tree-w': `${tree.size}px` } as CSSProperties}>
      {shut && (
        <nav className="fch-rail" aria-label="Divisórias do fichário, encolhidas">
          <button type="button" aria-label="Abrir o menu do fichário" title="Abrir o menu" onClick={() => onShut(false)}>
            <PanelLeftOpen aria-hidden />
          </button>
          <button type="button" aria-label="Fichário" title="Fichário" aria-pressed={!sel.a} onClick={() => go({})}>
            <Archive aria-hidden />
          </button>
          {nodes.map((n) => (
            <button key={n.key} type="button" aria-label={n.label} title={n.label} aria-pressed={sel.a === n.sel.a} style={{ '--c': n.color } as CSSProperties} onClick={() => go(n.sel)}>
              {n.mark}
            </button>
          ))}
        </nav>
      )}
      <aside className={cn('fch-tree', open && 'is-open')} aria-label="Coluna do fichário">
        <button type="button" className="fch-shut" aria-label="Encolher o menu do fichário" title="Encolher o menu" onClick={() => onShut(true)}>
          <PanelLeftClose aria-hidden />
        </button>
        <button type="button" className={cn('fch-home', !sel.a && 'is-on')} aria-pressed={!sel.a} onClick={() => go({})}>
          <Archive aria-hidden /> Fichário
        </button>
        <SearchBox value={q} onChange={onQ} label="Buscar no fichário" placeholder="Buscar" />
        {favorites.length > 0 && (
          <nav aria-label="Páginas favoritas">
            <p className="fch-k">Favoritas</p>
            <ul className="nbp-list">
              {favorites.map((n) => (
                <li key={n.key} className={cn('fch-row', sameSel(n.sel, sel) && 'is-on')} style={{ '--d': 0 } as CSSProperties}>
                  <span className="nbp-caret fch-dot" aria-hidden />
                  <button type="button" className="fch-name" onClick={() => go(n.sel)}>
                    {n.mark ? <span className="fch-mark" aria-hidden>{n.mark}</span> : <FileText aria-hidden />}
                    <span className="truncate">{n.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <p className="fch-k">Divisórias</p>
        <Tree nodes={nodes} sel={sel} onSel={go} label="Divisórias do fichário" />
        <button type="button" className="fch-new" onClick={onNew}>
          <Plus aria-hidden /> Nova página
        </button>
      </aside>
      <ResizeHandle label="Largura das divisórias" {...tree} className="fch-tree-rs" />
      <div className="fch-main">{children}</div>
    </div>
  )
}

/** O botão que abre a coluna no celular. */
export function TreeButton({ open, onOpen }: { open: boolean; onOpen: (o: boolean) => void }) {
  return (
    <button type="button" className="nb-tool fch-tree-btn" aria-expanded={open} onClick={() => onOpen(!open)}>
      <PanelLeft aria-hidden /> Divisórias
    </button>
  )
}

/** Onde você está. */
export function ShellCrumbs({ crumbs, onSel }: { crumbs: { label: string; to?: string; sel?: StudySel }[]; onSel: (s: StudySel) => void }) {
  return (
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
  )
}

/** O nome da parte escolhida (para o título: “Inglês”). */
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
