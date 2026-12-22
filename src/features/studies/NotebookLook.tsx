import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, MoveHorizontal, X } from 'lucide-react'
import { ensureFontLoaded } from '@/design-system/tokens/fonts'
import { blocksToPlain, type NotePage } from '@/domain/studies'
import { cn } from '@/lib/cn'
import { usePreference } from '../prefs/usePreference'
import { ColorDots } from '../common/Capsule'

/**
 * Aparência do caderno (pedido de 21/12, inspirado no GoodNotes): letra, tamanho, papel, cor do papel e cor de destaque,
 * e a largura da página. Vale para cada caderno; “Usar em todos os cadernos” vira o padrão.
 * As letras são as que não têm itálico próprio carregado, para as cores do texto ficarem certinhas no lugar.
 */
export const LOOK_FONTS = [
  { id: 'manrope', label: 'Manrope', hint: 'reta e leve', stack: '"Manrope Variable", system-ui, sans-serif' },
  { id: 'spectral', label: 'Spectral', hint: 'de livro', stack: 'Spectral, Georgia, serif' },
  { id: 'cormorant', label: 'Cormorant', hint: 'clássica e fina', stack: '"Cormorant Garamond", Georgia, serif' },
] as const
export const LOOK_SIZES = [
  { id: 'p', label: 'P', name: 'Pequena', rem: 0.94 },
  { id: 'm', label: 'M', name: 'Média', rem: 1.02 },
  { id: 'g', label: 'G', name: 'Grande', rem: 1.14 },
] as const
export const LOOK_PAPERS = [
  { id: 'liso', label: 'Liso' },
  { id: 'pautado', label: 'Pautado' },
  { id: 'quadriculado', label: 'Quadriculado' },
  { id: 'pontilhado', label: 'Pontilhado' },
  { id: 'cornell', label: 'Cornell' },
  { id: 'nenhum', label: 'Sem papel' },
] as const
export const LOOK_WIDTHS = [
  { id: 'estreita', label: 'Estreita', px: 720 },
  { id: 'larga', label: 'Larga', px: 1040 },
  { id: 'inteira', label: 'Inteira', px: 0 },
] as const
const PAPER_COLORS = [['#ffffff', 'Branco'], ['#fbf7ee', 'Creme'], ['#f6f1e4', 'Pergaminho'], ['#eef3f8', 'Azul-claro'], ['#f1f6ef', 'Verde-claro'], ['#f8eef2', 'Rosa-claro'], ['#2b2733', 'Noite']] as const
const ACCENTS = [['#4778d0', 'Azul'], ['#3f8f5a', 'Verde'], ['#c0642c', 'Laranja'], ['#b8901a', 'Mostarda'], ['#c2577f', 'Rosa'], ['#7a4fa0', 'Roxo'], ['#8a6248', 'Marrom'], ['#5f6f86', 'Ardósia']] as const

export type NotebookLook = {
  font?: (typeof LOOK_FONTS)[number]['id']
  size?: (typeof LOOK_SIZES)[number]['id']
  paper?: (typeof LOOK_PAPERS)[number]['id']
  paperColor?: string
  accent?: string
  width?: (typeof LOOK_WIDTHS)[number]['id'] | 'livre'
  /** largura arrastada (px), com width = 'livre' */
  px?: number
}
type Stored = { def: NotebookLook; by: Record<string, NotebookLook> }

