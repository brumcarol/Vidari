import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronRight, CopyPlus, FileText, GripVertical, ImagePlus, Link2, Plus, Trash2, ArrowUp, ArrowDown, Highlighter, Eraser, Rows3, SeparatorVertical } from 'lucide-react'
import type { NoteBlock, NoteBlockType } from '@/domain/entities'
import { applyMark, clearMarks, joinMarks, markRuns, newBlockId, boardTable, newTable, shiftMarks, splitMarks, styleAt, type MarkStyle } from '@/domain/studies'
import { TableBlock } from './TableBlock'
import { ColorDots } from '../common/Capsule'
import { MediaError, uploadFile, uploadPhoto, useFileUrl, usePhotoUrl } from '@/data/media'
import { embedUrl } from '../music/embed'
import { CropButton } from '../common/CropButton'
import { toast } from '@/design-system/components/Toaster'
import { cn } from '@/lib/cn'

/**
 * O caderno de um tópico: blocos como no Notion.
 * Digite “/” para escolher o bloco; atalhos: “# ”, “## ”, “### ”, “- ”, “1. ”, “[] ”, “> ”.
 * Enter cria o próximo bloco; Backspace no começo volta para texto ou junta com o de cima; Tab recua a lista.
 */

type Opt = { type: NoteBlockType; label: string; hint: string; keys: string; n?: number }
export const BLOCK_OPTIONS: Opt[] = [
  { type: 'p', label: 'Texto', hint: 'Um parágrafo', keys: 'texto paragrafo p' },
  { type: 'h1', label: 'Título 1', hint: 'Título grande', keys: 'titulo h1 #' },
  { type: 'h2', label: 'Título 2', hint: 'Título médio', keys: 'subtitulo h2 ##' },
  { type: 'h3', label: 'Título 3', hint: 'Título menor', keys: 'titulo pequeno h3 ###' },
  { type: 'h4', label: 'Título 4', hint: 'O menor dos títulos', keys: 'titulo pequeno h4 ####' },
  { type: 'ul', label: 'Lista com bolinhas', hint: 'Uma coisa por linha', keys: 'lista marcadores -' },
  { type: 'ol', label: 'Lista numerada', hint: '1, 2, 3…', keys: 'lista numerada numeros 1.' },
  { type: 'todo', label: 'Lista de tarefas', hint: 'Caixinhas para marcar', keys: 'checklist tarefa caixa todo []' },
  { type: 'callout', label: 'Destaque', hint: 'Caixa colorida com ícone', keys: 'destaque callout aviso dica' },
  { type: 'quote', label: 'Citação', hint: 'Trecho com barra ao lado', keys: 'citacao quote >' },
  { type: 'toggle', label: 'Lista que encolhe', hint: 'Abre e fecha o texto de dentro', keys: 'alternador toggle esconder recolhivel lista encolhe' },
  ...[1, 2, 3, 4].map((n) => ({ type: 'toggle' as const, n, label: `Título ${n} que encolhe`, hint: 'O título abre e fecha o que está dentro', keys: `titulo toggle recolhivel encolhe h${n}` })),
  { type: 'image', label: 'Imagem', hint: 'Foto do aparelho ou endereço', keys: 'imagem foto figura' },
  { type: 'gallery', label: 'Galeria', hint: 'Várias fotos ou GIFs lado a lado', keys: 'galeria fotos colagem imagens gif mosaico' },
  { type: 'video', label: 'Vídeo ou GIF', hint: 'Vídeo curto enviado, GIF ou link do YouTube', keys: 'video gif youtube filme animacao' },
  { type: 'link', label: 'Link', hint: 'Endereço com nome', keys: 'link endereco site url' },
  { type: 'divider', label: 'Linha horizontal', hint: 'Separa as partes', keys: 'separador horizontal linha divisor ---' },
  { type: 'table', label: 'Tabela', hint: 'Linhas e colunas, com cápsulas, datas e filtros', keys: 'tabela planilha linhas grade table' },
  { type: 'table', n: 2, label: 'Quadro', hint: 'Cartões em colunas por status', keys: 'quadro kanban status cartoes' },
  { type: 'table', n: 3, label: 'Galeria de cartões', hint: 'Um cartão para cada linha', keys: 'galeria cartoes tabela' },
  { type: 'columns', n: 2, label: '2 colunas', hint: 'Lado a lado; arraste o meio para mudar a largura', keys: 'colunas lado a lado duas 2' },
  { type: 'columns', n: 3, label: '3 colunas', hint: 'Três lado a lado', keys: 'colunas lado a lado tres 3' },
  { type: 'columns', n: 4, label: '4 colunas', hint: 'Quatro lado a lado', keys: 'colunas lado a lado quatro 4' },
  { type: 'columns', n: 5, label: '5 colunas', hint: 'Cinco lado a lado', keys: 'colunas lado a lado cinco 5' },
  { type: 'columns', n: 1, label: 'Linha vertical', hint: 'Dois lados com uma linha no meio', keys: 'linha vertical divisor lado' },
  { type: 'page', label: 'Página', hint: 'Uma página nova do caderno, com aba em cima', keys: 'pagina interna subtopico subpagina nova aba' },
]
const TEXT_TYPES: NoteBlockType[] = ['p', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'todo', 'callout', 'quote', 'toggle']
const LISTS: NoteBlockType[] = ['ul', 'ol', 'todo']
const CALLOUT_COLORS = ['#4778d0', '#3f8f5a', '#d9a21b', '#c0642c', '#c2577f', '#7a4fa0', '#8a8698']
const PLACEHOLDER: Partial<Record<NoteBlockType, string>> = { h1: 'Título 1', h2: 'Título 2', h3: 'Título 3', h4: 'Título 4', ul: 'Item da lista', ol: 'Item', todo: 'Coisa para fazer', callout: 'Escreva o destaque', quote: 'Citação', toggle: 'O que aparece fechado' }
/** Cores do texto e do marca-texto (pedido de 21/12), como no Notion; o círculo do fim escolhe qualquer outra. */
export const TEXT_COLORS = [['#8a8698', 'Cinza'], ['#9a6a4a', 'Marrom'], ['#c0642c', 'Laranja'], ['#b8901a', 'Amarelo'], ['#3f8f5a', 'Verde'], ['#4778d0', 'Azul'], ['#7a4fa0', 'Roxo'], ['#c2577f', 'Rosa'], ['#c0433a', 'Vermelho']] as const
export const HIGHLIGHTS = [['#ecebe7', 'Cinza'], ['#f1e4d8', 'Marrom'], ['#fbe1cc', 'Laranja'], ['#fbf0b4', 'Amarelo'], ['#d9efdc', 'Verde'], ['#d8e6f8', 'Azul'], ['#e9ddf3', 'Roxo'], ['#f8dbe6', 'Rosa'], ['#f8d7d3', 'Vermelho']] as const
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const SHORTCUTS: [RegExp, NoteBlockType, Partial<NoteBlock>?][] = [
  [/^#\s$/, 'h1'],
  [/^##\s$/, 'h2'],
  [/^###\s$/, 'h3'],
  [/^####\s$/, 'h4'],
  [/^[-*]\s$/, 'ul'],
  [/^1[.)]\s$/, 'ol'],
  [/^\[\s?\]\s$/, 'todo', { checked: false }],
  [/^>\s$/, 'quote'],
  [/^---$/, 'divider'],
]

type EditorProps = { /** as páginas do caderno, para mover a linha */ moveTo?: { id: string; title: string; current: boolean }[]; onMoveBlock?: (b: NoteBlock, pageId: string) => void; blocks: NoteBlock[]; onChange: (b: NoteBlock[]) => void; /** cria o subtópico e devolve o id */ onCreatePage?: () => Promise<{ id: string; title: string } | null>; pageTitle?: (id: string) => string | null; onOpenPage?: (id: string) => void; /** a página citada vira subtópico */ onPageToTopic?: (ref: string) => void; label?: string; placeholder?: string; /** dentro de uma coluna (sem colunas dentro de colunas) */ nested?: boolean }

export function NoteEditor(props: EditorProps) {
  const { blocks, onChange, onCreatePage, pageTitle, onOpenPage, onPageToTopic, label = 'Caderno', placeholder = 'Escreva aqui. Digite “/” para títulos, listas, checklist, imagem, link e mais.', nested } = props
  const list = blocks.length ? blocks : EMPTY_DOC
  const [bubble, setBubble] = useState<{ id: string; s: number; e: number; x: number; y: number } | null>(null)
  const refs = useRef(new Map<string, HTMLTextAreaElement>())
  const [focus, setFocus] = useState<{ id: string; pos: number | 'end' } | null>(null)
  const [slash, setSlash] = useState<{ id: string; index: number } | null>(null)
  const [menu, setMenu] = useState<string | null>(null)
  const [drag, setDrag] = useState<{ from: string; over: number | null } | null>(null)

  useLayoutEffect(() => {
    if (!focus) return
    const el = refs.current.get(focus.id)
    if (el) {
      el.focus()
      const p = focus.pos === 'end' ? el.value.length : Math.min(focus.pos, el.value.length)
      el.setSelectionRange(p, p)
    }
    setFocus(null)
  }, [focus, list])

  const commit = (next: NoteBlock[]) => onChange(next)
  const patch = (id: string, p: Partial<NoteBlock>) => commit(list.map((b) => (b.id === id ? { ...b, ...p } : b)))
  const insertAfter = (id: string | null, b: NoteBlock, focusIt = true) => {
    const i = id ? list.findIndex((x) => x.id === id) : list.length - 1
    const next = [...list.slice(0, i + 1), b, ...list.slice(i + 1)]
    commit(next)
    if (focusIt && TEXT_TYPES.includes(b.type)) setFocus({ id: b.id, pos: 0 })
  }
  const remove = (id: string) => {
    const i = list.findIndex((x) => x.id === id)
    const next = list.filter((x) => x.id !== id)
    commit(next.length ? next : [{ id: newBlockId(), type: 'p', text: '' }])
    const prev = next[Math.max(0, i - 1)]
    if (prev && TEXT_TYPES.includes(prev.type)) setFocus({ id: prev.id, pos: 'end' })
  }
  const move = (id: string, to: number) => {
    const i = list.findIndex((x) => x.id === id)
    if (i < 0 || to < 0 || to >= list.length || to === i) return
    const next = [...list]
    const [b] = next.splice(i, 1)
    next.splice(to, 0, b!)
    commit(next)
  }

  const turnInto = async (id: string, type: NoteBlockType, n?: number) => {
    setSlash(null)
    setMenu(null)
    const b = list.find((x) => x.id === id)
    if (!b) return
    const text = b.text.startsWith('/') ? '' : b.text
    if (type === 'page') {
      if (!onCreatePage) return
      const page = await onCreatePage()
      if (!page) return
      commit(list.map((x) => (x.id === id ? { id, type: 'page', text: page.title, ref: page.id } : x)))
      return
    }
    if (type === 'table') {
      const nb: NoteBlock = { id: newBlockId(), type: 'p', text: '' }
      const i = list.findIndex((x) => x.id === id)
      commit([...list.slice(0, i), { id, type: 'table', text: '', ...(n ? boardTable(n === 2 ? 'quadro' : 'galeria') : newTable()) }, nb, ...list.slice(i + 1)])
      return
    }
    if (type === 'columns') {
      const nb: NoteBlock = { id: newBlockId(), type: 'p', text: '' }
      const i = list.findIndex((x) => x.id === id)
      const first: NoteBlock = { id: newBlockId(), type: 'p', text, ...(text && text === b.text && b.marks ? { marks: b.marks } : {}) }
      const kids = Array.from({ length: Math.max(2, n ?? 2) }, (_, k) => (k === 0 ? [first] : [{ id: newBlockId(), type: 'p' as const, text: '' }]))
      commit([...list.slice(0, i), { id, type: 'columns', text: '', kids, ...(n === 1 ? { rule: true } : {}) }, nb, ...list.slice(i + 1)])
      return
    }
    if (type === 'divider') {
      const nb: NoteBlock = { id: newBlockId(), type: 'p', text: '' }
      const i = list.findIndex((x) => x.id === id)
      commit([...list.slice(0, i), { id, type: 'divider', text: '' }, nb, ...list.slice(i + 1)])
      setFocus({ id: nb.id, pos: 0 })
      return
    }
    const extra: Partial<NoteBlock> = type === 'todo' ? { checked: false } : type === 'callout' ? { color: b.color ?? CALLOUT_COLORS[0] } : type === 'toggle' ? { ...(n ? { lvl: n } : {}), ...(b.type === 'toggle' ? { body: b.body, checked: b.checked } : {}) } : {}
    const keep = TEXT_TYPES.includes(type) && text === b.text && b.marks ? { marks: b.marks } : {}
    commit(list.map((x) => (x.id === id ? { id, type, text: TEXT_TYPES.includes(type) ? text : '', ...keep, ...extra, ...(type === 'image' || type === 'link' || type === 'video' ? { url: '' } : {}), ...(type === 'gallery' ? { refs: [] } : {}) } : x)))
    if (TEXT_TYPES.includes(type)) setFocus({ id, pos: 'end' })
  }

  const slashOptions = (b: NoteBlock) => {
    const q = fold(b.text.slice(1))
    return BLOCK_OPTIONS.filter((o) => (o.type !== 'page' || onCreatePage) && (o.type !== 'columns' || !nested) && (!q || fold(`${o.label} ${o.keys}`).includes(q)))
  }

  const onText = (b: NoteBlock, value: string) => {
    for (const [re, type, extra] of SHORTCUTS) {
      if (re.test(value) && b.type === 'p') {
        if (type === 'divider') return void turnInto(b.id, 'divider')
        commit(list.map((x) => (x.id === b.id ? { id: b.id, type, text: '', ...extra } : x)))
        setFocus({ id: b.id, pos: 0 })
        return
      }
    }
    if (value.startsWith('/') && !value.includes('\n') && value.length <= 30) setSlash((s) => (s?.id === b.id ? s : { id: b.id, index: 0 }))
    else if (slash?.id === b.id) setSlash(null)
    patch(b.id, { text: value, marks: shiftMarks(b.marks, b.text, value) })
  }

  // ---- cores e estilos de pedaços do texto (bolha ao selecionar) ----
  const readSel = (el: HTMLTextAreaElement, b: NoteBlock) => {
    if (!TEXT_TYPES.includes(b.type) || el.selectionStart === el.selectionEnd || b.text.startsWith('/')) return setBubble((v) => (v?.id === b.id ? null : v))
    const r = el.getBoundingClientRect()
    const p = caretXY(el, el.selectionStart)
    setBubble({ id: b.id, s: el.selectionStart, e: el.selectionEnd, x: Math.max(8, Math.min(window.innerWidth - 300, r.left + p.x - 20)), y: r.top + p.y - el.scrollTop })
  }
  const styleSel = (st: MarkStyle | 'clear') => {
    if (!bubble) return
    const b = list.find((x) => x.id === bubble.id)
    if (!b) return
    const marks = st === 'clear' ? clearMarks(b.marks, b.text.length, bubble.s, bubble.e) : applyMark(b.marks, b.text.length, bubble.s, bubble.e, st)
    patch(b.id, { marks })
  }
  const toggleSel = (k: 'b' | 'i' | 'u' | 'x') => {
    if (!bubble) return
    const b = list.find((x) => x.id === bubble.id)
    if (b) styleSel({ [k]: styleAt(b.marks, b.text.length, bubble.s, bubble.e)[k] ? undefined : true })
  }

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>, b: NoteBlock) => {
    const el = e.currentTarget
    const at = el.selectionStart
    const collapsed = at === el.selectionEnd
    if (slash?.id === b.id) {
      const opts = slashOptions(b)
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const d = e.key === 'ArrowDown' ? 1 : -1
        setSlash({ id: b.id, index: (slash.index + d + opts.length) % Math.max(1, opts.length) })
        return
      }
      if (e.key === 'Enter' && opts.length) {
        e.preventDefault()
        const o = opts[Math.min(slash.index, opts.length - 1)]!
        void turnInto(b.id, o.type, o.n)
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        setSlash(null)
        return
      }
    }
    if (e.key === 'Enter' && !e.shiftKey && b.type !== 'toggle' && b.type !== 'callout' && b.type !== 'quote') {
      e.preventDefault()
      if (LISTS.includes(b.type) && !b.text.trim()) {
        if (b.indent) return patch(b.id, { indent: b.indent - 1 })
        return patch(b.id, { type: 'p', checked: undefined })
      }
      const before = b.text.slice(0, at)
      const after = b.text.slice(el.selectionEnd)
      const [ma, mb] = splitMarks(shiftMarks(b.marks, b.text, before + after), before.length + after.length, at)
      const type: NoteBlockType = LISTS.includes(b.type) ? b.type : 'p'
      const nb: NoteBlock = { id: newBlockId(), type, text: after, ...(mb ? { marks: mb } : {}), ...(type === 'todo' ? { checked: false } : {}), ...(b.indent ? { indent: b.indent } : {}) }
      const i = list.findIndex((x) => x.id === b.id)
      commit([...list.slice(0, i), { ...b, text: before, marks: ma }, nb, ...list.slice(i + 1)])
      setFocus({ id: nb.id, pos: 0 })
      return
    }
    if (e.key === 'Backspace' && collapsed && at === 0) {
      if (b.type !== 'p') {
        e.preventDefault()
        if (b.indent) return patch(b.id, { indent: b.indent - 1 })
        return patch(b.id, { type: 'p', checked: undefined })
      }
      const i = list.findIndex((x) => x.id === b.id)
      const prev = list[i - 1]
      if (!prev) return
      e.preventDefault()
      if (TEXT_TYPES.includes(prev.type)) {
        const pos = prev.text.length
        commit(list.filter((x) => x.id !== b.id).map((x) => (x.id === prev.id ? { ...x, text: x.text + b.text, marks: joinMarks(x.marks, x.text.length, b.marks, b.text.length) } : x)))
        setFocus({ id: prev.id, pos })
      } else if (!b.text) {
        commit(list.filter((x) => x.id !== prev.id))
        setFocus({ id: b.id, pos: 0 })
      }
      return
    }
    if ((e.ctrlKey || e.metaKey) && !collapsed && ['b', 'i', 'u'].includes(e.key.toLowerCase()) && TEXT_TYPES.includes(b.type)) {
      e.preventDefault()
      const k = e.key.toLowerCase() as 'b' | 'i' | 'u'
      const cur = styleAt(b.marks, b.text.length, at, el.selectionEnd)
      patch(b.id, { marks: applyMark(b.marks, b.text.length, at, el.selectionEnd, { [k]: cur[k] ? undefined : true }) })
      return
    }
    if (e.key === 'Tab' && LISTS.includes(b.type)) {
      e.preventDefault()
      patch(b.id, { indent: Math.max(0, Math.min(3, (b.indent ?? 0) + (e.shiftKey ? -1 : 1))) })
      return
    }
    const textIdx = list.filter((x) => TEXT_TYPES.includes(x.type))
    const ti = textIdx.findIndex((x) => x.id === b.id)
    if (e.key === 'ArrowUp' && collapsed && !el.value.slice(0, at).includes('\n') && ti > 0) {
      e.preventDefault()
      setFocus({ id: textIdx[ti - 1]!.id, pos: 'end' })
    }
    if (e.key === 'ArrowDown' && collapsed && !el.value.slice(at).includes('\n') && ti < textIdx.length - 1) {
      e.preventDefault()
      setFocus({ id: textIdx[ti + 1]!.id, pos: 0 })
    }
  }

  // números das listas numeradas (seguidas, no mesmo recuo)
  const numbers = useMemo(() => {
    const out = new Map<string, number>()
    const count: number[] = []
    for (const b of list) {
      if (b.type !== 'ol') {
        count.length = 0
        continue
      }
      const lv = b.indent ?? 0
      count.length = lv + 1
      count[lv] = (count[lv] ?? 0) + 1
      out.set(b.id, count[lv]!)
    }
    return out
  }, [list])

  const textArea = (b: NoteBlock, cls?: string) => {
    const field = (
    <AutoText
      key={b.id}
      ref={(el) => {
        if (el) refs.current.set(b.id, el)
        else refs.current.delete(b.id)
      }}
      className={cn('note-text', cls)}
      value={b.text}
      placeholder={list.length === 1 && b.type === 'p' ? placeholder : (PLACEHOLDER[b.type] ?? 'Digite “/” para escolher o bloco')}
      aria-label={BLOCK_OPTIONS.find((o) => o.type === b.type)?.label ?? 'Texto'}
      onChange={(v) => onText(b, v)}
      onKeyDown={(e) => onKey(e, b)}
      onSelect={(e) => readSel(e.currentTarget, b)}
      onBlur={() => setTimeout(() => setSlash((s) => (s?.id === b.id ? null : s)), 150)}
    />
    )
    if (!b.marks?.length) return field
    // com cores: o texto de verdade fica transparente e o espelho (atrás) desenha as cores no mesmo lugar
    return (
      <div className="note-mk">
        <div className={cn('note-text note-mirror', cls)} aria-hidden>
          {markRuns(b.text, b.marks).map((r, k) => (
            <span key={k} style={markCss(r.st)}>
              {r.t}
            </span>
          ))}
          {'\u200b'}
        </div>
        {field}
      </div>
    )
  }
  const bubbleBlock = bubble ? list.find((x) => x.id === bubble.id) : undefined

  return (
    <div className={cn('note-editor', nested && 'is-nested')} role="group" aria-label={label}>
      {list.map((b, i) => (
        <div
          key={b.id}
          data-block={b.id}
          className={cn('note-row', `is-${b.type}`, drag?.over === i && 'is-drop', menu === b.id && 'is-menu')}
          style={{ paddingLeft: b.indent ? `${b.indent * 1.5}rem` : undefined }}
          onDragOver={(e) => {
            if (!drag) return
            e.preventDefault()
            if (drag.over !== i) setDrag({ ...drag, over: i })
          }}
          onDrop={(e) => {
            e.preventDefault()
            if (drag) move(drag.from, i)
            setDrag(null)
          }}
        >
          <div className="note-gutter">
            <button type="button" className="note-g-btn" aria-label="Adicionar bloco abaixo" title="Adicionar bloco abaixo" onClick={() => {
                const nid = newBlockId()
                insertAfter(b.id, { id: nid, type: 'p', text: '' })
                setSlash({ id: nid, index: 0 })
              }}>
              <Plus />
            </button>
            <button
              type="button"
              className="note-g-btn"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move'
                setDrag({ from: b.id, over: null })
              }}
              onDragEnd={() => setDrag(null)}
              aria-label="Opções do bloco"
              aria-expanded={menu === b.id}
              title="Arraste para mover; toque para as opções"
              onClick={() => setMenu(menu === b.id ? null : b.id)}
            >
              <GripVertical />
            </button>
          </div>
          <div className="note-body">
            {b.type === 'ul' && <span className="note-bullet" aria-hidden>•</span>}
            {b.type === 'ol' && <span className="note-num" aria-hidden>{numbers.get(b.id)}.</span>}
            {b.type === 'todo' && <input type="checkbox" className="note-check" checked={!!b.checked} onChange={(e) => patch(b.id, { checked: e.target.checked })} aria-label={`Marcar: ${b.text || 'item'}`} />}
            {b.type === 'callout' && (
              <button type="button" className="note-callout-dot" style={{ background: b.color ?? CALLOUT_COLORS[0] }} aria-label="Mudar a cor do destaque" onClick={() => patch(b.id, { color: CALLOUT_COLORS[(CALLOUT_COLORS.indexOf(b.color ?? CALLOUT_COLORS[0]!) + 1) % CALLOUT_COLORS.length] })} />
            )}
            {b.type === 'toggle' && (
              <button type="button" className={cn('note-toggle-btn', b.checked && 'is-open')} aria-label={b.checked ? 'Fechar' : 'Abrir'} aria-expanded={!!b.checked} onClick={() => patch(b.id, { checked: !b.checked })}>
                <ChevronRight />
              </button>
            )}
            {TEXT_TYPES.includes(b.type) && (
              <div className={cn('min-w-0 flex-1', b.type === 'callout' && 'note-callout')} style={b.type === 'callout' ? ({ '--c': b.color ?? CALLOUT_COLORS[0] } as React.CSSProperties) : undefined}>
                {textArea(b, cn(b.type === 'todo' && b.checked && 'is-checked', b.marks?.length && 'has-marks', b.type === 'toggle' && b.lvl && `is-lvl${b.lvl}`) || undefined)}
                {b.type === 'toggle' && b.checked && <AutoText className="note-text note-toggle-body" value={b.body ?? ''} placeholder="O que fica dentro (escreva aqui)" aria-label="Texto de dentro do alternador" onChange={(v) => patch(b.id, { body: v })} />}
              </div>
            )}
            {b.type === 'divider' && <hr className="note-hr" />}
            {b.type === 'image' && <ImageBlock block={b} onPatch={(p) => patch(b.id, p)} />}
            {b.type === 'gallery' && <GalleryBlock block={b} onPatch={(p) => patch(b.id, p)} />}
            {b.type === 'video' && <VideoBlock block={b} onPatch={(p) => patch(b.id, p)} />}
            {b.type === 'link' && <LinkBlock block={b} onPatch={(p) => patch(b.id, p)} />}
            {b.type === 'table' && <TableBlock block={b} onPatch={(p) => patch(b.id, p)} />}
            {b.type === 'columns' && <ColumnsBlock block={b} onPatch={(p) => patch(b.id, p)} editor={props} />}
            {b.type === 'page' && (
              <span className="note-page-row">
                <button type="button" className="note-page" onClick={() => b.ref && onOpenPage?.(b.ref)}>
                  <FileText aria-hidden /> <span>{(b.ref && pageTitle?.(b.ref)) || b.text || 'Página'}</span>
                  {b.ref && !pageTitle?.(b.ref) && <small className="text-muted">(apagada)</small>}
                </button>
                {onPageToTopic && b.ref?.startsWith('pg:') && pageTitle?.(b.ref) && (
                  <button type="button" className="note-page-sub" onClick={() => onPageToTopic(b.ref!)} aria-label={`Virar subtópico: ${pageTitle(b.ref)}`}>
                    Virar subtópico
                  </button>
                )}
              </span>
            )}
          </div>
          {slash?.id === b.id && (
            <SlashMenu
              options={slashOptions(b)}
              index={slash.index}
              onPick={(o) => void turnInto(b.id, o.type, o.n)}
            />
          )}
          {menu === b.id && (
            <BlockMenu
              block={b}
              first={i === 0}
              last={i === list.length - 1}
              canPage={!!onCreatePage}
              onClose={() => setMenu(null)}
              onTurn={(t, n) => void turnInto(b.id, t, n)}
              onRule={() => patch(b.id, { rule: !b.rule })}
              moveTo={props.moveTo?.filter((x) => !x.current).map((x) => ({ title: x.title, go: () => props.onMoveBlock?.(b, x.id) }))}
              onUp={() => move(b.id, i - 1)}
              onDown={() => move(b.id, i + 1)}
              onDuplicate={() => insertAfter(b.id, { ...b, id: newBlockId(), ...(b.type === 'page' ? { type: 'p' as const, ref: undefined } : {}) }, false)}
              onDelete={() => remove(b.id)}
              onCols={(n) => patch(b.id, setColumnCount(b, n))}
              onUnwrap={() => {
                const i = list.findIndex((x) => x.id === b.id)
                const flat = (b.kids ?? []).flat().filter((k) => k.text || k.type !== 'p')
                commit([...list.slice(0, i), ...flat, ...list.slice(i + 1)])
              }}
            />
          )}
        </div>
      ))}
      <button type="button" className={cn('note-add-end', nested && 'is-small')} onClick={() => insertAfter(null, { id: newBlockId(), type: 'p', text: '' })}>
        <Plus aria-hidden /> {nested ? 'Bloco' : 'Novo bloco'}
      </button>
      {bubble && bubbleBlock && (
        <FormatBubble key={`${bubble.id}-${bubble.s}-${bubble.e}`} x={bubble.x} y={bubble.y} style={styleAt(bubbleBlock.marks, bubbleBlock.text.length, bubble.s, bubble.e)} onToggle={toggleSel} onStyle={styleSel} onClose={() => setBubble(null)} />
      )}
    </div>
  )
}

