import { useMemo, useState, type CSSProperties } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { ArrowLeft, Heart, Maximize2 } from 'lucide-react'
import { Button } from '@/design-system/components'
import type { StudyNote, StudyTopic } from '@/domain/entities'
import { AREA_LABELS, AREA_PATHS, excerpt, hasContent, STATUS_COLORS, STATUS_LABELS, STATUS_ORDER, STUDY_COLOR, topicPath, type Crumb } from '@/domain/studies'
import { matchesQuery } from '@/lib/search'
import { cn } from '@/lib/cn'
import { PillSelect } from '../common/Toolbar'
import { PageHeader } from '../common/PageHeader'
import { pageByKey } from '@/config/navigation'
import { SearchBox } from '../common/SearchBox'
import { ResizeHandle, useStoredSize } from '../common/Resize'
import { useOpenFullItem } from '../item/useOpenItem'
import { useStudyActions, useStudyData, useStudyNote, type StudyData } from './data'
import { WidthButton } from './NotebookLook'
import { DownloadMenu, noteSection } from './DownloadMenu'
import { Notebook } from './Notebook'
import { AREA_TAB_COLORS, MaterialsOverview, updatedLabel, WRAP } from './parts'
import { StudyLibrary } from './StudyLibrary'
import { buildStudyTree, pathTo, selName, StudyShell, topicIn, type StudySel, type TreeNode } from './StudyShell'
import { groupGlyph, topicGlyph } from './StudyIcons'

type Sort = 'atualizadas' | 'criadas' | 'az'
type Ficha = { topic: StudyTopic; note?: StudyNote; has: boolean; path: Crumb[]; excerpt: string; updatedAt: string }
const toReview = (f: Ficha) => f.has && f.topic.status === 'concluido' && !f.topic.reviewed
const PAGE = 60

/** O que vem no endereço: a parte escolhida na árvore. */
export function useStudySel(to: string): [StudySel, (s: StudySel) => void] {
  const sc = useSearch({ strict: false }) as StudySel
  const navigate = useNavigate()
  const sel: StudySel = { ...(sc.a && { a: sc.a }), ...(sc.g && { g: sc.g }), ...(sc.l && { l: sc.l }), ...(sc.t && { t: sc.t }) }
  return [sel, (s) => navigate({ to, search: s } as never)]
}

const findNode = (nodes: TreeNode[], key: string): TreeNode | undefined => {
  for (const n of nodes) {
    if (n.key === key) return n
    const k = findNode(n.kids, key)
    if (k) return k
  }
  return undefined
}

/** Caminho do topo: Início › Estudos › Fichário Geral › a parte escolhida, nível por nível. */
export function shellCrumbs(nodes: TreeNode[], sel: StudySel, general: string) {
  const p = pathTo(nodes, sel)
  return [{ label: 'Início', to: '/' }, { label: 'Estudos', to: '/pilares/estudos' }, { label: general, sel: {} }, ...p.map((n) => ({ label: n.label, sel: n.sel }))]
}

/**
 * Fichário (21/12): a página geral e a de cada parte, em tela inteira, como a página inteira do caderno.
 * A árvore do lado mostra todos os tópicos (até os sem anotação, mais apagadinhos) e os subtópicos;
 * escolher uma parte mostra as fichas dela, e escolher um tópico abre a ficha, que é o próprio caderno (dá para escrever ali).
 */