/** A aparência de um caderno (a dele, por cima do padrão) e como mudar. */
export function useNotebookLook(key: string | undefined) {
  const pref = usePreference<Stored>('caderno-aparencia', { def: {}, by: {} })
  const def = pref.value.def ?? {}
  const own = key ? pref.value.by?.[key] : undefined
  const look: NotebookLook = { ...def, ...(own ?? {}) }
  const font = look.font
  useEffect(() => {
    if (font && font !== 'manrope') void ensureFontLoaded(font)
  }, [font])
  const set = (patch: Partial<NotebookLook>) => {
    if (!key) return pref.save({ def: { ...def, ...patch } })
    pref.save({ by: { ...(pref.value.by ?? {}), [key]: { ...(own ?? {}), ...patch } } })
  }
  const makeDefault = () => {
    const by = { ...(pref.value.by ?? {}) }
    if (key) delete by[key]
    pref.save({ def: look, by })
  }
  const reset = () => {
    if (!key) return pref.save({ def: {} })
    const by = { ...(pref.value.by ?? {}) }
    delete by[key]
    pref.save({ by })
  }
  return { look, set, makeDefault, reset, own: !!own && Object.keys(own).length > 0 }
}

const isDark = (hex: string | undefined) => {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return false
  const n = parseInt(hex.slice(1), 16)
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 110
}

/** A classe e as variáveis que vestem a folha do caderno. */
export function lookProps(look: NotebookLook, withWidth = false): { className: string; style: React.CSSProperties } {
  const font = LOOK_FONTS.find((f) => f.id === look.font)
  const size = LOOK_SIZES.find((s) => s.id === look.size)
  const w = look.width === 'livre' ? look.px : LOOK_WIDTHS.find((x) => x.id === look.width)?.px
  const style: Record<string, string> = {}
  if (font) style['--nb-font'] = font.stack
  if (size) style['--nb-size'] = `${size.rem}rem`
  if (look.paperColor) style['--nb-paper'] = look.paperColor
  if (look.accent) style['--c'] = look.accent
  if (withWidth && w !== undefined) style['--nb-w'] = w ? `${w}px` : 'none'
  return {
    className: cn('nb-look', font && 'has-font', size && 'has-size', look.paper && `paper-${look.paper}`, look.paperColor && 'has-paper', isDark(look.paperColor) && 'is-dark'),
    style: style as React.CSSProperties,
  }
}