/** O estilo de um pedaço no espelho: só o que não muda a largura das letras (para o cursor não sair do lugar). */
function markCss(st: MarkStyle): React.CSSProperties | undefined {
  if (!Object.keys(st).length) return undefined
  const deco = [st.u && 'underline', st.x && 'line-through'].filter(Boolean).join(' ')
  return {
    color: st.c,
    background: st.h,
    borderRadius: st.h ? 3 : undefined,
    textShadow: st.b ? '0.035em 0 0 currentColor, -0.01em 0 0 currentColor' : undefined,
    fontStyle: st.i ? 'italic' : undefined,
    fontSynthesis: st.i ? 'style' : undefined,
    textDecorationLine: deco || undefined,
    WebkitBoxDecorationBreak: 'clone',
    boxDecorationBreak: 'clone',
  }
}

/** A posição (em px, dentro do campo) de uma letra do campo de texto: mede num espelho escondido. */
function caretXY(el: HTMLTextAreaElement, pos: number) {
  const cs = getComputedStyle(el)
  const d = document.createElement('div')
  for (const k of ['font', 'letterSpacing', 'lineHeight', 'padding', 'border', 'boxSizing', 'textTransform', 'wordSpacing', 'tabSize'] as const) d.style[k] = cs[k]
  d.style.cssText += ';position:absolute;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word;top:0;left:-9999px'
  d.style.width = `${el.clientWidth}px`
  d.textContent = el.value.slice(0, pos)
  const m = document.createElement('span')
  m.textContent = el.value.slice(pos) || '.'
  d.appendChild(m)
  document.body.appendChild(d)
  const out = { x: m.offsetLeft, y: m.offsetTop }
  document.body.removeChild(d)
  return out
}

