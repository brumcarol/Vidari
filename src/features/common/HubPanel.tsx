import { createPortal } from 'react-dom'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, GripVertical, Pencil, Settings } from 'lucide-react'
import { Button, ColorField, Dialog } from '@/design-system/components'
import { cn } from '@/lib/cn'
import { BREAKPOINTS, useMediaQuery } from '@/lib/useMediaQuery'
import { usePreference } from '../prefs/usePreference'
import { blockLook } from './Blocks'
import { heightLabel, widthLabel } from '../dashboard/DashGrid'

/**
 * O painel das páginas que têm subpáginas (item 14, aprovado em 08/12): igual à página principal.
 * Os cartões das subpáginas ficam em cima (fora daqui) e, embaixo, blocos de verdade, todos com a mesma altura
 * e rolagem por dentro. Em “Personalizar” ela escolhe quais blocos aparecem, a ordem, o tamanho e a cor.
 */

export type PanelSize = 'p' | 'm' | 'g'
/** O tamanho inicial de cada bloco (em larguras da página principal: 1 = um terço, 3 = a largura toda). */
const SIZE_W: Record<PanelSize, number> = { p: 1, m: 1.5, g: 3 }
/** Altura inicial: 1,6 “andar” da página principal (≈ 17,5rem). */
const H_DEFAULT = 1.6
const COLS = 12
const ROWS = 11
const span = (w: number) => Math.max(2, Math.min(COLS, Math.round(w * 4)))
const rowsOf = (h: number) => Math.max(4, Math.round(h * ROWS))

export interface PanelBlock {
  id: string
  /** o nome que aparece no topo do bloco */
  title: string
  /** nome para leitores de tela, quando é diferente do título (ex.: “Hoje na casa”) */
  label?: string
  size?: PanelSize
  /** largura inicial fora do p/m/g (1 = um terço, 3 = a largura toda) */
  w?: number
  /** a altura acompanha o conteúdo (23/12), até ela puxar a borda de baixo */
  fit?: boolean
  /** sem a caixa branca: o bloco já tem desenho próprio. `hero`: também sem o título em cima (ele aparece dentro) */
  bare?: boolean | 'hero'
  /** começa escondido (dá para ligar em Personalizar) */
  hidden?: boolean
  /** botãozinho do lado do título (ex.: “ver Gêneros ›”) */
  action?: ReactNode
  /** altura inicial fixa (mesma medida de H_DEFAULT), para blocos do mesmo tamanho */
  h?: number
  body: ReactNode
}

type Place = { w: number; h: number }
type Prefs = { order: string[]; hidden: string[]; shown: string[]; sizes: Record<string, PanelSize>; places: Record<string, Place>; order2: string[]; places2: Record<string, Place>; colors: Record<string, string>; titles: Record<string, string> } & Record<string, unknown>
const EMPTY: Prefs = { order: [], hidden: [], shown: [], sizes: {}, places: {}, order2: [], places2: {}, colors: {}, titles: {} }