/** Botão discreto da largura (só um ícone): Estreita, Larga, Inteira; e arrastar a beirada da folha. */
export function WidthButton({ look, onChange }: { look: NotebookLook; onChange: (p: Partial<NotebookLook>) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  useOutside(ref, open, () => setOpen(false))
  const cur = look.width ?? 'estreita'
  return (
    <span ref={ref} className="nb-anchor">
      <button type="button" className="nb-tool is-icon" aria-label="Largura da página" title="Largura da página" aria-expanded={open} onClick={() => setOpen(!open)}>
        <MoveHorizontal aria-hidden />
      </button>
      {open && (
        <div className="note-menu nb-pop nb-width-pop" role="menu" aria-label="Largura da página">
          <p className="note-menu-k">Largura da página</p>
          {LOOK_WIDTHS.map((w) => (
            <button key={w.id} type="button" role="menuitemradio" aria-checked={cur === w.id} className={cn('note-menu-opt nb-width-opt', cur === w.id && 'is-on')} onClick={() => (onChange({ width: w.id, px: undefined }), setOpen(false))}>
              <span className={cn('nb-width-ico', `is-${w.id}`)} aria-hidden>
                <i />
              </span>
              <b>{w.label}</b>
            </button>
          ))}
          <p className="nb-width-hint">Ou arraste a beirada da folha.</p>
        </div>
      )}
    </span>
  )
}

/** A largura das páginas de tópico, subtópico e categoria dos Estudos (22/12): uma escolha só, para todas. */
export function useStudyWidth() {
  const pref = usePreference<{ w: 'estreita' | 'larga' | 'inteira' }>('estudos-largura', { w: 'larga' })
  const w = pref.value.w
  return {
    button: <WidthButton look={{ width: w } as NotebookLook} onChange={(p) => p.width && p.width !== 'livre' && pref.save({ w: p.width })} />,
    style: { maxWidth: w === 'estreita' ? '760px' : w === 'larga' ? '1240px' : 'none' } as React.CSSProperties,
  }
}

/** A beirada da folha: arrastar muda a largura (livre); dois toques voltam para Estreita. */
export function PaperEdge({ paper, onWidth }: { paper: React.RefObject<HTMLElement | null>; onWidth: (px: number | null) => void }) {
  const start = (e: React.PointerEvent) => {
    if (e.button !== 0 || !paper.current) return
    e.preventDefault()
    const x0 = e.clientX
    const w0 = paper.current.getBoundingClientRect().width
    const el = paper.current
    let last = w0
    const move = (ev: PointerEvent) => {
      // a folha fica no meio: a beirada anda metade do que a folha cresce
      last = Math.round(Math.max(480, Math.min(2400, w0 + (ev.clientX - x0) * 2)))
      el.style.setProperty('--nb-w', `${last}px`)
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      onWidth(last)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  return (
    <div
      className="nb-edge"
      role="separator"
      aria-orientation="vertical"
      aria-label="Arraste para mudar a largura da página"
      tabIndex={0}
      onPointerDown={start}
      onDoubleClick={() => onWidth(null)}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        const w = paper.current?.getBoundingClientRect().width ?? 800
        onWidth(Math.round(Math.max(480, w + (e.key === 'ArrowRight' ? 60 : -60))))
      }}
    />
  )
}

/** A gaveta “Aparência” do caderno. */
export function LookDrawer({ look, own, hasKey, onChange, onDefault, onReset, onClose, jeito }: { look: NotebookLook; own: boolean; hasKey: boolean; onChange: (p: Partial<NotebookLook>) => void; onDefault: () => void; onReset: () => void; onClose: () => void; jeito?: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [onClose])
  const font = look.font ?? 'manrope'
  const size = look.size ?? 'm'
  const paper = look.paper ?? 'liso'
  return createPortal(
    <>
      <div className="nb-drawer-veil" onClick={onClose} aria-hidden />
      <aside className="nb-drawer" role="dialog" aria-label="Aparência do caderno">
        <header className="nb-drawer-head">
          <h3>Aparência</h3>
          <button type="button" className="nb-tool is-icon" aria-label="Fechar a aparência" onClick={onClose}>
            <X aria-hidden />
          </button>
        </header>
        {jeito}
        <p className="nb-drawer-k">Letra</p>
        <div className="nb-fonts" role="radiogroup" aria-label="Letra">
          {LOOK_FONTS.map((f) => (
            <button key={f.id} type="button" role="radio" aria-checked={font === f.id} className={cn('nb-font', font === f.id && 'is-on')} onClick={() => onChange({ font: f.id })}>
              <b style={{ fontFamily: f.stack }}>Aa</b>
              <span>{f.label}</span>
              <small>{f.hint}</small>
            </button>
          ))}
        </div>
        <p className="nb-drawer-k">Tamanho</p>
        <div className="segmented nb-seg" role="radiogroup" aria-label="Tamanho da letra">
          {LOOK_SIZES.map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={size === s.id} aria-label={s.name} className={cn(size === s.id && 'is-active')} onClick={() => onChange({ size: s.id })}>
              {s.label}
            </button>
          ))}
        </div>
        <p className="nb-drawer-k">Papel</p>
        <div className="nb-papers" role="radiogroup" aria-label="Papel">
          {LOOK_PAPERS.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={paper === p.id} className={cn('nb-paper-opt', paper === p.id && 'is-on')} onClick={() => onChange({ paper: p.id })}>
              <span className={cn('nb-paper-sw', `paper-${p.id}`)} style={look.paperColor ? ({ '--nb-paper': look.paperColor } as React.CSSProperties) : undefined} aria-hidden />
              <span>{p.label}</span>
            </button>
          ))}
        </div>
        <p className="nb-drawer-k">Cor do papel</p>
        <ColorDots label="Cor do papel" value={look.paperColor ?? null} colors={PAPER_COLORS} auto autoLabel="A do site" onPick={(hex) => onChange({ paperColor: hex ?? undefined })} />
        <p className="nb-drawer-k">Cor de destaque</p>
        <ColorDots label="Cor de destaque" value={look.accent ?? null} colors={ACCENTS} auto autoLabel="A do tópico" onPick={(hex) => onChange({ accent: hex ?? undefined })} />
        <div className="nb-drawer-foot">
          {hasKey && (
            <button type="button" className="btn btn-secondary" onClick={onDefault}>
              Usar em todos os cadernos
            </button>
          )}
          {own && (
            <button type="button" className="es-link" onClick={onReset}>
              Voltar ao padrão
            </button>
          )}
          <p className="nb-drawer-note">{hasKey ? 'Vale só para este caderno, até você escolher “Usar em todos os cadernos”.' : 'Vale para todos os cadernos.'}</p>
        </div>
      </aside>
    </>,
    document.body,
  )
}

