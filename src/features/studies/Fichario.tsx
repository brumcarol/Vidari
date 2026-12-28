import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import * as Popover from '@radix-ui/react-popover'
import { ArrowLeft, ArrowUpDown, Calendar, Check, CircleDot, FolderTree, Heart, ListFilter, MoveHorizontal, Plus, Search, Type } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { STUDY_AREAS, type NoteProp, type StudyArea, type StudyNote, type StudyTopic } from '@/domain/entities'
import { AREA_ICONS, AREA_LABELS, AREA_PATHS, excerpt, hasContent, STATUS_COLORS, STATUS_LABELS, STATUS_ORDER, STUDY_COLOR, topicPath, type Crumb } from '@/domain/studies'
import { matchesQuery } from '@/lib/search'
import { cn } from '@/lib/cn'
import { StudyMenuButton } from '@/app/shell/StudyMenu'
import { pageByKey } from '@/config/navigation'
import { usePreference } from '../prefs/usePreference'
import { CardMenu } from '../common/CardMenu'
import { PillSelect } from '../common/Toolbar'
import { PageHeader } from '../common/PageHeader'
import { useOpenFullItem } from '../item/useOpenItem'
import { useNotePage, useStudyActions, useStudyData, useStudyNote, type StudyData } from './data'
import { DownloadMenu, noteSection } from './DownloadMenu'
import { Notebook } from './Notebook'
import { CoverStrip, PageCover } from './PageCover'
import { PageProps } from './PageProps'
import { AREA_TAB_COLORS, MaterialsOverview, NewTopicDialog, updatedLabel, WRAP } from './parts'
import { StudyLibrary } from './StudyLibrary'
import { Cadernos, type Caderno } from './Cadernos'
import { LookDialog, useLookedTree } from './LookDialog'
import { Pastas } from './Pastas'
import { buildStudyTree, pathTo, selName, ShellCrumbs, StudyShell, topicIn, TreeButton, type StudySel, type TreeNode } from './StudyShell'
import { groupGlyph, IconPicker, topicGlyph } from './StudyIcons'

type Sort = 'atualizadas' | 'criadas' | 'az'
type View = 'galeria' | 'tabela' | 'lista'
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

/** Caminho do topo: Início › Estudos › Fichário › a parte escolhida, nível por nível. */
export function shellCrumbs(nodes: TreeNode[], sel: StudySel, general: string) {
  const p = pathTo(nodes, sel)
  return [{ label: 'Início', to: '/' }, { label: 'Estudos', to: '/pilares/estudos' }, { label: general, sel: {} }, ...p.map((n) => ({ label: n.label, sel: n.sel }))]
}

/** As páginas abertas há pouco, neste aparelho (as mais novas primeiro). */
const RECENT = 'vidari:fichario-abertas'
const recentIds = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}
const markOpened = (id: string) => {
  try {
    localStorage.setItem(RECENT, JSON.stringify([id, ...recentIds().filter((x) => x !== id)].slice(0, 24)))
  } catch {
    /* sem espaço no aparelho: segue sem guardar */
  }
}

/**
 * Fichário (refeito em 27/12, igual à prévia): a coluna do lado tem todos os tópicos (os vazios mais apagados) e as favoritas;
 * a página principal mostra só o que ela escreveu: abertas há pouco, divisórias e as páginas em galeria, tabela ou lista.
 * Escolher um tópico abre a página dele, que é o próprio caderno.
 */