/** Páginas redesenhadas em 23/12 (com blocos `fit`): a ordem e os tamanhos começam de novo, no desenho aprovado; o resto (o que aparece, cor e nome) fica. */
/** A ordem, o que aparece, o tamanho (largura × altura), a cor e o nome de cada bloco, guardados para a página. */
export function usePanelLayout(pageKey: string, blocks: PanelBlock[]) {
  const { value: raw, save } = usePreference<Prefs>(`painel:${pageKey}`, EMPTY)
  const value = { ...EMPTY, ...raw }
  const known = new Set(blocks.map((b) => b.id))
  const v2 = blocks.some((b) => b.fit)
  const savedOrder = v2 ? value.order2 : value.order
  const savedPlaces = v2 ? value.places2 : value.places
  const order = [...savedOrder.filter((id) => known.has(id)), ...blocks.map((b) => b.id).filter((id) => !savedOrder.includes(id))]
  const saveOrder = (next: string[]) => save(v2 ? { order2: next } : { order: next })
  const isOn = (b: PanelBlock) => (b.hidden ? value.shown.includes(b.id) : !value.hidden.includes(b.id))
  // h 0 = a altura do conteúdo
  const placeOf = (b: PanelBlock): Place => savedPlaces[b.id] ?? { w: b.w ?? SIZE_W[(v2 ? null : value.sizes[b.id]) ?? b.size ?? 'm'], h: b.h ?? (b.fit ? 0 : H_DEFAULT) }
  const colorOf = (b: PanelBlock) => value.colors[b.id] ?? null
  const titleOf = (b: PanelBlock) => value.titles[b.id]?.trim() || b.title
  const setOn = (b: PanelBlock, on: boolean) =>
    b.hidden ? save({ shown: on ? [...value.shown, b.id] : value.shown.filter((x) => x !== b.id) }) : save({ hidden: on ? value.hidden.filter((x) => x !== b.id) : [...value.hidden, b.id] })
  const move = (id: string, dir: -1 | 1) => {
    const i = order.indexOf(id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= order.length) return
    const next = [...order]
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    saveOrder(next)
  }
  return {
    order,
    isOn,
    placeOf,
    colorOf,
    titleOf,
    setOn,
    move,
    setOrder: saveOrder,
    setPlace: (id: string, pl: Place) => save(v2 ? { places2: { ...savedPlaces, [id]: pl } } : { places: { ...savedPlaces, [id]: pl } }),
    setColor: (id: string, c: string | null) => {
      const colors = { ...value.colors }
      if (c) colors[id] = c
      else delete colors[id]
      save({ colors })
    },
    setTitle: (id: string, t: string) => save({ titles: { ...value.titles, [id]: t } }),
    reset: () => save({ ...EMPTY }),
  }
}

type Drag = { kind: 'move'; id: string } | { kind: 'size'; id: string; axis: 'x' | 'y' | 'xy'; x: number; y: number; w0: number; h0: number; colW: number }

/**
 * O painel: blocos numa grade igual à da página principal. A engrenagem abre o Personalizar (mostrar, ordem, cor, nome);
 * o lápis liga a edição: arrastar a alça move, puxar a borda direita ou a de baixo muda a largura e a altura.
 */
