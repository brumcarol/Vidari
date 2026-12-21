import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, FolderInput, Maximize2, Minimize2, MoreHorizontal, PenLine, Plus, Trash2 } from 'lucide-react'
import { DownloadMenu } from './DownloadMenu'
import type { ExportDoc } from './exportNotes'
import { toast } from '@/design-system/components/Toaster'
import type { NoteBlock } from '@/domain/entities'
import { hasContent, joinPages, newBlockId, pageSections, splitPages } from '@/domain/studies'
import { cn } from '@/lib/cn'
import { usePreference } from '../prefs/usePreference'
import { NoteEditor } from './NoteEditor'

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

/** A página do próprio caderno citada no texto (bloco “Página”): `pg:<id do marcador>`. */
export const PAGE_REF = 'pg:'

/**
 * O caderno de um tópico: páginas (abas), seções dentro da página, o editor em blocos e o jeito de ver
 * (folha solta ou página limpa), que ela troca quando quiser.
 */
export function Notebook({ blocks, onChange, label, color, extras, download, bare }: { blocks: NoteBlock[]; onChange: (b: NoteBlock[]) => void; label: string; color: string; extras?: EditorExtras; bare?: boolean; download?: { title: string; subs: number; build: (what: 'pagina' | 'caderno' | 'subtopicos', page: number) => ExportDoc | null } }) {
  const [estilo, setEstilo] = useNotebookStyle()
  const pages = splitPages(blocks)
  const [idx, setIdx] = useState(0)
  const cur = Math.min(idx, pages.length - 1)
  const page = pages[cur] ?? { id: 'p0', title: 'Página 1', blocks: [], marker: null }
  const sections = pageSections(page.blocks)
  const [full, setFull] = useState(false)
  const [menu, setMenu] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [styleMenu, setStyleMenu] = useState(false)

  useEffect(() => {
    if (!full) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFull(false)
    window.addEventListener('keydown', onKey)
    document.body.classList.add('es-full-open')
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.classList.remove('es-full-open')
    }
  }, [full])

  const setPages = (next: typeof pages) => onChange(joinPages(next))
  const newPage = (title: string, id = newBlockId()) => ({ id, title, blocks: [{ id: newBlockId(), type: 'p' as const, text: '' }], marker: { id, type: 'sheet' as const, text: title } })
  // Um bloco “Página” escrito no meio do texto cria a página nova logo depois desta (a aba aparece em cima).
  const setPage = (next: NoteBlock[]) => {
    const known = new Set(pages.map((p) => p.id))
    const fresh = next.filter((b) => b.type === 'page' && b.ref?.startsWith(PAGE_REF) && !known.has(b.ref.slice(PAGE_REF.length))).map((b) => newPage(b.text || 'Nova página', b.ref!.slice(PAGE_REF.length)))
    const list = pages.map((p, i) => (i === cur ? { ...p, blocks: next } : p))
    setPages(fresh.length ? [...list.slice(0, cur + 1), ...fresh, ...list.slice(cur + 1)] : list)
  }
  const addPage = () => {
    setPages([...pages, newPage(`Página ${pages.length + 1}`)])
    setIdx(pages.length)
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
    const rest = pages
      .filter((_, k) => k !== i)
      .map((p) => ({ ...p, blocks: p.blocks.map((b) => (b.type === 'page' && b.ref === PAGE_REF + pg.id ? { ...b, ref: id, text: pg.title } : b)) }))
    setPages(rest.length ? rest : [newPage('Página 1', 'p0')].map((p) => ({ ...p, marker: null })))
    setIdx(Math.max(0, Math.min(i, rest.length - 1)))
    toast({ message: `“${pg.title}” virou subtópico.`, action: { label: 'Desfazer', onClick: () => (onChange(before), extras.undoSubtopic?.(id)) } })
  }
  const rename = (title: string) => setPages(pages.map((p, i) => (i === cur ? { ...p, title: title.slice(0, 80) } : p)))
  const move = (d: -1 | 1) => {
    const t = cur + d
    if (t < 0 || t >= pages.length) return
    const next = [...pages]
    ;[next[cur], next[t]] = [next[t]!, next[cur]!]
    setPages(next)
    setIdx(t)
  }
  const delPage = () => {
    if (pages.length < 2) return
    if (hasContent(page.blocks) && !window.confirm(`Apagar a página “${page.title}” e tudo o que está escrito nela?`)) return
    setPages(pages.filter((_, i) => i !== cur))
    setIdx(Math.max(0, cur - 1))
  }
  const addSection = () => setPage([...page.blocks, { id: newBlockId(), type: 'h2', text: 'Nova seção' }, { id: newBlockId(), type: 'p', text: '' }])

  const tabs = (
    <div className="nb-tabs" role="tablist" aria-label="Páginas do caderno">
      {pages.map((p, i) => (
        <button key={i} type="button" role="tab" aria-selected={i === cur} className={cn('nb-tab', i === cur && 'is-on')} onClick={() => (i !== cur ? (setIdx(i), setMenu(false), setRenaming(false)) : setRenaming(true))} onDoubleClick={() => i === cur && setRenaming(true)} style={{ '--i': i } as React.CSSProperties}>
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
    <section className={cn('nb', bare ? 'nb-c nb-bare' : `nb-${estilo}`, full && 'is-full')} style={{ '--c': color } as React.CSSProperties} aria-label={bare ? 'Anotação' : 'Caderno'}>
      <div className="nb-top">
        {!bare && <h2 className="nb-h">Caderno</h2>}
        {tabs}
        <div className="nb-tools">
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
                <button type="button" role="menuitem" className="note-menu-opt" disabled={cur === 0} onClick={() => (move(-1), setMenu(false))}>
                  <b>
                    <ArrowLeft className="nb-mi" aria-hidden /> Mover para antes
                  </b>
                </button>
                <button type="button" role="menuitem" className="note-menu-opt" disabled={cur === pages.length - 1} onClick={() => (move(1), setMenu(false))}>
                  <b>
                    <ArrowRight className="nb-mi" aria-hidden /> Mover para depois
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
          {download && (
            <DownloadMenu
              title="Baixar do caderno"
              options={[
                { key: 'pagina', label: 'Só esta página', hint: page.title },
                { key: 'caderno', label: 'O caderno todo', hint: pages.length === 1 ? `a página de ${download.title}` : `as ${pages.length} páginas de ${download.title}` },
                ...(download.subs ? [{ key: 'subtopicos', label: 'Com os subtópicos', hint: download.subs === 1 ? 'o tópico e o subtópico, em ordem' : `o tópico e os ${download.subs} subtópicos, em ordem` }] : []),
              ]}
              build={(k) => download.build(k as 'pagina' | 'caderno' | 'subtopicos', cur)}
            />
          )}
          {!bare && <span className="nb-anchor">
            <button type="button" className="nb-tool nb-style-btn" aria-label="Jeito de ver o caderno" aria-expanded={styleMenu} onClick={() => setStyleMenu(!styleMenu)}>
              <span className={cn('nb-swatch', `is-${estilo}`)} aria-hidden /> <span className="nb-tool-t">{NOTEBOOK_STYLES.find((s) => s.id === estilo)?.label}</span>
            </button>
            {styleMenu && (
              <Pop onClose={() => setStyleMenu(false)} label="Jeito de ver o caderno">
                <p className="note-menu-k">Vale para todos os cadernos</p>
                {NOTEBOOK_STYLES.map((s) => (
                  <button key={s.id} type="button" role="menuitemradio" aria-checked={s.id === estilo} className={cn('note-menu-opt nb-style-opt', s.id === estilo && 'is-on')} onClick={() => (setEstilo(s.id), setStyleMenu(false))}>
                    <span className={cn('nb-swatch', `is-${s.id}`)} aria-hidden />
                    <span>
                      <b>{s.label}</b>
                      <small>{s.hint}</small>
                    </span>
                  </button>
                ))}
              </Pop>
            )}
          </span>}
          {!bare && <button type="button" className="nb-tool" aria-pressed={full} aria-label={full ? 'Sair da tela cheia' : 'Tela cheia'} title={full ? 'Sair da tela cheia' : 'Tela cheia'} onClick={() => setFull(!full)}>
            {full ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />} <span className="nb-tool-t">{full ? 'Sair da tela cheia' : 'Tela cheia'}</span>
          </button>}
        </div>
      </div>
      {estilo === 'c' && !bare && <div className="nb-band" aria-hidden />}
      <div className="nb-body">
        <div className="nb-sheet">
          {renaming ? (
            <PageName title={page.title} onSave={(v) => (v.trim() && rename(v.trim()), setRenaming(false))} />
          ) : null}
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
          <NoteEditor
            key={`${cur}-${page.id}`}
            blocks={page.blocks}
            onChange={setPage}
            label={label}
            onCreatePage={async () => ({ id: PAGE_REF + newBlockId(), title: 'Nova página' })}
            pageTitle={(ref) => (ref.startsWith(PAGE_REF) ? (pages[pageOf(ref)]?.title ?? null) : (extras?.pageTitle?.(ref) ?? null))}
            onOpenPage={(ref) => (ref.startsWith(PAGE_REF) ? pageOf(ref) >= 0 && (setIdx(pageOf(ref)), setRenaming(false)) : extras?.onOpenPage?.(ref))}
            onPageToTopic={extras?.makeSubtopic ? (ref) => pageOf(ref) >= 0 && toSubtopic(pageOf(ref)) : undefined}
          />
        </div>
      </div>
    </section>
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