export function FicharioPage() {
  const data = useStudyData()
  const [sel, setSel] = useStudySel('/pilares/estudos/fichario')
  const nodes = useMemo(() => buildStudyTree(data, { topics: true, count: (t) => (hasContent(data.noteOf.get(t.id)?.blocks ?? []) ? 1 : 0), hasNote: (t) => hasContent(data.noteOf.get(t.id)?.blocks ?? []) }), [data])
  const name = selName(nodes, sel, data)
  const title = name ? `Fichário de ${name}` : 'Fichário Geral'
  const color = sel.a ? AREA_TAB_COLORS[sel.a] : STUDY_COLOR
  const rootCount = nodes.reduce((s, n) => s + n.count, 0)
  const topic = sel.t ? data.topicById.get(sel.t) : undefined
  return (
    <StudyShell
      id="fichario"
      color={color}
      nodes={nodes}
      sel={sel}
      onSel={setSel}
      treeLabel="Divisórias do fichário"
      rootLabel="Fichário Geral"
      rootCount={rootCount}
      crumbs={shellCrumbs(nodes, sel, 'Fichário Geral')}
      title={title}
      back={<AreaBack sel={sel} data={data} />}
    >
      {data.loading ? <p className="nbp-status">Abrindo o fichário…</p> : topic ? <FichaPage key={topic.id} t={topic} data={data} nodes={nodes} sel={sel} setSel={setSel} /> : <Fichas data={data} nodes={nodes} sel={sel} setSel={setSel} title={title} />}
    </StudyShell>
  )
}