export function HubPanel({ pageKey, pageLabel, blocks, tools, slot }: { /** onde pôr a engrenagem e o lápis (ex.: ao lado do olho) */ slot?: HTMLElement | null; pageKey: string; pageLabel: string; blocks: PanelBlock[]; /** do lado dos botões (ex.: o dadinho) */ tools?: ReactNode }) {
  const layout = usePanelLayout(pageKey, blocks)
  const [customizing, setCustomizing] = useState(false)
  const [editing, setEditing] = useState(false)
  const phone = !useMediaQuery(BREAKPOINTS.tablet)
  const byId = new Map(blocks.map((b) => [b.id, b]))
  const shown = layout.order.map((id) => byId.get(id)!).filter((b) => layout.isOn(b))
  const places = Object.fromEntries(shown.map((b) => [b.id, layout.placeOf(b)]))
  const [draft, setDraft] = useState<{ order: string[]; places: Record<string, Place> } | null>(null)
  const cur = draft ?? { order: shown.map((b) => b.id), places }
  const live = useRef(cur)
  live.current = cur
  // blocos `fit`: a altura medida do conteúdo
  const [fits, setFits] = useState<Record<string, number>>({})
  const onFit = useCallback((id: string, h: number) => setFits((f) => (f[id] === h ? f : { ...f, [id]: h })), [])
  const realH = (id: string, h: number) => h || (fits[id] ?? H_DEFAULT)
  // lado a lado, os que acompanham o conteúdo ficam da altura do mais alto da linha (29/12)
  const even: Record<string, number> = {}
  if (!phone) {
    let row: string[] = []
    let used = 0
    const level = () => {
      const top = Math.max(0, ...row.map((id) => realH(id, cur.places[id]!.h)))
      if (row.length > 1) for (const id of row) if (byId.get(id)!.fit && !cur.places[id]!.h) even[id] = top
      row = []
      used = 0
    }
    for (const id of cur.order) {
      if (!byId.has(id) || !cur.places[id]) continue
      const w = span(cur.places[id]!.w)
      if (used + w > COLS) level()
      row.push(id)
      used += w
    }
    level()
  }
  const drag = useRef<Drag | null>(null)
  const grid = useRef<HTMLDivElement>(null)
  const saved = useRef({ layout, shown })
  saved.current = { layout, shown }

  useEffect(() => {
    const onMove = (e: globalThis.PointerEvent) => {
      const d = drag.current
      if (!d) return
      const c = live.current
      if (d.kind === 'move') {
        const over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-panel-block]')
        const to = over ? c.order.indexOf(over.dataset.panelBlock!) : -1
        const from = c.order.indexOf(d.id)
        if (to < 0 || to === from) return
        const next = [...c.order]
        const [it] = next.splice(from, 1)
        next.splice(to, 0, it!)
        setDraft({ ...c, order: next })
        return
      }
      const pl = c.places[d.id]!
      let { w, h } = pl
      if (d.axis !== 'y') w = Math.max(0.5, Math.min(3, Math.round((d.w0 + e.clientX - d.x) / d.colW) * 0.25))
      if (d.axis !== 'x') {
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
        h = Math.max(4, Math.round((d.h0 + e.clientY - d.y) / rem)) / ROWS
      }
      if (w !== pl.w || h !== pl.h) setDraft({ ...c, places: { ...c.places, [d.id]: { w, h } } })
    }
    const onUp = () => {
      const d = drag.current
      if (!d) return
      drag.current = null
      document.body.classList.remove('is-dragging')
      const c = live.current
      const { layout: l, shown: sh } = saved.current
      if (d.kind === 'move') {
        // os escondidos ficam no fim, na ordem de antes
        const rest = l.order.filter((id) => !c.order.includes(id))
        l.setOrder([...c.order, ...rest])
      } else {
        const b = sh.find((x) => x.id === d.id)
        if (b) l.setPlace(d.id, c.places[d.id]!)
      }
      setDraft(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [])

  const startMove = (e: PointerEvent, id: string) => {
    e.preventDefault()
    drag.current = { kind: 'move', id }
    document.body.classList.add('is-dragging')
    setDraft(cur)
  }
  const startSize = (e: PointerEvent, id: string, axis: 'x' | 'y' | 'xy') => {
    e.preventDefault()
    const cell = (e.currentTarget as HTMLElement).closest<HTMLElement>('[data-panel-block]')!
    const g = grid.current!
    const gap = parseFloat(getComputedStyle(g).columnGap) || 0
    drag.current = { kind: 'size', id, axis, x: e.clientX, y: e.clientY, w0: cell.offsetWidth + gap, h0: cell.offsetHeight, colW: (g.clientWidth + gap) / COLS }
    document.body.classList.add('is-dragging')
    setDraft(cur)
  }
  const keyMove = (e: KeyboardEvent, id: string) => {
    const d = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0
    if (!d) return
    e.preventDefault()
    layout.move(id, d)
  }
  const keySize = (e: KeyboardEvent, id: string, axis: 'x' | 'y') => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const pl = places[id]!
    layout.setPlace(id, axis === 'x' ? { ...pl, w: Math.max(0.5, Math.min(3, pl.w + d * 0.25)) } : { ...pl, h: Math.max(4 / ROWS, (rowsOf(realH(id, pl.h)) + d * 2) / ROWS) })
  }

  const buttons = (
    <span className="dash-split" role="group" aria-label={`Mudar o painel de ${pageLabel}`}>
      <button type="button" aria-label="Personalizar" title="Personalizar" onClick={() => setCustomizing(true)}>
        <Settings aria-hidden />
      </button>
      <button type="button" aria-label="Editar página" title="Editar página (mover e mudar o tamanho dos blocos)" aria-pressed={editing} onClick={() => setEditing((v) => !v)}>
        <Pencil aria-hidden />
      </button>
    </span>
  )
  return (
    <>
      {slot ? createPortal(buttons, slot) : (
        <div className="page-toolbar hub-panel-bar">
          {!shown.length && <span className="text-sm text-muted">Nenhum bloco ligado.</span>}
          <div className="ml-auto flex items-center gap-2">
            {tools}
            {buttons}
          </div>
        </div>
      )}
      {editing && (
        <div className="dash-banner" role="status">
          <Pencil aria-hidden />
          <span className="flex-1">Editando: arraste a alça para mover, puxe a borda direita ou a de baixo para mudar o tamanho.</span>
          <Button size="sm" onClick={() => setEditing(false)}>
            Pronto
          </Button>
        </div>
      )}
      {shown.length > 0 && (
        <div ref={grid} className={cn('dash-grid hub-panel', editing && 'is-editing')}>
          {cur.order.map((id) => {
            const b = byId.get(id)
            if (!b) return null
            const pl = cur.places[id] ?? layout.placeOf(b)
            const color = layout.colorOf(b)
            const title = layout.titleOf(b)
            const fit = !!b.fit && !pl.h
            const [Ic, own] = blockLook(id, layout.order.indexOf(id))
            const style = { '--span': span(pl.w), '--span-p': 2, '--rows': rowsOf(even[id] ?? realH(id, pl.h)), '--c': color ?? own, ...(color ? { '--bc': color } : {}) } as CSSProperties
            return (
              <div key={id} className={cn('dash-cell hub-cell', b.fit && 'is-fit', drag.current?.id === id && 'is-drag')} data-panel-block={id} style={style}>
                <section className={cn(b.bare ? 'hub-bare' : 'card', 'hub-blk', color && 'has-color', fit && 'is-auto', even[id] && 'is-even')} aria-label={b.label ?? title}>
                  <FitBox id={id} onFit={b.fit ? onFit : undefined}>
                    <h2 className={cn('hub-blk-h', b.bare === 'hero' && 'sr-only')}>
                      {b.bare !== 'hero' && (
                        <i className="bl-ic" aria-hidden>
                          <Ic />
                        </i>
                      )}
                      <span>{title}</span>
                      {b.bare !== 'hero' && b.action}
                    </h2>
                    <div className="hub-blk-body">{b.body}</div>
                  </FitBox>
                </section>
                {editing && (
                  <div className="dash-edit">
                    <span className="dash-tools">
                      <span className="dash-size" aria-hidden>
                        {widthLabel(pl.w)} × {heightLabel(realH(id, pl.h))}
                      </span>
                      <button type="button" className="dash-tool dash-move" aria-label={`Mover ${title} (setas mudam a ordem)`} onPointerDown={(e) => startMove(e, id)} onKeyDown={(e) => keyMove(e, id)}>
                        <GripVertical />
                      </button>
                    </span>
                    {!phone && <button type="button" className="dash-rx" aria-label={`Largura de ${title}: ${widthLabel(pl.w)}`} onPointerDown={(e) => startSize(e, id, 'x')} onKeyDown={(e) => keySize(e, id, 'x')} />}
                    <button type="button" className="dash-ry" aria-label={`Altura de ${title}: ${heightLabel(realH(id, pl.h))}`} onPointerDown={(e) => startSize(e, id, 'y')} onKeyDown={(e) => keySize(e, id, 'y')} />
                    {!phone && <span className="dash-rxy" aria-hidden onPointerDown={(e) => startSize(e, id, 'xy')} />}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
      <Dialog open={customizing} onOpenChange={setCustomizing} title="Personalizar o painel" eyebrow={pageLabel}>
        <p className="m-0 text-sm text-muted">Escolha quais blocos aparecem, a ordem (setinhas), o nome e a cor. O tamanho muda no lápis, puxando a borda do bloco.</p>
        <ul className="hub-custom" aria-label="Blocos do painel">
          {layout.order.map((id, i) => {
            const b = byId.get(id)!
            const on = layout.isOn(b)
            return (
              <li key={id} className={cn('hub-custom-row', !on && 'is-off')}>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold">
                    <input type="checkbox" checked={on} onChange={(e) => layout.setOn(b, e.target.checked)} />
                    {b.title}
                  </label>
                  <button type="button" className="icon-btn icon-btn-sm" aria-label={`Subir ${b.title}`} disabled={i === 0} onClick={() => layout.move(id, -1)}>
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" className="icon-btn icon-btn-sm" aria-label={`Descer ${b.title}`} disabled={i === layout.order.length - 1} onClick={() => layout.move(id, 1)}>
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>
                {on && (
                  <details className="hub-custom-color">
                    <summary>
                      Nome e cor <i style={{ background: layout.colorOf(b) ?? 'transparent' }} aria-hidden />
                    </summary>
                    <div className="mt-2 flex flex-col gap-2">
                      <input className="input input-sm" aria-label={`Nome de ${b.title}`} placeholder={b.title} defaultValue={layout.titleOf(b) === b.title ? '' : layout.titleOf(b)} onBlur={(e) => layout.setTitle(id, e.target.value)} maxLength={60} />
                      <ColorField label={`Cor de ${b.title}`} value={layout.colorOf(b)} onChange={(c) => layout.setColor(id, c)} allowNone noneLabel="Sem cor" />
                    </div>
                  </details>
                )}
              </li>
            )
          })}
        </ul>
        <div className="flex justify-between gap-2">
          <Button size="sm" variant="ghost" onClick={layout.reset}>
            Voltar ao padrão
          </Button>
          <Button size="sm" onClick={() => setCustomizing(false)}>
            Pronto
          </Button>
        </div>
      </Dialog>
    </>
  )
}

/** Mede o conteúdo de um bloco `fit`, para a grade reservar a altura certa. */
function FitBox({ id, onFit, children }: { id: string; onFit?: (id: string, h: number) => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !onFit) return
    const cell = el.closest<HTMLElement>('.dash-cell')!
    const box = el.parentElement!
    const measure = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      const cs = getComputedStyle(box)
      const extra = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth) + parseFloat(getComputedStyle(cell).paddingBottom)
      onFit(id, Math.ceil((el.offsetHeight + extra) / rem) / ROWS)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [id, onFit])
  return onFit ? (
    <div ref={ref} className="hub-fit">
      {children}
    </div>
  ) : (
    <>{children}</>
  )
}

/** Uma linha pequena dentro de um bloco: símbolo ou capa, nome, detalhe e algo à direita. */
export function PanelRow({ media, title, sub, end, onOpen }: { media?: ReactNode; title: ReactNode; sub?: ReactNode; end?: ReactNode; onOpen?: () => void }) {
  const inner = (
    <>
      {media}
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="truncate text-sm">{title}</b>
        {sub && <span className="truncate text-xs text-muted">{sub}</span>}
      </span>
    </>
  )
  return (
    <div className="panel-row">
      {onOpen ? (
        <button type="button" className="panel-row-main" onClick={onOpen}>
          {inner}
        </button>
      ) : (
        <span className="panel-row-main">{inner}</span>
      )}
      {end}
    </div>
  )
}

/** Números grandes lado a lado (ex.: O seu ano). */
export function PanelNums({ items }: { items: { n: ReactNode; label: string }[] }) {
  return (
    <div className="panel-nums">
      {items.map((x) => (
        <div key={x.label}>
          <b>{x.n}</b>
          <span>{x.label}</span>
        </div>
      ))}
    </div>
  )
}

/** Barrinhas horizontais (ex.: Gêneros mais vistos, Cômodos). */
export function PanelBars({ rows, label }: { rows: { key: string; label: string; n: number; max: number; color?: string; tail?: string }[]; label: string }) {
  return (
    <ul className="panel-bars" aria-label={label}>
      {rows.map((r) => (
        <li key={r.key} style={r.color ? ({ '--bc2': r.color } as CSSProperties) : undefined}>
          <span className="truncate">{r.label}</span>
          <span className="panel-bar" aria-hidden>
            <i style={{ width: `${r.max ? Math.round((r.n / r.max) * 100) : 0}%` }} />
          </span>
          <b>{r.tail ?? r.n}</b>
        </li>
      ))}
    </ul>
  )
}

export function PanelEmpty({ children }: { children: ReactNode }) {
  return <p className="m-0 text-sm text-muted">{children}</p>
}

/** O que espera avaliação (23/12): cartazes ou livros pequenos lado a lado, com o nome e a data. */
export function WaitRail({ label, rows }: { label: string; rows: { key: string; title: string; sub: string; art: ReactNode; onOpen: () => void }[] }) {
  return (
    <div className="p-rail is-sm" role="list" aria-label={label}>
      {rows.map((r) => (
        <button key={r.key} type="button" role="listitem" onClick={r.onOpen} aria-label={`Avaliar ${r.title}`}>
          {r.art}
          <b>{r.title}</b>
          <small>{r.sub}</small>
        </button>
      ))}
    </div>
  )
}