export function FicharioPage() {
  const data = useStudyData()
  const actions = useStudyActions()
  const [sel, setSel] = useStudySel('/pilares/estudos/fichario')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const plain = useMemo(() => buildStudyTree(data, { topics: true, count: (t) => (hasContent(data.noteOf.get(t.id)?.blocks ?? []) ? 1 : 0), hasNote: (t) => hasContent(data.noteOf.get(t.id)?.blocks ?? []) }), [data])
  const nodes = useLookedTree(plain)
  const menu = usePreference<{ shut: boolean }>('fichario-menu', { shut: false })
  const favorites = useMemo(() => data.topics.filter((t) => t.favorite).flatMap((t) => findNode(nodes, `t:${t.id}`) ?? []), [data.topics, nodes])
  const topic = sel.t ? data.topicById.get(sel.t) : undefined
  // aberta por um link curto (só o tópico): a coluna mostra o caminho inteiro
  const at = (topic && findNode(nodes, `t:${topic.id}`)?.sel) || sel
  const go = (s: StudySel) => {
    setQ('')
    setSel(s)
  }
  const search = () => {
    setOpen(true)
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.fch-tree input')?.focus())
  }
  const column = <TreeButton open={open} onOpen={setOpen} />
  return (
    <StudyShell color={sel.a ? AREA_TAB_COLORS[sel.a] : STUDY_COLOR} nodes={nodes} sel={at} onSel={go} q={q} onQ={setQ} favorites={favorites} onNew={() => setCreating(true)} open={open} onOpen={setOpen} shut={menu.value.shut} onShut={(shut) => menu.save({ shut })}>
      {data.loading ? (
        <p className="nbp-status">Abrindo o fichário…</p>
      ) : topic && !q.trim() ? (
        <FichaPage key={topic.id} t={topic} data={data} nodes={nodes} sel={sel} setSel={go} column={column} onSearch={search} />
      ) : (
        <Fichas data={data} nodes={nodes} sel={topic ? {} : sel} setSel={go} q={q} column={column} onNew={() => setCreating(true)} />
      )}
      {creating && <NewPage data={data} actions={actions} sel={sel} onClose={() => setCreating(false)} onCreated={(t) => go(t)} />}
    </StudyShell>
  )
}

/** Página nova: é um tópico novo de Estudos (aparece lá também). Sem divisória escolhida, pergunta onde guardar. */
function NewPage({ data, actions, sel, onClose, onCreated }: { data: StudyData; actions: ReturnType<typeof useStudyActions>; sel: StudySel; onClose: () => void; onCreated: (s: StudySel) => void }) {
  const [area, setArea] = useState<StudyArea | null>(sel.a ?? null)
  if (!area)
    return (
      <Dialog open onOpenChange={(o) => !o && onClose()} title="Nova página" accent={STUDY_COLOR}>
        <p className="m-0 mb-3 text-muted">Em qual divisória ela fica?</p>
        <div className="fch-areas">
          {STUDY_AREAS.map((a) => (
            <button key={a} type="button" onClick={() => setArea(a)} style={{ '--c': AREA_TAB_COLORS[a] } as CSSProperties}>
              <span aria-hidden>{AREA_ICONS[a]}</span> {AREA_LABELS[a]}
            </button>
          ))}
        </div>
      </Dialog>
    )
  const mine = data.groups.filter((g) => g.area === area && (!sel.g || g.id === sel.g || g.parentId === sel.g))
  // nos idiomas, o nome do idioma vai junto, para não confundir as categorias iguais
  const groups = mine.map((g) => (g.parentId && data.groupById.get(g.parentId) && !sel.g ? { ...g, name: `${data.groupById.get(g.parentId)!.name} › ${g.name}` } : g))
  return <NewTopicDialog open onOpenChange={(o) => !o && onClose()} data={data} actions={actions} area={area} groups={groups} group={sel.g ?? null} onCreated={(id) => onCreated({ a: area, t: id })} />
}

