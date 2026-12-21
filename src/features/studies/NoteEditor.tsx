import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ChevronRight, CopyPlus, FileText, GripVertical, ImagePlus, Link2, Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react'
import type { NoteBlock, NoteBlockType } from '@/domain/entities'
import { newBlockId, newTable } from '@/domain/studies'
import { TableBlock } from './TableBlock'
import { MediaError, uploadPhoto, usePhotoUrl } from '@/data/media'
import { toast } from '@/design-system/components/Toaster'
import { cn } from '@/lib/cn'

/**
 * O caderno de um tópico: blocos como no Notion.
 * Digite “/” para escolher o bloco; atalhos: “# ”, “## ”, “### ”, “- ”, “1. ”, “[] ”, “> ”.
 * Enter cria o próximo bloco; Backspace no começo volta para texto ou junta com o de cima; Tab recua a lista.
 */

type Opt = { type: NoteBlockType; label: string; hint: string; keys: string }
export const BLOCK_OPTIONS: Opt[] = [
  { type: 'p', label: 'Texto', hint: 'Um parágrafo', keys: 'texto paragrafo p' },
  { type: 'h1', label: 'Título', hint: 'Título grande', keys: 'titulo h1 #' },
  { type: 'h2', label: 'Subtítulo', hint: 'Título médio', keys: 'subtitulo h2 ##' },
  { type: 'h3', label: 'Título pequeno', hint: 'Título menor', keys: 'titulo pequeno h3 ###' },
  { type: 'ul', label: 'Lista', hint: 'Lista com marcadores', keys: 'lista marcadores -' },
  { type: 'ol', label: 'Lista numerada', hint: '1, 2, 3…', keys: 'lista numerada numeros 1.' },
  { type: 'todo', label: 'Checklist', hint: 'Caixinhas para marcar', keys: 'checklist tarefa caixa todo []' },
  { type: 'callout', label: 'Destaque', hint: 'Caixa colorida com ícone', keys: 'destaque callout aviso dica' },
  { type: 'quote', label: 'Citação', hint: 'Trecho com barra ao lado', keys: 'citacao quote >' },
  { type: 'toggle', label: 'Alternador', hint: 'Abre e fecha o texto de dentro', keys: 'alternador toggle esconder' },
  { type: 'image', label: 'Imagem', hint: 'Foto do aparelho ou endereço', keys: 'imagem foto figura' },
  { type: 'link', label: 'Link', hint: 'Endereço com nome', keys: 'link endereco site url' },
  { type: 'divider', label: 'Separador', hint: 'Uma linha', keys: 'separador linha divisor ---' },
  { type: 'table', label: 'Tabela', hint: 'Linhas e colunas, como no Notion', keys: 'tabela planilha colunas linhas grade table' },
  { type: 'page', label: 'Página', hint: 'Uma página nova do caderno, com aba em cima', keys: 'pagina interna subtopico subpagina nova aba' },
]
const TEXT_TYPES: NoteBlockType[] = ['p', 'h1', 'h2', 'h3', 'ul', 'ol', 'todo', 'callout', 'quote', 'toggle']
const LISTS: NoteBlockType[] = ['ul', 'ol', 'todo']
const CALLOUT_COLORS = ['#4778d0', '#3f8f5a', '#d9a21b', '#c0642c', '#c2577f', '#7a4fa0', '#8a8698']
const PLACEHOLDER: Partial<Record<NoteBlockType, string>> = { h1: 'Título', h2: 'Subtítulo', h3: 'Título pequeno', ul: 'Item da lista', ol: 'Item', todo: 'Coisa para fazer', callout: 'Escreva o destaque', quote: 'Citação', toggle: 'Título do alternador' }
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const SHORTCUTS: [RegExp, NoteBlockType, Partial<NoteBlock>?][] = [
  [/^#\s$/, 'h1'],
  [/^##\s$/, 'h2'],
  [/^###\s$/, 'h3'],
  [/^[-*]\s$/, 'ul'],
  [/^1[.)]\s$/, 'ol'],
  [/^\[\s?\]\s$/, 'todo', { checked: false }],
  [/^>\s$/, 'quote'],
  [/^---$/, 'divider'],
]

export function NoteEditor({ blocks, onChange, onCreatePage, pageTitle, onOpenPage, onPageToTopic, label = 'Caderno', placeholder = 'Escreva aqui. Digite “/” para títulos, listas, checklist, imagem, link e mais.' }: { blocks: NoteBlock[]; onChange: (b: NoteBlock[]) => void; /** cria o subtópico e devolve o id */ onCreatePage?: () => Promise<{ id: string; title: string } | null>; pageTitle?: (id: string) => string | null; onOpenPage?: (id: string) => void; /** a página citada vira subtópico */ onPageToTopic?: (ref: string) => void; label?: string; placeholder?: string }) {
  const list = blocks.length ? blocks : EMPTY_DOC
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

  const turnInto = async (id: string, type: NoteBlockType) => {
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
      commit([...list.slice(0, i), { id, type: 'table', text: '', ...newTable() }, nb, ...list.slice(i + 1)])
      return
    }
    if (type === 'divider') {
      const nb: NoteBlock = { id: newBlockId(), type: 'p', text: '' }
      const i = list.findIndex((x) => x.id === id)
      commit([...list.slice(0, i), { id, type: 'divider', text: '' }, nb, ...list.slice(i + 1)])
      setFocus({ id: nb.id, pos: 0 })
      return
    }
    const extra: Partial<NoteBlock> = type === 'todo' ? { checked: false } : type === 'callout' ? { color: b.color ?? CALLOUT_COLORS[0] } : {}
    commit(list.map((x) => (x.id === id ? { id, type, text: TEXT_TYPES.includes(type) ? text : '', ...extra, ...(type === 'image' || type === 'link' ? { url: '' } : {}) } : x)))
    if (TEXT_TYPES.includes(type)) setFocus({ id, pos: 'end' })
  }

  const slashOptions = (b: NoteBlock) => {
    const q = fold(b.text.slice(1))
    return BLOCK_OPTIONS.filter((o) => (o.type !== 'page' || onCreatePage) && (!q || fold(`${o.label} ${o.keys}`).includes(q)))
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
    patch(b.id, { text: value })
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
        void turnInto(b.id, opts[Math.min(slash.index, opts.length - 1)]!.type)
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
      const type: NoteBlockType = LISTS.includes(b.type) ? b.type : 'p'
      const nb: NoteBlock = { id: newBlockId(), type, text: after, ...(type === 'todo' ? { checked: false } : {}), ...(b.indent ? { indent: b.indent } : {}) }
      const i = list.findIndex((x) => x.id === b.id)
      commit([...list.slice(0, i), { ...b, text: before }, nb, ...list.slice(i + 1)])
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
        commit(list.filter((x) => x.id !== b.id).map((x) => (x.id === prev.id ? { ...x, text: x.text + b.text } : x)))
        setFocus({ id: prev.id, pos })
      } else if (!b.text) {
        commit(list.filter((x) => x.id !== prev.id))
        setFocus({ id: b.id, pos: 0 })
      }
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

  const textArea = (b: NoteBlock, cls?: string) => (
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
      onBlur={() => setTimeout(() => setSlash((s) => (s?.id === b.id ? null : s)), 150)}
    />
  )

  return (
    <div className="note-editor" role="group" aria-label={label}>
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
            <button type="button" className="note-g-btn" aria-label="Adicionar bloco abaixo" title="Adicionar bloco abaixo" onClick={() => insertAfter(b.id, { id: newBlockId(), type: 'p', text: '' })}>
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
                {textArea(b, b.type === 'todo' && b.checked ? 'is-checked' : undefined)}
                {b.type === 'toggle' && b.checked && <AutoText className="note-text note-toggle-body" value={b.body ?? ''} placeholder="O que fica dentro (escreva aqui)" aria-label="Texto de dentro do alternador" onChange={(v) => patch(b.id, { body: v })} />}
              </div>
            )}
            {b.type === 'divider' && <hr className="note-hr" />}
            {b.type === 'image' && <ImageBlock block={b} onPatch={(p) => patch(b.id, p)} />}
            {b.type === 'link' && <LinkBlock block={b} onPatch={(p) => patch(b.id, p)} />}
            {b.type === 'table' && <TableBlock block={b} onPatch={(p) => patch(b.id, p)} />}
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
              onPick={(t) => void turnInto(b.id, t)}
            />
          )}
          {menu === b.id && (
            <BlockMenu
              block={b}
              first={i === 0}
              last={i === list.length - 1}
              canPage={!!onCreatePage}
              onClose={() => setMenu(null)}
              onTurn={(t) => void turnInto(b.id, t)}
              onUp={() => move(b.id, i - 1)}
              onDown={() => move(b.id, i + 1)}
              onDuplicate={() => insertAfter(b.id, { ...b, id: newBlockId(), ...(b.type === 'page' ? { type: 'p' as const, ref: undefined } : {}) }, false)}
              onDelete={() => remove(b.id)}
            />
          )}
        </div>
      ))}
      <button type="button" className="note-add-end" onClick={() => insertAfter(null, { id: newBlockId(), type: 'p', text: '' })}>
        <Plus aria-hidden /> Novo bloco
      </button>
    </div>
  )
}