/** A bolha que aparece ao selecionar um pedaço do texto: negrito, itálico, sublinhado, riscado, cor e marca-texto. */
function FormatBubble({ x, y, style, onToggle, onStyle, onClose }: { x: number; y: number; style: MarkStyle; onToggle: (k: 'b' | 'i' | 'u' | 'x') => void; onStyle: (st: MarkStyle | 'clear') => void; onClose: () => void }) {
  const [pal, setPal] = useState<'c' | 'h' | null>(null)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const off = () => onClose()
    const out = (e: MouseEvent) => !box.current?.contains(e.target as Node) && onClose()
    window.addEventListener('scroll', off, true)
    document.addEventListener('mousedown', out)
    const esc = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('scroll', off, true)
      document.removeEventListener('keydown', esc)
      document.removeEventListener('mousedown', out)
    }
  }, [onClose])
  // cabe sempre na tela: ao abrir as cores (mais altas), o menu sobe ou anda para o lado; no celular, acima da barra de baixo
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    el.style.transform = ''
    const r = el.getBoundingClientRect()
    const floor = window.innerHeight - (window.innerWidth < 760 ? 84 : 12)
    const dx = Math.min(0, window.innerWidth - 8 - r.right) || Math.max(0, 8 - r.left)
    const dy = Math.max(Math.min(0, floor - r.bottom), 8 - r.top)
    if (dx || dy) el.style.transform = `translate(${dx}px, ${dy}px)`
  }, [pal, x, y])
  const keep = (e: React.MouseEvent) => !(e.target as HTMLElement).closest('input') && e.preventDefault()
  const top = y < 70 ? y + 30 : y - 44
  return createPortal(
    <div ref={box} className="note-bubble" role="toolbar" aria-label="Formatar o trecho" style={{ left: x, top }} onMouseDown={keep}>
      <div className="note-bubble-row">
        <button type="button" aria-pressed={!!style.b} aria-label="Negrito" title="Negrito (Ctrl+B)" onClick={() => onToggle('b')}>
          <b>B</b>
        </button>
        <button type="button" aria-pressed={!!style.i} aria-label="Itálico" title="Itálico (Ctrl+I)" onClick={() => onToggle('i')}>
          <i style={{ fontFamily: 'Georgia, serif' }}>I</i>
        </button>
        <button type="button" aria-pressed={!!style.u} aria-label="Sublinhado" title="Sublinhado (Ctrl+U)" onClick={() => onToggle('u')}>
          <u>U</u>
        </button>
        <button type="button" aria-pressed={!!style.x} aria-label="Riscado" title="Riscado" onClick={() => onToggle('x')}>
          <s>S</s>
        </button>
        <span className="note-bubble-sep" />
        <button type="button" aria-expanded={pal === 'c'} aria-label="Cor do texto" title="Cor do texto" onClick={() => setPal(pal === 'c' ? null : 'c')}>
          <span className="note-bubble-a" style={{ color: style.c ?? undefined, borderColor: style.c ?? undefined }}>A</span>
        </button>
        <button type="button" aria-expanded={pal === 'h'} aria-label="Marca-texto" title="Marca-texto" onClick={() => setPal(pal === 'h' ? null : 'h')}>
          <Highlighter />
          <i className="note-bubble-hl" style={{ background: style.h ?? 'transparent' }} />
        </button>
        <span className="note-bubble-sep" />
        <button type="button" aria-label="Tirar a formatação" title="Tirar a formatação" onClick={() => onStyle('clear')}>
          <Eraser />
        </button>
      </div>
      {pal && (
        <div className="note-bubble-pal">
          <ColorDots label={pal === 'c' ? 'Cor do texto' : 'Cor do marca-texto'} value={(pal === 'c' ? style.c : style.h) ?? null} colors={pal === 'c' ? TEXT_COLORS : HIGHLIGHTS} auto autoLabel={pal === 'c' ? 'Cor normal' : 'Sem marca-texto'} onPick={(hex) => onStyle({ [pal]: hex ?? undefined })} />
        </div>
      )}
    </div>,
    document.body,
  )
}