/** Botão com um menuzinho (Filtrar, Ordenar). */
function BarMenu({ label, icon, on, children }: { label: string; icon: ReactNode; on?: boolean; children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className={cn('btn btn-secondary btn-sm fch-barbtn', on && 'is-on')}>
          {icon} {label}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="level-pop" align="end" sideOffset={6} collisionPadding={12} aria-label={label}>
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
function MenuOpt({ on, onClick, children, radio }: { on: boolean; onClick: () => void; children: ReactNode; radio?: boolean }) {
  return (
    <button type="button" role={radio ? 'radio' : 'checkbox'} aria-checked={on} className="level-opt" onClick={onClick}>
      <span>{children}</span>
      {on && <Check aria-hidden />}
    </button>
  )
}

/** A página principal de uma divisória (ou do Fichário todo). */
function Fichas({ data, nodes, sel, setSel, q, column, onNew }: { data: StudyData; nodes: TreeNode[]; sel: StudySel; setSel: (s: StudySel) => void; q: string; column: ReactNode; onNew: () => void }) {
  const pref = usePreference<{ view: View; sort: Sort }>('fichario', { view: 'tabela', sort: 'atualizadas' })
  const { view, sort } = pref.value
  const setView = (v: View) => pref.save({ view: v })
  const setSort = (v: Sort) => pref.save({ sort: v })
  const [favs, setFavs] = useState(false)
  const [recent, setRecent] = useState(false)
  const [statusF, setStatusF] = useState<StudyTopic['status'] | ''>('')
  const [review, setReview] = useState(false)
  const [more, setMore] = useState(1)
  const title = selName(nodes, sel, data) ?? 'Fichário'
  const written = useMemo<Ficha[]>(
    () =>
      data.topics.flatMap((t) => {
        const note = data.noteOf.get(t.id)
        if (!note || !hasContent(note.blocks) || !topicIn(t, sel, data)) return []
        return [{ topic: t, note, has: true, path: topicPath(t, data.groups, data.topics), excerpt: excerpt(note.blocks), updatedAt: note.updatedAt }]
      }),
    [data, sel],
  )
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString()
  const reviewN = written.filter(toReview).length
  const where = (f: Ficha) => f.path.map((p) => p.label).join(', ')
  const query = q.trim()
  const list = written
    .filter((f) => {
      if (favs && !f.topic.favorite) return false
      if (recent && f.updatedAt < weekAgo) return false
      if (statusF && f.topic.status !== statusF) return false
      if (review && !toReview(f)) return false
      return !query || matchesQuery(`${f.topic.title} ${f.note?.plain ?? ''} ${where(f)}`, query)
    })
    .sort((a, b) => (sort === 'az' ? a.topic.title.localeCompare(b.topic.title, 'pt-BR') : sort === 'criadas' ? (b.note?.createdAt ?? '').localeCompare(a.note?.createdAt ?? '') : b.updatedAt.localeCompare(a.updatedAt)))
  const shown = list.slice(0, PAGE * more)
  // buscando, os tópicos ainda vazios com esse nome também aparecem, para abrir e escrever
  const blank = query ? data.topics.filter((t) => topicIn(t, sel, data) && !written.some((f) => f.topic.id === t.id) && matchesQuery(t.title, query)).slice(0, 12) : []
  const latest = useMemo(() => {
    const ids = recentIds()
    const at = (f: Ficha) => (ids.includes(f.topic.id) ? ids.indexOf(f.topic.id) : 99)
    return [...written].sort((a, b) => at(a) - at(b) || b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4)
  }, [written])
  const here = sel.a ? pathTo(nodes, sel).at(-1) : undefined
  const parts = (here ? here.kids : nodes).filter((n) => !n.key.startsWith('t:'))
  // dentro da pasta, os tópicos são os cadernos (28/12), também os que ainda estão em branco
  const books = (here?.kids ?? []).filter((n) => n.key.startsWith('t:'))
  const actions = useStudyActions()
  const [look, setLook] = useState<TreeNode | null>(null)
  const go = (t: StudyTopic) => findNode(nodes, `t:${t.id}`)?.sel ?? { a: t.area, t: t.id }
  const status = (f: Ficha) => (
    <span className="ntb-cap" style={{ '--t': toReview(f) ? '#a83a62' : STATUS_COLORS[f.topic.status] } as CSSProperties}>
      {toReview(f) ? 'Para revisar' : STATUS_LABELS[f.topic.status]}
    </span>
  )
  const card = (f: Ficha) => (
    <li key={f.topic.id}>
      <button type="button" onClick={() => setSel(go(f.topic))}>
        <CoverStrip page={f.note?.page} seed={f.topic.id} />
        <span aria-hidden>{fichaGlyph(data, f.topic)}</span>
        <b>{f.topic.title}</b>
        <small>{where(f)}</small>
        <small>{updatedLabel(f.updatedAt)}</small>
      </button>
    </li>
  )
  const filtering = favs || recent || review || !!statusF
  return (
    <div className="fch-home-page">
      <div className="fch-bar">
        {column}
        <ShellCrumbs crumbs={shellCrumbs(nodes, sel, 'Fichário')} onSel={setSel} />
        <StudyMenuButton />
      </div>
      <AreaBack sel={sel} data={data} />
      <header>
        <h1 className="fch-title">{title}</h1>
        <p className="fch-sum">{written.length === 1 ? '1 página escrita' : `${written.length} páginas escritas`}</p>
      </header>
      {!query && latest.length > 0 && (
        <section aria-label="Abertas há pouco">
          <h2 className="fch-h2">Abertas há pouco</h2>
          <ul className="esh-pages">{latest.map(card)}</ul>
        </section>
      )}
      {!query && parts.length > 0 && (
        <section aria-label="Divisórias">
          <h2 className="fch-h2">Divisórias</h2>
          <Pastas
            label="Divisórias"
            items={parts.map((n) => ({
              key: n.key,
              label: n.label,
              mark: n.mark,
              color: n.color ?? here?.color ?? (sel.a ? AREA_TAB_COLORS[sel.a] : STUDY_COLOR),
              info: n.count === 0 ? kidsLabel(n) : n.count === 1 ? '1 página' : `${n.count} páginas`,
              papers: [...written.filter((f) => topicIn(f.topic, n.sel, data)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((f) => f.topic.title), ...n.kids.map((k) => k.label)].slice(0, 2),
              onOpen: () => setSel(n.sel),
              onEdit: () => setLook(n),
            }))}
          />
        </section>
      )}
      {!query && books.length > 0 && (
        <section aria-label="Cadernos">
          <h2 className="fch-h2">Cadernos</h2>
          <Cadernos label="Cadernos" items={books.map((n) => cadernoOf(n, data, () => setSel(n.sel), () => setLook(n)))} onNew={onNew} />
        </section>
      )}
      {look && <LookDialog node={look} data={data} actions={actions} onClose={() => setLook(null)} />}
      <section aria-label="Páginas escritas" className="fch-list">
        <div className="fch-listbar">
          <div className="ntb-modes" role="group" aria-label="Como ver as páginas">
            {(['galeria', 'tabela', 'lista'] as const).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
                {v === 'galeria' ? 'Galeria' : v === 'tabela' ? 'Tabela' : 'Lista'}
              </button>
            ))}
          </div>
          <DownloadMenu
            className="es-fold-dl"
            title="Baixar do fichário"
            options={[{ key: 'todo', label: sel.a ? 'Estas páginas todas' : 'O fichário todo', hint: `${written.length === 1 ? '1 página' : `${written.length} páginas`}, com as divisórias como capítulos` }]}
            build={() => {
              const chap = (f: Ficha) => f.path.map((p) => p.label).join(' › ')
              const src = [...written].sort((a, b) => chap(a).localeCompare(chap(b), 'pt-BR') || a.topic.title.localeCompare(b.topic.title, 'pt-BR'))
              return { title: sel.a ? `Fichário de ${title}` : title, sub: src.length === 1 ? '1 página' : `${src.length} páginas`, sections: src.map((f) => noteSection(f.topic.title, f.note!.blocks, { chapter: chap(f), status: STATUS_LABELS[f.topic.status] })) }
            }}
          />
          <BarMenu label="Filtrar" icon={<ListFilter aria-hidden />} on={filtering}>
            <MenuOpt on={review} onClick={() => setReview(!review)}>
              Para revisar <small>{reviewN}</small>
            </MenuOpt>
            <MenuOpt on={favs} onClick={() => setFavs(!favs)}>
              Favoritas
            </MenuOpt>
            <MenuOpt on={recent} onClick={() => setRecent(!recent)}>
              Dos últimos 7 dias
            </MenuOpt>
            <div role="radiogroup" aria-label="Status" className="fch-pop-group">
              {(['', ...STATUS_ORDER] as const).map((s) => (
                <MenuOpt key={s || 'todos'} radio on={statusF === s} onClick={() => setStatusF(s)}>
                  {s ? STATUS_LABELS[s] : 'Todos os status'}
                </MenuOpt>
              ))}
            </div>
          </BarMenu>
          <BarMenu label="Ordenar" icon={<ArrowUpDown aria-hidden />}>
            <div role="radiogroup" aria-label="Ordenar">
              {([['atualizadas', 'Mexidas por último'], ['criadas', 'Criadas por último'], ['az', 'De A a Z']] as const).map(([v, l]) => (
                <MenuOpt key={v} radio on={sort === v} onClick={() => setSort(v)}>
                  {l}
                </MenuOpt>
              ))}
            </div>
          </BarMenu>
          <Button size="sm" onClick={onNew}>
            <Plus /> Página
          </Button>
        </div>
        {list.length === 0 ? (
          <p className="item-empty">{written.length === 0 ? 'Nenhuma página escrita aqui ainda. Escolha um tópico na coluna do lado ou crie uma página.' : 'Nenhuma página com essa busca ou filtro.'}</p>
        ) : view === 'galeria' ? (
          <ul className="esh-pages" aria-label="Anotações">
            {shown.map(card)}
          </ul>
        ) : view === 'lista' ? (
          <ul className="fch-lines" aria-label="Anotações">
            {shown.map((f) => (
              <li key={f.topic.id}>
                <button type="button" onClick={() => setSel(go(f.topic))}>
                  <span aria-hidden>{fichaGlyph(data, f.topic)}</span>
                  <span>
                    <b>{f.topic.title}</b>
                    <small>{f.excerpt || where(f)}</small>
                  </span>
                  <small>{updatedLabel(f.updatedAt)}</small>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <table className="fch-table" aria-label="Anotações">
            <thead>
              <tr>
                <th><Type aria-hidden /> Página</th>
                <th className="is-where"><FolderTree aria-hidden /> Onde está</th>
                <th><CircleDot aria-hidden /> Status</th>
                <th><Calendar aria-hidden /> Mexi em</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((f) => (
                <tr key={f.topic.id}>
                  <td>
                    <button type="button" onClick={() => setSel(go(f.topic))}>
                      <span aria-hidden>{fichaGlyph(data, f.topic)}</span> <b>{f.topic.title}</b>
                    </button>
                  </td>
                  <td className="is-where">{where(f)}</td>
                  <td>{status(f)}</td>
                  <td>{updatedLabel(f.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {list.length > shown.length && (
          <Button variant="secondary" className="self-center" onClick={() => setMore((m) => m + 1)}>
            Mostrar mais ({list.length - shown.length})
          </Button>
        )}
        {blank.length > 0 && (
          <div>
            <p className="fch-k">Tópicos ainda vazios</p>
            <ul className="fch-lines" aria-label="Tópicos ainda vazios">
              {blank.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => setSel(go(t))}>
                    <span aria-hidden>{fichaGlyph(data, t)}</span>
                    <span>
                      <b>{t.title}</b>
                      <small>{topicPath(t, data.groups, data.topics).map((p) => p.label).join(', ')}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  )
}

/** O que tem na pasta, quando ainda não há nada escrito. */
const kidsLabel = (n: TreeNode) => {
  const k = n.kids.length
  if (!k) return 'vazia'
  const topics = n.kids[0]!.key.startsWith('t:')
  return `${k} ${topics ? (k === 1 ? 'caderno' : 'cadernos') : k === 1 ? 'divisória' : 'divisórias'}`
}

function cadernoOf(n: TreeNode, data: StudyData, onOpen: () => void, onEdit: () => void): Caderno {
  const t = data.topicById.get(n.key.slice(2))!
  const inside = n.kids.length ? `${n.kids.length} ${n.kids.length === 1 ? 'subtópico' : 'subtópicos'}` : null
  return { key: n.key, label: n.label, mark: fichaGlyph(data, t), color: fichaColor(data, t), blank: n.count === 0, info: inside ?? (n.count ? STATUS_LABELS[t.status] : 'em branco'), onOpen, onEdit }
}

/** A página aberta: capa, ícone, propriedades e o caderno do tópico. */
function FichaPage({ t, data, nodes, sel, setSel, column, onSearch }: { t: StudyTopic; data: StudyData; nodes: TreeNode[]; sel: StudySel; setSel: (s: StudySel) => void; column: ReactNode; onSearch: () => void }) {
  const actions = useStudyActions()
  const openFull = useOpenFullItem()
  const navigate = useNavigate()
  const note = data.noteOf.get(t.id)
  const [blocks, setBlocks] = useStudyNote(t, note)
  const [page, setPage] = useNotePage(t, note)
  const [look, setLook] = useState<TreeNode | null>(null)
  const own = findNode(nodes, `t:${t.id}`)?.sel ?? sel
  const f: Ficha = { topic: t, note, has: !!note && hasContent(note.blocks), path: [], excerpt: '', updatedAt: note?.updatedAt ?? t.updatedAt }
  const subs = data.topics.filter((x) => x.parentId === t.id)
  const up = pathTo(nodes, own).slice(-2, -1)[0]
  useEffect(() => markOpened(t.id), [t.id])
  // as propriedades que ela já usou em outras páginas (uma de cada nome), com as cápsulas delas
  const known = useMemo(() => {
    const seen = new Map<string, NoteProp>()
    for (const n of data.noteOf.values()) if (n.topicId !== t.id) for (const p of n.page?.props ?? []) if (!seen.has(`${p.name.toLowerCase()}|${p.type}`)) seen.set(`${p.name.toLowerCase()}|${p.type}`, p)
    return [...seen.values()]
  }, [data.noteOf, t.id])
  return (
    <article className={cn('pg', page.wide && 'is-wide')} aria-label={`Ficha: ${t.title}`} style={{ '--c': fichaColor(data, t) } as CSSProperties}>
      <div className="fch-bar">
        {column}
        <button type="button" className="icon-btn icon-btn-sm" aria-label={`Voltar às fichas${up ? ` de ${up.label}` : ''}`} title="Voltar" onClick={() => setSel(up?.sel ?? { a: t.area })}>
          <ArrowLeft className="h-4 w-4" />
        </button>
        <ShellCrumbs crumbs={shellCrumbs(nodes, own, 'Fichário')} onSel={setSel} />
        <span className="fch-acts">
          <button type="button" className="icon-btn icon-btn-sm" aria-label="Buscar no fichário" title="Buscar" onClick={onSearch}>
            <Search className="h-4 w-4" />
          </button>
          <button type="button" className="icon-btn icon-btn-sm" aria-pressed={t.favorite} aria-label={t.favorite ? `Tirar ${t.title} dos favoritos` : `Favoritar ${t.title}`} onClick={() => actions.toggle(t, 'favorite')}>
            <Heart className={cn('h-4 w-4', t.favorite && 'fill-current text-[color:var(--v-brand)]')} />
          </button>
          <DownloadMenu className="is-icon" title="Baixar esta ficha" options={[{ key: 'ficha', label: 'Só esta ficha', hint: `${t.title}, com todas as páginas` }]} build={() => ({ title: t.title, sub: topicPath(t, data.groups, data.topics).map((c) => c.label).join(' › '), sections: [noteSection(t.title, blocks, { status: STATUS_LABELS[t.status] })] })} />
          <button type="button" className="pg-wide" aria-pressed={!!page.wide} aria-label="Página larga" title="Página larga" onClick={() => setPage({ wide: !page.wide })}>
            <MoveHorizontal aria-hidden /> <span>Página larga</span>
          </button>
          <CardMenu label="Mais opções da página">
            <button type="button" className="card-menu-item" onClick={() => openFull('estudo', t.id)}>
              Abrir a página do tópico
            </button>
            <button type="button" className="card-menu-item" onClick={() => navigate({ to: '/pilares/estudos/caderno/$id', params: { id: t.id } } as never)}>
              Caderno em página inteira
            </button>
          </CardMenu>
        </span>
      </div>
      {look && <LookDialog node={look} data={data} actions={actions} onClose={() => setLook(null)} />}
      <PageCover page={page} seed={t.id} onChange={setPage} />
      <div className="pg-in">
        <IconPicker value={t.info.icon} label={`Ícone de ${t.title}`} onPick={(v) => actions.patchTopic(t.id, { info: v ? { ...t.info, icon: v } : Object.fromEntries(Object.entries(t.info).filter(([k]) => k !== 'icon')) })}>
          <button type="button" className="pg-icon" aria-label={`Mudar o ícone de ${t.title}`} title="Trocar o ícone">
            {fichaGlyph(data, t)}
          </button>
        </IconPicker>
        <h1 className="pg-title">{t.title}</h1>
        <PageProps t={t} props={page.props ?? []} known={known} actions={actions} onChange={(props) => setPage({ props })} />
        {subs.length > 0 && (
          <Cadernos label="Subtópicos" items={subs.flatMap((s) => findNode(nodes, `t:${s.id}`) ?? []).map((n) => cadernoOf(n, data, () => setSel(n.sel), () => setLook(n)))} />
        )}
        <Notebook bare lookKey={t.id} blocks={blocks} onChange={setBlocks} color={fichaColor(data, t)} label={`Anotação de ${t.title}`} extras={{ pageTitle: (ref) => data.topicById.get(ref)?.title ?? null, onOpenPage: (ref) => openFull('estudo', ref) }} />
        <div className="es-fold-actions">
          {toReview(f) && <Button onClick={() => actions.toggle(t, 'reviewed')}>Marcar como revisada</Button>}
          <Button variant="secondary" onClick={() => openFull('estudo', t.id)}>
            Abrir a página do tópico
          </Button>
        </div>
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
        <div className="flex flex-wrap items-center gap-2">
          <AreaBack sel={sel} data={data} />
          <Link to={'/pilares/estudos/materiais' as never} search={sel as never} className="btn btn-secondary btn-sm ml-auto">
            Materiais {data.materials.length || ''}
          </Link>
        </div>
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
export function fichaGlyph(data: StudyData, t: StudyTopic) {
  const { group, parent } = fichaGroups(data, t)
  const parentTopic = t.parentId ? data.topicById.get(t.parentId) : undefined
  return topicGlyph(t) || (parentTopic && topicGlyph(parentTopic)) || (group && groupGlyph(group, 'continent-shape')) || (parent && groupGlyph(parent, 'continent-shape')) || '📘'
}
export function fichaColor(data: StudyData, t: StudyTopic) {
  if (t.info.color) return t.info.color
  const { group, parent } = fichaGroups(data, t)
  return t.kind === 'pais' ? (t.info.c1 ?? group?.color ?? STUDY_COLOR) : (parent?.color ?? group?.color ?? STUDY_COLOR)
}