/** As fichas da parte escolhida, em cartões, com busca, filtros e baixar. */
function Fichas({ data, nodes, sel, setSel, title }: { data: StudyData; nodes: TreeNode[]; sel: StudySel; setSel: (s: StudySel) => void; title: string }) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('atualizadas')
  const [favs, setFavs] = useState(false)
  const [recent, setRecent] = useState(false)
  const [statusF, setStatusF] = useState('')
  const [review, setReview] = useState(false)
  const [more, setMore] = useState(1)
  const all = useMemo<Ficha[]>(
    () =>
      data.topics
        .filter((t) => topicIn(t, sel, data))
        .map((t) => {
          const note = data.noteOf.get(t.id)
          const has = !!note && hasContent(note.blocks)
          return { topic: t, note, has, path: topicPath(t, data.groups, data.topics), excerpt: has ? excerpt(note!.blocks) : '', updatedAt: has ? note!.updatedAt : t.updatedAt }
        }),
    [data, sel],
  )
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString()
  const reviewN = all.filter(toReview).length
  const list = all
    .filter((f) => {
      if (favs && !f.topic.favorite) return false
      if (recent && (!f.has || f.updatedAt < weekAgo)) return false
      if (statusF && f.topic.status !== statusF) return false
      if (review && !toReview(f)) return false
      return !q.trim() || matchesQuery(`${f.topic.title} ${f.note?.plain ?? ''} ${f.path.map((p) => p.label).join(' ')}`, q)
    })
    .sort((a, b) => Number(b.has) - Number(a.has) || (sort === 'az' ? a.topic.title.localeCompare(b.topic.title, 'pt-BR') : sort === 'criadas' ? (b.note?.createdAt ?? '').localeCompare(a.note?.createdAt ?? '') : b.updatedAt.localeCompare(a.updatedAt)))
  const shown = list.slice(0, PAGE * more)
  const written = all.filter((f) => f.has)
  const open = (t: StudyTopic) => setSel(findNode(nodes, `t:${t.id}`)?.sel ?? { a: t.area, t: t.id })
  return (
    <div className="fch-body">
      <div className="filter-bar toolbar-row" role="group" aria-label="Filtros do fichário">
        <DownloadMenu
          className="es-fold-dl"
          title="Baixar do fichário"
          options={[{ key: 'todo', label: sel.a ? 'Estas fichas todas' : 'O fichário todo', hint: `${written.length === 1 ? '1 ficha' : `${written.length} fichas`} com anotação, com as divisórias como capítulos` }]}
          build={() => {
            const chap = (f: Ficha) => f.path.map((p) => p.label).join(' › ')
            const src = [...written].sort((a, b) => chap(a).localeCompare(chap(b), 'pt-BR') || a.topic.title.localeCompare(b.topic.title, 'pt-BR'))
            return { title, sub: src.length === 1 ? '1 ficha' : `${src.length} fichas`, sections: src.map((f) => noteSection(f.topic.title, f.note!.blocks, { chapter: chap(f), status: STATUS_LABELS[f.topic.status] })) }
          }}
        />
        <SearchBox value={q} onChange={setQ} label="Buscar nas anotações" placeholder={sel.a ? 'Buscar nestas fichas' : 'Buscar no fichário todo'} />
        <PillSelect label="Ordem" value={sort} onChange={setSort} options={[{ value: 'atualizadas', label: 'Atualizadas' }, { value: 'criadas', label: 'Criadas' }, { value: 'az', label: 'A–Z' }]} />
        <PillSelect label="Status" value={statusF} neutral="" onChange={setStatusF} options={[{ value: '', label: 'Todos' }, ...STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABELS[s] }))]} />
        <button type="button" className="chip chip-sm" aria-pressed={review} onClick={() => setReview((v) => !v)}>
          Para revisar {reviewN}
        </button>
        <button type="button" className="chip chip-sm" aria-pressed={recent} onClick={() => setRecent((v) => !v)}>
          Recentes (7 dias)
        </button>
        <button type="button" className="chip chip-sm" aria-pressed={favs} aria-label="Favoritas" onClick={() => setFavs((v) => !v)}>
          <Heart className="h-3.5 w-3.5" />
        </button>
      </div>
      <p className="fch-sum">
        {all.length === 1 ? '1 tópico' : `${all.length} tópicos`} · {written.length === 1 ? '1 com anotação' : `${written.length} com anotação`}
      </p>
      {list.length === 0 ? (
        <p className="item-empty">Nenhuma ficha com esses filtros.</p>
      ) : (
        <ul className="es-fold-cards fch-cards" aria-label="Anotações">
          {shown.map((f) => (
            <li key={f.topic.id}>
              <button type="button" className={cn('es-fcard fch-fcard', !f.has && 'is-empty')} onClick={() => open(f.topic)} style={{ '--c': fichaColor(data, f.topic) } as CSSProperties}>
                <span className="fch-ic" aria-hidden>
                  {fichaGlyph(data, f.topic)}
                </span>
                <span className="fch-body">
                <span className="es-fcard-top">
                  <b>
                    {f.topic.title}
                  </b>
                  {f.has && <small>{updatedLabel(f.updatedAt)}</small>}
                </span>
                <span className="es-crumb">{f.path.map((p) => p.label).join(' › ')}</span>
                {f.has ? <span className="es-note-ex">{f.excerpt}</span> : <span className="es-note-ex is-empty">Ainda sem anotação</span>}
                <span className="es-fcard-chips">
                  <span className="es-tag" style={{ '--c': STATUS_COLORS[f.topic.status] } as CSSProperties}>
                    {STATUS_LABELS[f.topic.status]}
                  </span>
                  {toReview(f) && <span className="es-tag is-review">Revisar</span>}
                  {f.topic.favorite && <Heart className="h-3.5 w-3.5 fill-current text-[color:var(--v-brand)]" aria-label="favorita" />}
                </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {list.length > shown.length && (
        <Button variant="secondary" className="self-center" onClick={() => setMore((m) => m + 1)}>
          Mostrar mais ({list.length - shown.length})
        </Button>
      )}
      {review && reviewN > 0 && <p className="fch-sum">Abra a ficha para ler e marcar como revisada.</p>}
    </div>
  )
}

/** A ficha aberta: o caderno do tópico, numa página larga (arraste a beirada para alargar). */
function FichaPage({ t, data, nodes, sel, setSel }: { t: StudyTopic; data: StudyData; nodes: TreeNode[]; sel: StudySel; setSel: (s: StudySel) => void }) {
  const actions = useStudyActions()
  const openFull = useOpenFullItem()
  const navigate = useNavigate()
  const note = data.noteOf.get(t.id)
  const [blocks, setBlocks] = useStudyNote(t, note)
  const paper = useStoredSize('ficha', 860, 520, 2400)
  const group = t.groupId ? data.groupById.get(t.groupId) : undefined
  const parentGroup = group?.parentId ? data.groupById.get(group.parentId) : undefined
  const color = t.kind === 'pais' ? (t.info.c1 ?? group?.color ?? STUDY_COLOR) : (parentGroup?.color ?? group?.color ?? AREA_TAB_COLORS[t.area])
  const icon = topicGlyph(t) ?? ((group ?? parentGroup) && groupGlyph((group ?? parentGroup)!, 'continent-shape is-hero')) ?? '📘'
  const has = !!note && hasContent(note.blocks)
  const f: Ficha = { topic: t, note, has, path: [], excerpt: '', updatedAt: note?.updatedAt ?? t.updatedAt }
  const subs = data.topics.filter((x) => x.parentId === t.id)
  const up = pathTo(nodes, sel).slice(-2, -1)[0]
  return (
    <article className="fch-paper" aria-label={`Ficha: ${t.title}`} style={{ '--c': color, '--paper-w': `${paper.size}px` } as CSSProperties}>
      <ResizeHandle label="Largura da página" {...paper} factor={2} className="fch-paper-rs" />
      <div className="fch-paper-top">
        <button type="button" className="es-fold-back" onClick={() => setSel(up?.sel ?? { a: t.area })}>
          ← Voltar às fichas{up ? ` de ${up.label}` : ''}
        </button>
        <span className="fch-paper-acts">
          <WidthButton
            look={{ width: paper.size === 720 ? 'estreita' : paper.size === 1040 ? 'larga' : paper.size >= 2400 ? 'inteira' : 'livre' }}
            onChange={(p) => paper.setSize(p.width === 'estreita' ? 720 : p.width === 'larga' ? 1040 : 2400)}
          />
          <DownloadMenu title="Baixar esta ficha" options={[{ key: 'ficha', label: 'Só esta ficha', hint: `${t.title}, com todas as páginas` }]} build={() => ({ title: t.title, sub: topicPath(t, data.groups, data.topics).map((c) => c.label).join(' › '), sections: [noteSection(t.title, blocks, { status: STATUS_LABELS[t.status] })] })} />
          <button type="button" className="icon-btn icon-btn-sm" aria-pressed={t.favorite} aria-label={t.favorite ? `Tirar ${t.title} dos favoritos` : `Favoritar ${t.title}`} onClick={() => actions.toggle(t, 'favorite')}>
            <Heart className={cn('h-4 w-4', t.favorite && 'fill-current text-[color:var(--v-brand)]')} />
          </button>
          <Button size="sm" variant="ghost" onClick={() => navigate({ to: '/pilares/estudos/caderno/$id', params: { id: t.id } } as never)}>
            <Maximize2 /> Caderno em página inteira
          </Button>
        </span>
      </div>
      <div className="nbp-icon" aria-hidden>
        {icon}
      </div>
      <h2 className="fch-ficha-title">{t.title}</h2>
      <span className="es-fcard-chips">
        <span className="es-tag" style={{ '--c': STATUS_COLORS[t.status] } as CSSProperties}>
          {STATUS_LABELS[t.status]}
        </span>
        {toReview(f) && <span className="es-tag is-review">Revisar</span>}
        <small className="text-muted">{has ? `atualizada ${updatedLabel(f.updatedAt)}` : 'ainda sem anotação: é só escrever aqui'}</small>
      </span>
      {subs.length > 0 && (
        <ul className="nbp-kids" aria-label="Subtópicos">
          {subs.map((s) => (
            <li key={s.id}>
              <button type="button" className="nbp-kid" onClick={() => setSel(findNode(nodes, `t:${s.id}`)?.sel ?? { a: s.area, t: s.id })}>
                {s.title}
              </button>
            </li>
          ))}
        </ul>
      )}
      <Notebook bare lookKey={t.id} blocks={blocks} onChange={setBlocks} color={color} label={`Anotação de ${t.title}`} extras={{ pageTitle: (ref) => data.topicById.get(ref)?.title ?? null, onOpenPage: (ref) => openFull('estudo', ref) }} />
      <div className="es-fold-actions">
        {toReview(f) && <Button onClick={() => actions.toggle(t, 'reviewed')}>Marcar como revisada</Button>}
        <Button variant="secondary" onClick={() => openFull('estudo', t.id)}>
          Abrir a página do tópico
        </Button>
      </div>
    </article>
  )
}

/** As partes que dá para escolher (área › idioma, categoria, continente › nível, subcategoria), numa lista só. */
function scopeOptions(nodes: TreeNode[]): { value: string; label: string; sel: StudySel }[] {
  const out: { value: string; label: string; sel: StudySel }[] = []
  const walk = (ns: TreeNode[], depth: number) => {
    for (const n of ns) {
      if (n.key.startsWith('t:')) continue
      out.push({ value: n.key, label: `${'\u2003'.repeat(depth)}${n.label}`, sel: n.sel })
      walk(n.kids, depth + 1)
    }
  }
  walk(nodes, 0)
  return out
}

/**
 * A escolha da parte (22/12): três filtros, como nas outras páginas — Categoria (área, idioma, categoria, continente, nível…),
 * Tópico (os tópicos da categoria escolhida) e Subtópico (os do tópico escolhido). Os dois últimos só aparecem quando têm o que mostrar.
 */
function ScopePick({ nodes, sel, onSel }: { nodes: TreeNode[]; sel: StudySel; onSel: (s: StudySel) => void }) {
  const opts = scopeOptions(nodes)
  const path = pathTo(nodes, sel)
  const scope = path.filter((n) => !n.key.startsWith('t:')).pop()
  const [topic, sub] = path.filter((n) => n.key.startsWith('t:'))
  // os tópicos da categoria: os primeiros tópicos que aparecem descendo pela árvore dela (passando por níveis e subcategorias)
  const topicsOf = (n: TreeNode): TreeNode[] => n.kids.flatMap((k) => (k.key.startsWith('t:') ? [k] : topicsOf(k)))
  const topics = scope ? topicsOf(scope) : []
  const subs = topic?.kids ?? []
  const pick = (list: { value: string; sel: StudySel }[], v: string, fallback: StudySel) => onSel(list.find((o) => o.value === v)?.sel ?? fallback)
  const strip = (x: string) => x.replace(/^\u2003+/, '')
  return (
    <>
      <PillSelect label="Categoria" value={scope?.key ?? ''} neutral="" onChange={(v) => pick(opts, v, {})} options={[{ value: '', label: 'Todas' }, ...opts]} />
      {topics.length > 0 && (
        <PillSelect label="Tópico" value={topic?.key ?? ''} neutral="" onChange={(v) => pick(topics.map((t) => ({ value: t.key, sel: t.sel })), v, scope!.sel)} options={[{ value: '', label: 'Todos' }, ...topics.map((t) => ({ value: t.key, label: strip(t.label) }))]} />
      )}
      {subs.length > 0 && (
        <PillSelect label="Subtópico" value={sub?.key ?? ''} neutral="" onChange={(v) => pick(subs.map((t) => ({ value: t.key, sel: t.sel })), v, topic!.sel)} options={[{ value: '', label: 'Todos' }, ...subs.map((t) => ({ value: t.key, label: t.label }))]} />
      )}
    </>
  )
}

/** O nome da parte escolhida: o subtópico ou o tópico, se houver; senão a categoria. */
const pickedName = (nodes: TreeNode[], sel: StudySel, data: StudyData) => (sel.t ? (data.topicById.get(sel.t)?.title ?? null) : selName(nodes, sel, data))

/** Materiais (21/12, noite): página comum do app, com a escolha da parte no topo (geral ou por categoria). */
export function MateriaisPage() {
  const data = useStudyData()
  const [sel, setSel] = useStudySel('/pilares/estudos/materiais')
  const nodes = useMemo(() => buildStudyTree(data, { topics: true, count: () => 0 }), [data])
  const name = pickedName(nodes, sel, data)
  const topics = data.topics.filter((t) => topicIn(t, sel, data))
  return (
    <>
      <PageHeader page={pageByKey('estudos-materiais')!} />
      <div className={WRAP}>
        <AreaBack sel={sel} data={data} />
        <div className="filter-bar toolbar-row" role="group" aria-label="Parte dos estudos">
          <ScopePick nodes={nodes} sel={sel} onSel={setSel} />
          {name && <h2 className="m-0 text-xl font-semibold">Materiais de {name}</h2>}
        </div>
        {data.loading ? <p className="nbp-status">Abrindo…</p> : <MaterialsOverview data={data} topics={topics} label={name ?? 'todos os estudos'} />}
      </div>
    </>
  )
}

/** Biblioteca de Estudos (21/12, noite): página comum do app, geral ou por categoria. */
export function BibliotecaPage() {
  const data = useStudyData()
  const [sel, setSel] = useStudySel('/pilares/estudos/biblioteca')
  const nodes = useMemo(() => buildStudyTree(data, { topics: true, count: () => 0 }), [data])
  return (
    <>
      <PageHeader page={pageByKey('estudos-biblioteca')!} />
      <div className={WRAP}>
        <AreaBack sel={sel} data={data} />
        {/* 22/12: a busca, o tipo, os favoritos e a contagem sobem para a linha da escolha da parte */}
        <StudyLibrary key={JSON.stringify(sel)} sel={sel} scope={<ScopePick nodes={nodes} sel={sel} onSel={setSel} />} />
      </div>
    </>
  )
}

/** “Voltar para Inglês”: volta para a página da área (com o idioma, a categoria ou o continente aberto). */
function AreaBack({ sel, data }: { sel: StudySel; data: StudyData }) {
  const navigate = useNavigate()
  const a = sel.a
  if (!a || sel.t) return null
  const g = sel.g ? data.groupById.get(sel.g) : undefined
  return (
    <button type="button" className="es-back esf-back self-start" onClick={() => navigate({ to: AREA_PATHS[a], search: g ? { g: g.parentId ?? g.id } : {} } as never)}>
      <ArrowLeft className="h-4 w-4" aria-hidden /> Voltar para {g?.name ?? AREA_LABELS[a]}
    </button>
  )
}

/** 22/12: cada ficha com o ícone do tópico (ou o da categoria), num quadradinho com a cor dela. */
function fichaGroups(data: StudyData, t: StudyTopic) {
  const root = t.parentId ? data.topicById.get(t.parentId) : undefined
  const group = (t.groupId ? data.groupById.get(t.groupId) : undefined) ?? (root?.groupId ? data.groupById.get(root.groupId) : undefined)
  const parent = group?.parentId ? data.groupById.get(group.parentId) : undefined
  return { group, parent }
}
function fichaGlyph(data: StudyData, t: StudyTopic) {
  const { group, parent } = fichaGroups(data, t)
  const parentTopic = t.parentId ? data.topicById.get(t.parentId) : undefined
  return topicGlyph(t) || (parentTopic && topicGlyph(parentTopic)) || (group && groupGlyph(group, 'continent-shape')) || (parent && groupGlyph(parent, 'continent-shape')) || '📘'
}
function fichaColor(data: StudyData, t: StudyTopic) {
  const { group, parent } = fichaGroups(data, t)
  return t.kind === 'pais' ? (t.info.c1 ?? group?.color ?? STUDY_COLOR) : (parent?.color ?? group?.color ?? STUDY_COLOR)
}