/** Muda o número de colunas: as que saem juntam seus blocos na última que fica. */
function setColumnCount(b: NoteBlock, n: number): Partial<NoteBlock> {
  const kids = b.kids ?? []
  if (n === kids.length) return {}
  if (n > kids.length) return { kids: [...kids, ...Array.from({ length: n - kids.length }, () => [{ id: newBlockId(), type: 'p' as const, text: '' }])], ratios: undefined }
  const kept = kids.slice(0, n)
  kept[n - 1] = [...kept[n - 1]!, ...kids.slice(n).flat()]
  return { kids: kept, ratios: undefined }
}

/** Bloco de colunas (2 a 5) com o meio arrastável para mudar a largura (pedido de 21/12). */
function ColumnsBlock({ block, onPatch, editor }: { block: NoteBlock; onPatch: (p: Partial<NoteBlock>) => void; editor: EditorProps }) {
  const kids = block.kids?.length ? block.kids : [[], []]
  const saved = block.ratios?.length === kids.length ? block.ratios : kids.map(() => 1 / kids.length)
  const [live, setLive] = useState<number[] | null>(null)
  const ratios = live ?? saved
  const box = useRef<HTMLDivElement>(null)
  const resize = (i: number, delta: number, base = ratios) => {
    const next = [...base]
    const min = Math.min(0.15, 0.6 / kids.length)
    const d = Math.max(min - next[i]!, Math.min(next[i + 1]! - min, delta))
    next[i] = next[i]! + d
    next[i + 1] = next[i + 1]! - d
    return next.map((r) => Math.round(r * 1000) / 1000)
  }
  const start = (i: number, e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    const w = box.current?.clientWidth ?? 1
    const x0 = e.clientX
    const base = ratios
    let last = base
    const move = (ev: PointerEvent) => {
      last = resize(i, (ev.clientX - x0) / w, base)
      setLive(last)
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      setLive(null)
      onPatch({ ratios: last })
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const template = ratios.flatMap((r, i) => (i ? ['1.4rem', `minmax(0, ${r}fr)`] : [`minmax(0, ${r}fr)`])).join(' ')
  return (
    <div ref={box} className={cn('note-cols', block.rule && 'has-rule')} style={{ gridTemplateColumns: template }}>
      {kids.map((k, i) => [
        i > 0 && (
          <div
            key={`d${i}`}
            className="note-col-div"
            role="separator"
            aria-orientation="vertical"
            aria-label={`Largura das colunas ${i} e ${i + 1} (arraste ou use as setas)`}
            aria-valuenow={Math.round(ratios[i - 1]! * 100)}
            tabIndex={0}
            onPointerDown={(e) => start(i - 1, e)}
            onDoubleClick={() => onPatch({ ratios: undefined })}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
              e.preventDefault()
              onPatch({ ratios: resize(i - 1, e.key === 'ArrowLeft' ? -0.05 : 0.05) })
            }}
          />
        ),
        <div key={`c${i}`} className="note-col">
          <NoteEditor
            {...editor}
            nested
            blocks={k}
            label={`Coluna ${i + 1}`}
            placeholder="Escreva aqui"
            onChange={(nb) => onPatch({ kids: kids.map((x, j) => (j === i ? nb : x)) })}
          />
        </div>,
      ])}
    </div>
  )
}

