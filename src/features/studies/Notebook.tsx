import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, ChevronDown, ChevronRight, FileText, FolderInput, IndentDecrease, IndentIncrease, Maximize2, MoreHorizontal, Palette, PanelLeft, PenLine, Plus, Trash2 } from 'lucide-react'
import { DownloadMenu } from './DownloadMenu'
import type { ExportDoc } from './exportNotes'
import { toast } from '@/design-system/components/Toaster'
import type { NoteBlock } from '@/domain/entities'
import { childPages, hasContent, insertSubpage, joinPages, MAX_PAGE_DEPTH, movePage, newBlockId, normalizeDepths, pageAncestors, pageDepth, pageSections, splitPages, subtreeEnd, withDepth, type NotePage } from '@/domain/studies'
import { cn } from '@/lib/cn'
import { ResizeHandle, useStoredSize } from '../common/Resize'
import { usePreference } from '../prefs/usePreference'
import { NoteEditor } from './NoteEditor'
import { Flipbook, LookDrawer, lookProps, PaperEdge, useNotebookLook, WidthButton, type NotebookLook } from './NotebookLook'

export const NOTEBOOK_STYLES = [
  { id: 'a', label: 'Folha solta', hint: 'papel creme, cantos suaves' },
  { id: 'c', label: 'Página limpa', hint: 'sem caixa, como no Notion' },
] as const
export type NotebookStyle = (typeof NOTEBOOK_STYLES)[number]['id']

/** O jeito de ver o caderno vale para todos os cadernos (preferência guardada). */
export function useNotebookStyle() {
  const pref = usePreference<{ estilo: string }>('caderno', { estilo: 'c' })
  const estilo = (NOTEBOOK_STYLES.some((s) => s.id === pref.value.estilo) ? pref.value.estilo : 'c') as NotebookStyle
  return [estilo, (s: NotebookStyle) => pref.save({ estilo: s })] as const
}

type EditorExtras = Pick<Parameters<typeof NoteEditor>[0], 'pageTitle' | 'onOpenPage'> & {
  /** cria um subtópico com o nome e os blocos da página e devolve o id */
  makeSubtopic?: (title: string, blocks: NoteBlock[]) => string | null
  /** desfaz o “Virar subtópico” (manda o subtópico criado para a Lixeira) */
  undoSubtopic?: (id: string) => void
}

/** O que a página inteira do caderno (estilo Notion) precisa saber do tópico. */
export type NotebookPageInfo = {
  /** ícone grande em cima do título (bandeira, emoji da categoria) */
  icon: ReactNode
  /** o caminho do tópico (Idiomas › Inglês › …) */
  crumbs: ReactNode
  /** os subtópicos, que aparecem na árvore depois das páginas */
  subs: { id: string; title: string }[]
  openSub: (id: string) => void
  /** a página que abre primeiro (do endereço) e o aviso quando ela muda */
  startPage?: string
  onPageChange?: (pageId: string) => void
}

/** A página do próprio caderno citada no texto (bloco “Página”): `pg:<id do marcador>`. */
export const PAGE_REF = 'pg:'

type Download = { title: string; subs: number; build: (what: 'pagina' | 'caderno' | 'subtopicos', page: number) => ExportDoc | null }

/**
 * O caderno de um tópico: páginas (que podem ficar uma dentro da outra, como no Notion), seções dentro da página,
 * o editor em blocos, o modo leitura e o jeito de ver (folha solta ou página limpa).
 * `inline`: dentro da página do tópico, com as páginas em abas. `page`: a página inteira, com a árvore das páginas do lado.
 */