const EMPTY_DOC: NoteBlock[] = [{ id: 'first', type: 'p', text: '' }]

function SlashMenu({ options, index, onPick }: { options: Opt[]; index: number; onPick: (t: NoteBlockType) => void }) {
  return (
    <div className="note-menu" role="listbox" aria-label="Escolher o bloco">
      {options.length ? (
        options.map((o, i) => (
          <button
            key={o.type}
            type="button"
            role="option"
            aria-selected={i === index}
            className="note-menu-opt"
            onMouseDown={(e) => {
              e.preventDefault()
              onPick(o.type)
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

function BlockMenu({ block, first, last, canPage, onClose, onTurn, onUp, onDown, onDuplicate, onDelete }: { block: NoteBlock; first: boolean; last: boolean; canPage: boolean; onClose: () => void; onTurn: (t: NoteBlockType) => void; onUp: () => void; onDown: () => void; onDuplicate: () => void; onDelete: () => void }) {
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
      {TEXT_TYPES.includes(block.type) && (
        <>
          <p className="note-menu-k">Transformar em</p>
          {BLOCK_OPTIONS.filter((o) => TEXT_TYPES.includes(o.type) || (o.type === 'page' && canPage && !block.text) || (o.type === 'table' && !block.text)).map((o) => (
            <button key={o.type} type="button" role="menuitem" className={cn('note-menu-opt', o.type === block.type && 'is-on')} onClick={() => onTurn(o.type)}>
              <b>{o.label}</b>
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
      <img src={src} alt={block.text || 'Imagem do caderno'} loading="lazy" />
      <AutoText className="note-text note-caption" value={block.text} placeholder="Legenda (opcional)" aria-label="Legenda da imagem" onChange={(v) => onPatch({ text: v })} />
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