const EMPTY_DOC: NoteBlock[] = [{ id: 'first', type: 'p', text: '' }]

function SlashMenu({ options, index, onPick }: { options: Opt[]; index: number; onPick: (o: Opt) => void }) {
  return (
    <div className="note-menu" role="listbox" aria-label="Escolher o bloco">
      {options.length ? (
        options.map((o, i) => (
          <button
            key={o.label}
            type="button"
            role="option"
            aria-selected={i === index}
            className="note-menu-opt"
            onMouseDown={(e) => {
              e.preventDefault()
              onPick(o)
            }}
          >
            <b>{o.label}</b>
            <small>{o.hint}</small>
          </button>
        ))
      ) : (
        <p className="m-0 p-2 text-xs text-muted">Nenhum bloco com esse nome.</p>
      )}
    </div>
  )
}

function BlockMenu({ block, first, last, canPage, onClose, onTurn, onUp, onDown, onDuplicate, onDelete, onCols, onUnwrap, onRule, moveTo }: { block: NoteBlock; first: boolean; last: boolean; canPage: boolean; onClose: () => void; onRule: () => void; moveTo?: { title: string; go: () => void }[]; onTurn: (t: NoteBlockType, n?: number) => void; onUp: () => void; onDown: () => void; onDuplicate: () => void; onDelete: () => void; onCols: (n: number) => void; onUnwrap: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const off = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as HTMLElement).closest?.('.note-g-btn')) onClose()
    }
    const esc = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('mousedown', off)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', off)
      document.removeEventListener('keydown', esc)
    }
  }, [onClose])
  const act = (f: () => void) => () => {
    f()
    onClose()
  }
  return (
    <div ref={ref} className="note-menu is-block" role="menu" aria-label="Opções do bloco">
      <div className="note-menu-row">
        <MenuBtn label="Subir" disabled={first} onClick={act(onUp)}>
          <ArrowUp />
        </MenuBtn>
        <MenuBtn label="Descer" disabled={last} onClick={act(onDown)}>
          <ArrowDown />
        </MenuBtn>
        <MenuBtn label="Duplicar" onClick={act(onDuplicate)}>
          <CopyPlus />
        </MenuBtn>
        <MenuBtn label="Apagar o bloco" onClick={act(onDelete)}>
          <Trash2 />
        </MenuBtn>
      </div>
      {block.type === 'columns' && (
        <>
          <p className="note-menu-k">Colunas</p>
          <div className="note-menu-row" role="group" aria-label="Quantas colunas">
            {[2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="menuitem" className={cn('note-menu-n', block.kids?.length === n && 'is-on')} aria-label={`${n} colunas`} onClick={act(() => onCols(n))}>
                {n}
              </button>
            ))}
          </div>
          <button type="button" role="menuitemcheckbox" aria-checked={!!block.rule} className={cn('note-menu-opt is-icon', block.rule && 'is-on')} onClick={act(onRule)}>
            <b><SeparatorVertical aria-hidden /> Linha vertical no meio</b>
          </button>
          <button type="button" role="menuitem" className="note-menu-opt is-icon" onClick={act(onUnwrap)}>
            <b><Rows3 aria-hidden /> Desfazer as colunas</b>
          </button>
        </>
      )}
      {TEXT_TYPES.includes(block.type) && (
        <>
          <p className="note-menu-k">Transformar em</p>
          {BLOCK_OPTIONS.filter((o) => TEXT_TYPES.includes(o.type) || (o.type === 'page' && canPage && !block.text) || (o.type === 'table' && !block.text)).map((o) => (
            <button key={o.label} type="button" role="menuitem" className={cn('note-menu-opt', o.type === block.type && (o.n ?? 0) === (block.lvl ?? 0) && 'is-on')} onClick={() => onTurn(o.type, o.n)}>
              <b>{o.label}</b>
            </button>
          ))}
        </>
      )}
      {!!moveTo?.length && (
        <>
          <p className="note-menu-k">Mover para</p>
          {moveTo.slice(0, 12).map((m, k) => (
            <button key={k} type="button" role="menuitem" className="note-menu-opt" onClick={act(m.go)}>
              <b>{m.title}</b>
            </button>
          ))}
        </>
      )}
    </div>
  )
}