export function Notebook({ blocks, onChange, label, color, extras, download, bare, layout = 'inline', info, onOpenFull, lookKey }: { blocks: NoteBlock[]; onChange: (b: NoteBlock[]) => void; label: string; color: string; extras?: EditorExtras; bare?: boolean; download?: Download; layout?: 'inline' | 'page'; info?: NotebookPageInfo; onOpenFull?: (pageId: string) => void; /** a aparência é guardada por caderno (o id do tópico) */ lookKey?: string }) {
  const [estilo, setEstilo] = useNotebookStyle()
  const pages = splitPages(blocks)
  const [idx, setIdx] = useState(() => Math.max(0, info?.startPage ? pages.findIndex((p) => p.id === info.startPage) : 0))
  const cur = Math.min(idx, pages.length - 1)
  const page = pages[cur] ?? { id: 'p0', title: 'Página 1', blocks: [], marker: null }
  const sections = pageSections(page.blocks)
  const [menu, setMenu] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [flip, setFlip] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const lk = useNotebookLook(lookKey)

  const onPageChange = info?.onPageChange
  useEffect(() => {
    if (layout === 'page' && page.id !== 'p0') onPageChange?.(page.id)
  }, [layout, page.id, onPageChange])

  const select = (i: number) => (setIdx(i), setMenu(false), setRenaming(false))
  const setPages = (next: NotePage[], focusId?: string) => {
    onChange(joinPages(next))
    if (focusId) {
      const at = next.findIndex((p) => p.id === focusId)
      if (at >= 0) setIdx(at)
    }
  }
  const newPage = (title: string, id = newBlockId()): NotePage => ({ id, title, blocks: [{ id: newBlockId(), type: 'p' as const, text: '' }], marker: { id, type: 'sheet' as const, text: title } })
  // Um bloco “Página” escrito no meio do texto cria a página nova dentro desta (aparece na árvore e nas abas).
  const setPage = (next: NoteBlock[]) => {
    const known = new Set(pages.map((p) => p.id))
    const fresh = next.filter((b) => b.type === 'page' && b.ref?.startsWith(PAGE_REF) && !known.has(b.ref.slice(PAGE_REF.length))).map((b) => newPage(b.text || 'Nova página', b.ref!.slice(PAGE_REF.length)))
    let list = pages.map((p, i) => (i === cur ? { ...p, blocks: next } : p))
    for (const f of fresh) list = insertSubpage(list, cur, f).pages
    setPages(list)
  }
  const addPage = () => {
    const p = newPage(`Página ${pages.length + 1}`)
    setPages([...pages, p], p.id)
    setRenaming(true)
  }
  const addSubpage = (parent: number) => {
    const p = newPage('Nova página')
    setPages(insertSubpage(pages, parent, p).pages, p.id)
    setRenaming(true)
  }
  const pageOf = (ref: string) => (ref.startsWith(PAGE_REF) ? pages.findIndex((p) => p.id === ref.slice(PAGE_REF.length)) : -1)
  /** A página vira um subtópico com o mesmo conteúdo; os blocos que citavam a página passam a abrir o subtópico. */
  const toSubtopic = (i: number) => {
    const pg = pages[i]
    if (!pg || !extras?.makeSubtopic) return
    const before = blocks
    const id = extras.makeSubtopic(pg.title, pg.blocks)
    if (!id) return
    const end = subtreeEnd(pages, i)
    // as páginas de dentro dela sobem um nível e ficam no caderno
    const rest = normalizeDepths(
      pages
        .map((p, k) => (k > i && k < end ? withDepth(p, pageDepth(p) - 1) : p))
        .filter((_, k) => k !== i)
        .map((p) => ({ ...p, blocks: p.blocks.map((b) => (b.type === 'page' && b.ref === PAGE_REF + pg.id ? { ...b, ref: id, text: pg.title } : b)) })),
    )
    setPages(rest.length ? rest : [newPage('Página 1', 'p0')].map((p) => ({ ...p, marker: null })))
    setIdx(Math.max(0, Math.min(i, rest.length - 1)))
    toast({ message: `“${pg.title}” virou subtópico.`, action: { label: 'Desfazer', onClick: () => (onChange(before), extras.undoSubtopic?.(id)) } })
  }
  const rename = (title: string) => setPages(pages.map((p, i) => (i === cur ? { ...p, title: title.slice(0, 80) } : p)))
  /** A página vizinha do mesmo nível, antes ou depois (as de dentro vão junto quando mexe). */
  const siblingOf = (i: number, d: -1 | 1) => {
    const depth = pageDepth(pages[i]!)
    if (d === 1) {
      const j = subtreeEnd(pages, i)
      return j < pages.length && pageDepth(pages[j]!) === depth ? j : -1
    }
    for (let j = i - 1; j >= 0; j--) {
      const dj = pageDepth(pages[j]!)
      if (dj < depth) return -1
      if (dj === depth) return j
    }
    return -1
  }
  const move = (d: -1 | 1) => {
    const s = siblingOf(cur, d)
    if (s < 0) return
    setPages(d === -1 ? movePage(pages, cur, s, 'before').pages : movePage(pages, s, cur, 'before').pages, page.id)
  }
  /** Põe a página dentro da de cima (ou tira de dentro), junto com as de dentro dela. */
  const shift = (d: -1 | 1) => {
    const end = subtreeEnd(pages, cur)
    const next = normalizeDepths(pages.map((p, k) => (k >= cur && k < end ? withDepth(p, pageDepth(p) + d) : p)))
    setPages(next, next[cur]?.id)
  }
  const canIndent = cur > 0 && pageDepth(page) <= pageDepth(pages[cur - 1]!) && pageDepth(page) < MAX_PAGE_DEPTH
  const canOutdent = pageDepth(page) > 0
  const delPage = () => {
    if (pages.length < 2) return
    const end = subtreeEnd(pages, cur)
    const inner = end - cur - 1
    if ((hasContent(page.blocks) || inner) && !window.confirm(`Apagar a página “${page.title}” e tudo o que está escrito nela?${inner ? ' As páginas de dentro dela ficam, um nível acima.' : ''}`)) return
    setPages(normalizeDepths(pages.map((p, k) => (k > cur && k < end ? withDepth(p, pageDepth(p) - 1) : p)).filter((_, i) => i !== cur)))
    setIdx(Math.max(0, cur - 1))
  }
  const addSection = () => setPage([...page.blocks, { id: newBlockId(), type: 'h2', text: 'Nova seção' }, { id: newBlockId(), type: 'p', text: '' }])

  const optionsMenu = (
    <span className="nb-anchor">
      <button type="button" className="nb-tool" aria-label="Opções da página" aria-expanded={menu} title="Opções da página" onClick={() => setMenu(!menu)}>
        <MoreHorizontal aria-hidden />
      </button>
      {menu && (
        <Pop onClose={() => setMenu(false)} label="Opções da página">
          <button type="button" role="menuitem" className="note-menu-opt" onClick={() => (setRenaming(true), setMenu(false))}>
            <b>
              <PenLine className="nb-mi" aria-hidden /> Renomear a página
            </b>
          </button>
          <button type="button" role="menuitem" className="note-menu-opt" onClick={() => (setMenu(false), addSubpage(cur))}>
            <b>
              <Plus className="nb-mi" aria-hidden /> Nova página dentro desta
            </b>
          </button>
          <button type="button" role="menuitem" className="note-menu-opt" disabled={siblingOf(cur, -1) < 0} onClick={() => (move(-1), setMenu(false))}>
            <b>
              <ArrowLeft className="nb-mi" aria-hidden /> Mover para antes
            </b>
          </button>
          <button type="button" role="menuitem" className="note-menu-opt" disabled={siblingOf(cur, 1) < 0} onClick={() => (move(1), setMenu(false))}>
            <b>
              <ArrowRight className="nb-mi" aria-hidden /> Mover para depois
            </b>
          </button>
          <button type="button" role="menuitem" className="note-menu-opt" disabled={!canIndent} onClick={() => (shift(1), setMenu(false))}>
            <b>
              <IndentIncrease className="nb-mi" aria-hidden /> Pôr dentro da página de cima
            </b>
          </button>
          <button type="button" role="menuitem" className="note-menu-opt" disabled={!canOutdent} onClick={() => (shift(-1), setMenu(false))}>
            <b>
              <IndentDecrease className="nb-mi" aria-hidden /> Tirar de dentro
            </b>
          </button>
          {extras?.makeSubtopic && (
            <button type="button" role="menuitem" className="note-menu-opt" onClick={() => (setMenu(false), toSubtopic(cur))}>
              <b>
                <FolderInput className="nb-mi" aria-hidden /> Virar subtópico
              </b>
              <small>A página sai do caderno e vira um subtópico, com o mesmo conteúdo</small>
            </button>
          )}
          <button type="button" role="menuitem" className="note-menu-opt" disabled={pages.length < 2} onClick={() => (setMenu(false), delPage())}>
            <b>
              <Trash2 className="nb-mi" aria-hidden /> Apagar a página
            </b>
            {pages.length < 2 && <small>O caderno precisa de pelo menos uma página</small>}
          </button>
        </Pop>
      )}
    </span>
  )
  const downloadMenu = download && (
    <DownloadMenu
      title="Baixar do caderno"
      options={[
        { key: 'pagina', label: 'Só esta página', hint: page.title },
        { key: 'caderno', label: 'O caderno todo', hint: pages.length === 1 ? `a página de ${download.title}` : `as ${pages.length} páginas de ${download.title}` },
        ...(download.subs ? [{ key: 'subtopicos', label: 'Com os subtópicos', hint: download.subs === 1 ? 'o tópico e o subtópico, em ordem' : `o tópico e os ${download.subs} subtópicos, em ordem` }] : []),
      ]}
      build={(k) => download.build(k as 'pagina' | 'caderno' | 'subtopicos', cur)}
    />
  )
  const lookBtn = (
    <button type="button" className="nb-tool" onClick={() => setDrawer(true)} aria-label="Aparência do caderno" aria-expanded={drawer} title="Letra, tamanho, papel e cores">
      <Palette aria-hidden /> <span className="nb-tool-t">Aparência</span>
    </button>
  )
  const flipBtn = (
    <button type="button" className="nb-tool" onClick={() => setFlip(true)} aria-label="Folhear" title="Ver o caderno folha por folha (dá para escrever)">
      <BookOpen aria-hidden /> <span className="nb-tool-t">Folhear</span>
    </button>
  )
  const jeito = !bare && layout === 'inline' && (
    <>
      <p className="nb-drawer-k">Jeito de ver (todos os cadernos)</p>
      <div className="nb-jeito" role="radiogroup" aria-label="Jeito de ver o caderno">
        {NOTEBOOK_STYLES.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={s.id === estilo} className={cn('nb-jeito-opt', s.id === estilo && 'is-on')} onClick={() => setEstilo(s.id)}>
            <span className={cn('nb-swatch', `is-${s.id}`)} aria-hidden />
            <span>
              <b>{s.label}</b>
              <small>{s.hint}</small>
            </span>
          </button>
        ))}
      </div>
    </>
  )
  const editor = (
    <NoteEditor
      key={`${cur}-${page.id}`}
      blocks={page.blocks}
      onChange={setPage}
      label={label}
      onCreatePage={async () => ({ id: PAGE_REF + newBlockId(), title: 'Nova página' })}
      pageTitle={(ref) => (ref.startsWith(PAGE_REF) ? (pages[pageOf(ref)]?.title ?? null) : (extras?.pageTitle?.(ref) ?? null))}
      onOpenPage={(ref) => (ref.startsWith(PAGE_REF) ? pageOf(ref) >= 0 && select(pageOf(ref)) : extras?.onOpenPage?.(ref))}
      onPageToTopic={extras?.makeSubtopic ? (ref) => pageOf(ref) >= 0 && toSubtopic(pageOf(ref)) : undefined}
    />
  )
  const sectionsBar = (
    <div className="es-sections nb-sections" role="group" aria-label="Seções do caderno">
      {sections.map((s) => (
        <button key={s.id} type="button" className="es-chip" onClick={() => document.querySelector(`[data-block="${s.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
          {s.text}
        </button>
      ))}
      <button type="button" className="es-chip is-add" onClick={addSection}>
        <Plus className="h-3.5 w-3.5" aria-hidden /> Seção
      </button>
    </div>
  )
  const reader = (
    <>
      {flip && !(bare && layout !== 'page') && <Flipbook title={download?.title ?? label} pages={pages} cur={cur} onPage={select} onClose={() => setFlip(false)} look={lk.look} editor={editor} />}
      {drawer && <LookDrawer look={lk.look} own={lk.own} hasKey={!!lookKey} onChange={lk.set} onDefault={lk.makeDefault} onReset={lk.reset} onClose={() => setDrawer(false)} jeito={jeito} />}
    </>
  )
  const look = lookProps(lk.look)

  if (layout === 'page')
    return (
      <PageLayout
        pages={pages}
        cur={cur}
        color={color}
        info={info}
        title={download?.title ?? label}
        select={select}
        addPage={addPage}
        addSubpage={addSubpage}
        onDrop={(from, target, mode) => {
          const r = movePage(pages, from, target, mode)
          if (r.pages !== pages) setPages(r.pages, r.pages[r.at]?.id)
        }}
        rename={rename}
        focusTitle={renaming}
        onTitleDone={() => setRenaming(false)}
        look={lk.look}
        onWidth={(px) => lk.set(px ? { width: 'livre', px } : { width: 'estreita', px: undefined })}
        tools={
          <>
            <WidthButton look={lk.look} onChange={lk.set} />
            {lookBtn}
            {flipBtn}
            {downloadMenu}
            {optionsMenu}
          </>
        }
        sections={sectionsBar}
        editor={flip ? null : editor}
        reader={reader}
      />
    )

  const tabs = (
    <div className="nb-tabs" role="tablist" aria-label="Páginas do caderno">
      {pages.map((p, i) => (
        <button key={i} type="button" role="tab" aria-selected={i === cur} className={cn('nb-tab', i === cur && 'is-on', pageDepth(p) > 0 && 'is-inner')} onClick={() => (i !== cur ? select(i) : setRenaming(true))} onDoubleClick={() => i === cur && setRenaming(true)} style={{ '--i': i } as React.CSSProperties}>
          {pageDepth(p) > 0 && (
            <span className="nb-tab-in" aria-hidden>
              ↳
            </span>
          )}
          <span className="nb-tab-t">{p.title}</span>
          {i === cur && <PenLine className="nb-tab-pen" aria-hidden />}
        </button>
      ))}
      <button type="button" className="nb-tab is-add" onClick={addPage} aria-label="Nova página" title="Nova página">
        <Plus aria-hidden /> <span className="nb-tab-t">Página</span>
      </button>
    </div>
  )

  return (
    <section className={cn('nb', bare ? 'nb-c nb-bare' : `nb-${estilo}`)} style={{ '--c': color } as React.CSSProperties} aria-label={bare ? 'Anotação' : 'Caderno'}>
      <div className="nb-top">
        {!bare && <h2 className="nb-h">Caderno</h2>}
        {tabs}
        <div className="nb-tools">
          {lookBtn}
          {flipBtn}
          {optionsMenu}
          {downloadMenu}
          {!bare && onOpenFull && (
            <button type="button" className="nb-tool" onClick={() => onOpenFull(page.id)} aria-label="Página inteira" title="Abrir o caderno numa página grande, com as páginas do lado">
              <Maximize2 aria-hidden /> <span className="nb-tool-t">Página inteira</span>
            </button>
          )}
        </div>
      </div>
      {estilo === 'c' && !bare && <div className="nb-band" aria-hidden />}
      <div className="nb-body">
        {flip && bare ? (
          <Flipbook inline title={download?.title ?? label} pages={pages} cur={cur} onPage={select} onClose={() => setFlip(false)} look={lk.look} editor={editor} />
        ) : (
          <div className={cn('nb-sheet', look.className)} style={look.style}>
            {renaming ? <PageName title={page.title} onSave={(v) => (v.trim() && rename(v.trim()), setRenaming(false))} /> : null}
            {sectionsBar}
            {flip ? null : editor}
          </div>
        )}
      </div>
      {reader}
    </section>
  )
}

/** A página inteira do caderno, como no Notion: a árvore das páginas do lado e a página grande no meio. */
function PageLayout({ pages, cur, color, info, title, select, addPage, addSubpage, onDrop, rename, focusTitle, onTitleDone, tools, sections, editor, reader, look, onWidth }: { pages: NotePage[]; cur: number; color: string; info?: NotebookPageInfo; title: string; select: (i: number) => void; addPage: () => void; addSubpage: (i: number) => void; onDrop: (from: number, target: number, mode: 'inside' | 'before') => void; rename: (t: string) => void; focusTitle: boolean; onTitleDone: () => void; tools: ReactNode; sections: ReactNode; editor: ReactNode; reader: ReactNode; look: NotebookLook; onWidth: (px: number | null) => void }) {
  const page = pages[cur]!
  const [closed, setClosed] = useState<string[]>([])
  const [treeOpen, setTreeOpen] = useState(false)
  const [drag, setDrag] = useState<{ from: number; over: number; mode: 'inside' | 'before' } | null>(null)
  const ancestors = pageAncestors(pages, cur)
  const kids = childPages(pages, cur)
  // a árvore mostra o caminho da página aberta mesmo que estivesse fechado
  const isClosed = (i: number) => closed.includes(pages[i]!.id) && !ancestors.includes(i)
  const visible: number[] = []
  let hideBelow = Infinity
  pages.forEach((p, i) => {
    const d = pageDepth(p)
    if (d > hideBelow) return
    hideBelow = Infinity
    visible.push(i)
    if (isClosed(i)) hideBelow = d
  })
  const go = (i: number) => (select(i), setTreeOpen(false))
  const paperRef = useRef<HTMLDivElement>(null)
  const lp = lookProps(look, true)
  // 22/12: a árvore das páginas também alarga e estreita arrastando a beirada (como as divisórias do Fichário)
  const treeW = useStoredSize('caderno-arvore', 248, 180, 520)

  return (
    <section className="nb nb-c nb-page" style={{ '--c': color, '--nbp-tree-w': `${treeW.size}px` } as React.CSSProperties} aria-label="Caderno">
      <aside className={cn('nbp-tree', treeOpen && 'is-open')} aria-label="Páginas e subpáginas">
        <p className="nbp-tree-k">Páginas de {title}</p>
        <ul className="nbp-list" aria-label={`Páginas de ${title}`}>
          {visible.map((i) => {
            const p = pages[i]!
            const d = pageDepth(p)
            const hasKids = subtreeEnd(pages, i) > i + 1
            const open = hasKids && !isClosed(i)
            const over = drag && drag.over === i && drag.from !== i
            return (
              <li
                key={p.id}
                className={cn('nbp-row', i === cur && 'is-on', over && `is-drop-${drag!.mode}`)}
                style={{ '--d': d } as React.CSSProperties}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', p.id)
                  e.dataTransfer.effectAllowed = 'move'
                  setDrag({ from: i, over: i, mode: 'inside' })
                }}
                onDragOver={(e) => {
                  if (!drag) return
                  e.preventDefault()
                  const r = e.currentTarget.getBoundingClientRect()
                  const mode = e.clientY < r.top + r.height * 0.3 ? 'before' : 'inside'
                  if (drag.over !== i || drag.mode !== mode) setDrag({ ...drag, over: i, mode })
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  if (drag && drag.from !== i) onDrop(drag.from, i, drag.mode)
                  setDrag(null)
                }}
                onDragEnd={() => setDrag(null)}
              >
                {hasKids ? (
                  <button type="button" className="nbp-caret" aria-expanded={open} onClick={() => setClosed((c) => (c.includes(p.id) ? c.filter((x) => x !== p.id) : [...c, p.id]))} aria-label={`${open ? 'Fechar' : 'Abrir'} as páginas de dentro de ${p.title}`}>
                    {open ? <ChevronDown aria-hidden /> : <ChevronRight aria-hidden />}
                  </button>
                ) : (
                  <span className="nbp-caret" aria-hidden />
                )}
                <button type="button" className="nbp-name" onClick={() => go(i)} aria-current={i === cur ? 'page' : undefined}>
                  <FileText aria-hidden /> <span className="truncate">{p.title}</span>
                </button>
                <button type="button" className="nbp-add" onClick={() => addSubpage(i)} aria-label={`Nova página dentro de ${p.title}`} title="Nova página dentro desta">
                  <Plus aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
        <button type="button" className="nbp-new" onClick={addPage}>
          <Plus aria-hidden /> Nova página
        </button>
        {info && info.subs.length > 0 && (
          <>
            <p className="nbp-tree-k">Subtópicos</p>
            <ul className="nbp-list" aria-label="Subtópicos">
              {info.subs.map((s) => (
                <li key={s.id} className="nbp-row">
                  <span className="nbp-caret" aria-hidden />
                  <button type="button" className="nbp-name" onClick={() => info.openSub(s.id)}>
                    <FolderInput aria-hidden /> <span className="truncate">{s.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="nbp-hint">Arraste uma página para cima de outra para pôr dentro dela (ou para a beirada de cima, para pôr antes).</p>
      </aside>
      <ResizeHandle label="Largura das páginas do lado" {...treeW} className="fch-tree-rs nbp-tree-rs" />
      <div className="nbp-main">
        <div className="nbp-top">
          <button type="button" className="nb-tool nbp-tree-btn" aria-expanded={treeOpen} onClick={() => setTreeOpen(!treeOpen)}>
            <PanelLeft aria-hidden /> Páginas
          </button>
          <nav className="nbp-crumbs" aria-label="Onde está esta página">
            {info?.crumbs}
            {[...ancestors, cur].map((i) => (
              <Fragment key={pages[i]!.id}>
                <span aria-hidden> › </span>
                {i === cur ? (
                  <b>{pages[i]!.title}</b>
                ) : (
                  <button type="button" className="es-link" onClick={() => go(i)}>
                    {pages[i]!.title}
                  </button>
                )}
              </Fragment>
            ))}
          </nav>
          <div className="nb-tools">{tools}</div>
        </div>
        <div ref={paperRef} className={cn('nbp-paper', lp.className)} style={lp.style}>
          <PaperEdge paper={paperRef} onWidth={onWidth} />
          {info?.icon && (
            <div className="nbp-icon" aria-hidden>
              {info.icon}
            </div>
          )}
          <PageTitle key={`${page.id}:${page.title}`} title={page.title} onSave={rename} focus={focusTitle} onDone={onTitleDone} />
          {kids.length > 0 && (
            <ul className="nbp-kids" aria-label="Páginas dentro desta">
              {kids.map((k) => (
                <li key={pages[k]!.id}>
                  <button type="button" className="nbp-kid" onClick={() => go(k)}>
                    <FileText aria-hidden /> {pages[k]!.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {sections}
          {editor}
        </div>
      </div>
      {reader}
    </section>
  )
}

/** O título grande da página, que se edita ali mesmo. */
function PageTitle({ title, onSave, focus, onDone }: { title: string; onSave: (v: string) => void; focus: boolean; onDone: () => void }) {
  const [v, setV] = useState(title)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (focus) ref.current?.select()
  }, [focus])
  const save = () => {
    onDone()
    if (v.trim() && v.trim() !== title) onSave(v.trim())
    else setV(title)
  }
  return (
    <input
      ref={ref}
      className="nbp-title"
      value={v}
      aria-label="Nome da página"
      maxLength={80}
      onChange={(e) => setV(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          setV(title)
          e.currentTarget.blur()
        }
      }}
    />
  )
}

function PageName({ title, onSave }: { title: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(title)
  return (
    <input
      className="nb-page-in"
      value={v}
      autoFocus
      aria-label="Nome da página"
      maxLength={80}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => onSave(v)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onSave(v)
        if (e.key === 'Escape') onSave(title)
      }}
    />
  )
}

function Pop({ children, onClose, label }: { children: React.ReactNode; onClose: () => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const off = (e: MouseEvent) => ref.current && !ref.current.parentElement?.contains(e.target as Node) && onClose()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('mousedown', off)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', off)
      document.removeEventListener('keydown', esc)
    }
  }, [onClose])
  return (
    <div ref={ref} className="note-menu nb-pop" role="menu" aria-label={label}>
      {children}
    </div>
  )
}