/**
 * Folhear (pedido de 21/12): o caderno como folhas de verdade, uma por vez, ainda dá para escrever.
 * Setas, teclas ← → (fora do texto), arrastar para o lado no celular e as miniaturas embaixo.
 */
export function Flipbook({ title, pages, cur, onPage, onClose, look, editor, inline }: { title: string; pages: NotePage[]; cur: number; onPage: (i: number) => void; onClose: () => void; look: NotebookLook; editor: ReactNode; /** no Fichário (22/12): no lugar do caderno, com o menu das páginas do lado e o botão de tela cheia */ inline?: boolean }) {
  const [full, setFull] = useState(false)
  const fixed = !inline || full
  const [dir, setDir] = useState<'next' | 'prev' | null>(null)
  /** O livro aberto (22/12): duas folhas lado a lado (no celular, uma); escreve na folha escolhida, a outra mostra o texto. */
  const narrow = typeof window !== 'undefined' && window.matchMedia('(max-width: 47.99rem)').matches
  const left = narrow ? cur : cur - (cur % 2)
  const step = narrow ? 1 : 2
  const go = (i: number) => {
    if (i < 0 || i >= pages.length || i === cur) return
    setDir(i > cur ? 'next' : 'prev')
    onPage(i)
  }
  const goRef = useRef(go)
  goRef.current = go
  const curRef = useRef(cur)
  curRef.current = cur
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key === 'Escape') return inline && full ? setFull(false) : onClose()
      if (t.closest('textarea, input, select, [contenteditable]')) return
      if (inline && !full && !t.closest('.nb-flip')) return
      if (e.key === 'ArrowRight') goRef.current(curRef.current + 1)
      if (e.key === 'ArrowLeft') goRef.current(curRef.current - 1)
    }
    document.addEventListener('keydown', key)
    const prev = document.body.style.overflow
    if (fixed) document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', key)
      document.body.style.overflow = prev
    }
  }, [onClose, inline, full, fixed])
  const touch = useRef<{ x: number; y: number } | null>(null)
  const lp = lookProps(look)
  const thumbs = useRef<HTMLDivElement>(null)
  useEffect(() => {
    thumbs.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [cur])
  const side = inline && (
    <nav className="nb-flip-side" aria-label="Páginas do caderno">
      {pages.map((p, i) => (
        <button key={p.id} type="button" className={cn('nb-flip-side-i', i === cur && 'is-on', (i === left || i === left + 1) && 'is-open')} aria-current={i === cur ? 'page' : undefined} onClick={() => go(i)}>
          <span className="nb-flip-n">{i + 1}</span> <span className="truncate">{p.title}</span>
        </button>
      ))}
    </nav>
  )
  const body = (
    <div className={cn('nb-flip', inline && 'is-inline', full && 'is-full')} role={fixed ? 'dialog' : 'region'} aria-label={`Folhear: ${title}`}>
      <header className="nb-flip-top">
        <b className="truncate">{title}</b>
        <span className="nb-flip-count">
          Página {cur + 1} de {pages.length}
        </span>
        {inline && (
          <button type="button" className="nb-tool" onClick={() => setFull(!full)} aria-pressed={full} aria-label={full ? 'Sair da tela cheia' : 'Tela cheia'}>
            {full ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />} <span className="nb-tool-t">{full ? 'Sair da tela cheia' : 'Tela cheia'}</span>
          </button>
        )}
        <button type="button" className="nb-tool" onClick={onClose} aria-label={inline ? 'Voltar ao caderno' : 'Parar de folhear'}>
          <X aria-hidden /> <span className="nb-tool-t">{inline ? 'Voltar ao caderno' : 'Fechar'}</span>
        </button>
      </header>
      <div className="nb-flip-mid">
      {side}
      <div
        className="nb-flip-stage"
        onTouchStart={(e) => (touch.current = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY })}
        onTouchEnd={(e) => {
          const s = touch.current
          touch.current = null
          if (!s) return
          const dx = e.changedTouches[0]!.clientX - s.x
          const dy = e.changedTouches[0]!.clientY - s.y
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(cur + (dx < 0 ? 1 : -1))
        }}
      >
        <button type="button" className="nb-flip-arrow is-prev" aria-label="Folhas anteriores" disabled={left === 0} onClick={() => go(Math.max(0, left - step))}>
          <ChevronLeft aria-hidden />
        </button>
        <div key={left} className={cn('nb-book', dir && `is-${dir}`)}>
          {[left, left + 1].map((i) => {
            const pg = pages[i]
            if (!pg) return <div key={i} className={cn('nb-book-leaf is-blank', lp.className)} style={{ ...lp.style, '--c': look.accent ?? undefined } as React.CSSProperties} aria-hidden />
            return i === cur ? (
              <article key={i} className={cn('nb-book-leaf nb-flip-sheet', lp.className)} style={{ ...lp.style, '--c': look.accent ?? undefined } as React.CSSProperties} aria-label={pg.title}>
                <h2 className="nb-flip-title">{pg.title}</h2>
                {editor}
                <span className="nb-book-n">{i + 1}</span>
              </article>
            ) : (
              <button key={i} type="button" className={cn('nb-book-leaf is-read', lp.className)} style={{ ...lp.style, '--c': look.accent ?? undefined } as React.CSSProperties} onClick={() => onPage(i)} aria-label={`Escrever em ${pg.title}`}>
                <h2 className="nb-flip-title">{pg.title}</h2>
                <p className="nb-book-text">{blocksToPlain(pg.blocks) || 'Página em branco. Toque para escrever.'}</p>
                <span className="nb-book-n">{i + 1}</span>
              </button>
            )
          })}
        </div>
        <button type="button" className="nb-flip-arrow is-next" aria-label="Próximas folhas" disabled={left + step >= pages.length} onClick={() => go(left + step)}>
          <ChevronRight aria-hidden />
        </button>
      </div>
      </div>
      {!inline && <div ref={thumbs} className="nb-flip-thumbs" role="group" aria-label="Páginas">
        {pages.map((p, i) => (
          <button key={p.id} type="button" className={cn('nb-flip-thumb', i === cur && 'is-on')} aria-current={i === cur ? 'page' : undefined} aria-label={`Ir para ${p.title}`} onClick={() => go(i)}>
            <span className={cn('nb-flip-mini', lp.className)} style={lp.style}>
              <b>{p.title}</b>
              <small>{blocksToPlain(p.blocks).slice(0, 140)}</small>
            </span>
            <span className="nb-flip-n">{i + 1}</span>
          </button>
        ))}
      </div>}
    </div>
  )
  return fixed && !inline ? createPortal(body, document.body) : full ? createPortal(body, document.body) : body
}

function useOutside(ref: React.RefObject<HTMLElement | null>, on: boolean, close: () => void) {
  useEffect(() => {
    if (!on) return
    const off = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && close()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('mousedown', off)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', off)
      document.removeEventListener('keydown', esc)
    }
  }, [ref, on, close])
}