function MenuBtn({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="menuitem" className="note-menu-icon" aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  )
}

/** Campo de texto que cresce com o conteúdo (sem barra de rolagem). */
function AutoText({ value, onChange, className, ref, ...rest }: { value: string; onChange: (v: string) => void; className?: string; ref?: (el: HTMLTextAreaElement | null) => void } & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'>) {
  const own = useRef<HTMLTextAreaElement | null>(null)
  useLayoutEffect(() => {
    const el = own.current
    if (!el) return
    el.style.height = 'auto'
    // escondido (ficha fechada no celular): mede de novo quando aparecer
    if (el.scrollHeight) el.style.height = `${el.scrollHeight}px`
  }, [value])
  useEffect(() => {
    const el = own.current
    if (!el || typeof ResizeObserver === 'undefined') return
    let w = el.clientWidth
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === w) return
      w = el.clientWidth
      el.style.height = 'auto'
      if (el.scrollHeight) el.style.height = `${el.scrollHeight}px`
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <textarea
      {...rest}
      ref={(el) => {
        own.current = el
        ref?.(el)
      }}
      rows={1}
      className={className}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

function ImageBlock({ block, onPatch }: { block: NoteBlock; onPatch: (p: Partial<NoteBlock>) => void }) {
  const url = usePhotoUrl(block.ref ?? null)
  const src = url ?? (block.url || null)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const [addr, setAddr] = useState('')
  const pick = async (f: File | undefined) => {
    if (!f) return
    setBusy(true)
    try {
      onPatch({ ref: await uploadPhoto(f, 'estudos'), url: '' })
    } catch (e) {
      toast({ message: e instanceof MediaError ? e.message : 'Não deu para enviar a imagem.', tone: 'error' })
    } finally {
      setBusy(false)
    }
  }
  if (!src)
    return (
      <div className="note-image-empty">
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => void pick(e.target.files?.[0])} />
        <button type="button" className="note-image-btn" disabled={busy} onClick={() => input.current?.click()}>
          <ImagePlus aria-hidden /> {busy ? 'Enviando…' : 'Enviar imagem'}
        </button>
        <span className="text-xs text-muted">ou</span>
        <input
          className="note-inline-input"
          placeholder="cole o endereço da imagem e Enter"
          aria-label="Endereço da imagem"
          value={addr}
          onChange={(e) => setAddr(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && /^https?:\/\//.test(addr.trim())) onPatch({ url: addr.trim() })
          }}
        />
      </div>
    )
  return (
    <figure className="note-figure">
      <span className="note-figure-pic">
        <img src={src} alt={block.text || 'Imagem do caderno'} loading="lazy" />
        <CropButton icon src={block.ref} folder="estudos" label="Enquadrar a imagem" className="note-crop" onDone={(ref) => onPatch({ ref })} />
      </span>
      <AutoText className="note-text note-caption" value={block.text} placeholder="Legenda (opcional)" aria-label="Legenda da imagem" onChange={(v) => onPatch({ text: v })} />
    </figure>
  )
}

/** Uma foto da galeria (as guardadas na pasta privada abrem com link temporário). */
function GalleryItem({ src, onRemove, onCrop, alt }: { src: string; onRemove: () => void; onCrop: (ref: string) => void; alt: string }) {
  const url = useFileUrl(src)
  return (
    <span className="note-gallery-item">
      {url ? <img src={url} alt={alt} loading="lazy" /> : <span className="note-gallery-wait" aria-hidden />}
      <CropButton icon src={src} folder="diario" label={`Enquadrar ${alt}`} className="note-gallery-x is-crop" onDone={onCrop} />
      <button type="button" className="note-gallery-x" aria-label={`Tirar ${alt}`} onClick={onRemove}>
        <Trash2 aria-hidden />
      </button>
    </span>
  )
}

/** Galeria: várias fotos e GIFs (os GIFs continuam animados). */
function GalleryBlock({ block, onPatch }: { block: NoteBlock; onPatch: (p: Partial<NoteBlock>) => void }) {
  const refs = block.refs ?? []
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    const out = [...refs]
    try {
      for (const f of [...files].slice(0, 24 - refs.length)) {
        if (f.type === 'image/gif') out.push((await uploadFile(f, 'diario')).ref)
        else out.push(await uploadPhoto(f, 'diario'))
      }
    } catch (e) {
      toast({ message: e instanceof MediaError ? e.message : 'Não deu para enviar a imagem.', tone: 'error' })
    } finally {
      onPatch({ refs: out })
      setBusy(false)
    }
  }
  return (
    <figure className="note-gallery-wrap">
      <div className={cn('note-gallery', refs.length === 1 && 'is-one', refs.length === 2 && 'is-two')}>
        {refs.map((r, i) => (
          <GalleryItem key={`${i}-${r.slice(-16)}`} src={r} alt={`imagem ${i + 1} da galeria`} onRemove={() => onPatch({ refs: refs.filter((_, j) => j !== i) })} onCrop={(ref) => onPatch({ refs: refs.map((x, j) => (j === i ? ref : x)) })} />
        ))}
        {refs.length < 24 && (
          <button type="button" className="note-gallery-add" disabled={busy} onClick={() => input.current?.click()}>
            <ImagePlus aria-hidden /> {busy ? 'Enviando…' : refs.length ? 'Mais fotos' : 'Escolher fotos ou GIFs'}
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => void pick(e.target.files)} />
      <AutoText className="note-text note-caption" value={block.text} placeholder="Legenda (opcional)" aria-label="Legenda da galeria" onChange={(v) => onPatch({ text: v })} />
    </figure>
  )
}

/** Vídeo curto ou GIF enviado (até 20 MB), ou um link do YouTube (toca aqui dentro). */
function VideoBlock({ block, onPatch }: { block: NoteBlock; onPatch: (p: Partial<NoteBlock>) => void }) {
  const url = useFileUrl(block.ref ?? null)
  const [busy, setBusy] = useState(false)
  const [addr, setAddr] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const yt = block.url ? embedUrl(block.url) : null
  const pick = async (f: File | undefined) => {
    if (!f) return
    setBusy(true)
    try {
      const up = await uploadFile(f, 'diario')
      if (up.kind !== 'video' && up.kind !== 'gif') throw new MediaError('Use um vídeo curto (MP4, WebM ou MOV) ou um GIF.')
      onPatch({ ref: up.ref, url: '', color: up.kind })
    } catch (e) {
      toast({ message: e instanceof MediaError ? e.message : 'Não deu para enviar o vídeo.', tone: 'error' })
    } finally {
      setBusy(false)
    }
  }
  if (!block.ref && !yt)
    return (
      <div className="note-image-empty">
        <input ref={input} type="file" accept="video/mp4,video/webm,video/quicktime,image/gif" hidden onChange={(e) => void pick(e.target.files?.[0])} />
        <button type="button" className="note-image-btn" disabled={busy} onClick={() => input.current?.click()}>
          <ImagePlus aria-hidden /> {busy ? 'Enviando…' : 'Enviar vídeo ou GIF'}
        </button>
        <span className="text-xs text-muted">ou</span>
        <input className="note-inline-input" placeholder="cole o link do YouTube e Enter" aria-label="Link do vídeo" value={addr} onChange={(e) => setAddr(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            if (embedUrl(addr.trim())) onPatch({ url: addr.trim() })
            else toast({ message: 'Use um link do YouTube (ou envie o vídeo do aparelho).', tone: 'error' })
          }}
        />
      </div>
    )
  return (
    <figure className="note-figure note-video">
      {yt ? (
        <iframe src={yt} title={block.text || 'Vídeo'} loading="lazy" allow="encrypted-media; picture-in-picture" allowFullScreen />
      ) : !url ? (
        <span className="note-gallery-wait" aria-hidden />
      ) : block.color === 'gif' ? (
        <img src={url} alt={block.text || 'GIF'} loading="lazy" />
      ) : (
        <video src={url} controls playsInline preload="metadata" aria-label={block.text || 'Vídeo'} />
      )}
      <AutoText className="note-text note-caption" value={block.text} placeholder="Legenda (opcional)" aria-label="Legenda do vídeo" onChange={(v) => onPatch({ text: v })} />
    </figure>
  )
}

function LinkBlock({ block, onPatch }: { block: NoteBlock; onPatch: (p: Partial<NoteBlock>) => void }) {
  const [edit, setEdit] = useState(!block.url)
  const [url, setUrl] = useState(block.url ?? '')
  const [text, setText] = useState(block.text)
  if (edit)
    return (
      <form
        className="note-link-edit"
        onSubmit={(e) => {
          e.preventDefault()
          const u = url.trim()
          if (!u) return
          onPatch({ url: /^[a-z]+:\/\//i.test(u) ? u : `https://${u}`, text: text.trim() })
          setEdit(false)
        }}
      >
        <Link2 aria-hidden className="h-4 w-4 flex-none text-muted" />
        <input className="note-inline-input" placeholder="Endereço (https://…)" aria-label="Endereço do link" value={url} onChange={(e) => setUrl(e.target.value)} autoFocus />
        <input className="note-inline-input" placeholder="Nome (opcional)" aria-label="Nome do link" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="note-image-btn">
          Salvar
        </button>
      </form>
    )
  let host = ''
  try {
    host = new URL(block.url!).hostname.replace(/^www\./, '')
  } catch {
    host = block.url ?? ''
  }
  return (
    <div className="note-link">
      <a href={block.url} target="_blank" rel="noreferrer noopener">
        <Link2 aria-hidden />
        <span className="min-w-0">
          <b>{block.text || host}</b>
          <small>{host}</small>
        </span>
      </a>
      <button type="button" className="note-g-btn" aria-label="Editar o link" onClick={() => setEdit(true)}>
        ✎
      </button>
    </div>
  )
}
