import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react'
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ArrowLeft,
  BringToFront,
  ChevronDown,
  ChevronUp,
  Circle,
  Copy,
  Download,
  FileText,
  ImagePlus,
  Lock,
  Palette,
  Redo2,
  SendToBack,
  Shirt,
  Square,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Waves,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { Button, Dialog, TextArea } from '@/design-system/components'
import { TagInput } from '@/design-system/components/TagInput'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { PanelElement, VisualPanel, VisualPanelVersion } from '@/domain/entities'
import { PANEL_STATUS_LABELS, PANEL_STATUSES } from '@/domain/entities'
import { colorName } from '@/domain/visual'
import { dateShort, localDayOf } from '@/lib/format'
import { newId } from '@/lib/id'
import { cn } from '@/lib/cn'
import { FavStar } from '../common/FavStar'
import { TEXTURES, TEXTURE_LABELS } from './content/art'
import { ColorPick, confirmDelete, RefPicker, useVisualNav } from './parts'
import { ElementBody, elStyle, PANEL_FONTS, PanelView, useFit } from './PanelView'
import { TEMPLATES } from './panelTemplates'
import type { Visual } from './useVisual'
import { LinksBlock } from '../links/LinksPanel'

type Snap = { els: PanelElement[]; bg: string }
const TYPE_LABELS: Record<PanelElement['type'], string> = { image: 'Imagem', text: 'Texto', color: 'Cor', shape: 'Forma', texture: 'Textura', look: 'Combinação' }
const sid = () => newId().slice(0, 12)

/** Editor livre de painel: mover, redimensionar, cortar, camadas, alinhar, distribuir, desfazer/refazer, zoom e exportar. */
export function PanelEditor({ panel, v }: { panel: VisualPanel; v: Visual }) {
  const nav = useVisualNav()
  const update = useUpdate('visual_panels')
  const remove = useRemove('visual_panels')
  const insPanel = useInsert('visual_panels')
  const [els, setEls] = useState<PanelElement[]>(panel.elements)
  const [bg, setBg] = useState(panel.background ?? '#ffffff')
  const [sel, setSel] = useState<string[]>([])
  const [past, setPast] = useState<Snap[]>([])
  const [future, setFuture] = useState<Snap[]>([])
  const [zoom, setZoom] = useState(1)
  const [picking, setPicking] = useState<'add' | 'swap' | null>(null)
  const [lookPick, setLookPick] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [meta, setMeta] = useState(false)
  const dirty = useRef(false)
  const refMap = useMemo(() => new Map(v.refs.map((r) => [r.id, r])), [v.refs])
  const lookMap = useMemo(() => new Map(v.looks.map((l) => [l.id, l])), [v.looks])
  const fit = useFit(panel.width)
  const scale = fit.scale * zoom

  // salva sozinho, um pouco depois da última mudança
  const latest = useRef({ els, bg })
  latest.current = { els, bg }
  const flush = useCallback(() => {
    if (!dirty.current) return
    dirty.current = false
    update.mutate({ id: panel.id, patch: { elements: latest.current.els, background: latest.current.bg } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panel.id])
  useEffect(() => {
    if (!dirty.current) return
    const t = setTimeout(flush, 700)
    return () => clearTimeout(t)
  }, [els, bg, flush])
  useEffect(() => () => flush(), [flush])

  const commit = (next: PanelElement[], nextBg = bg) => {
    setPast((p) => [...p.slice(-60), { els, bg }])
    setFuture([])
    setEls(next)
    setBg(nextBg)
    dirty.current = true
  }
  const patchEls = (ids: string[], f: (e: PanelElement) => Partial<PanelElement>) => commit(els.map((e) => (ids.includes(e.id) ? { ...e, ...f(e) } : e)))
  const undo = () => {
    const prev = past[past.length - 1]
    if (!prev) return
    setFuture((f) => [{ els, bg }, ...f])
    setPast((p) => p.slice(0, -1))
    setEls(prev.els)
    setBg(prev.bg)
    dirty.current = true
  }
  const redo = () => {
    const nxt = future[0]
    if (!nxt) return
    setPast((p) => [...p, { els, bg }])
    setFuture((f) => f.slice(1))
    setEls(nxt.els)
    setBg(nxt.bg)
    dirty.current = true
  }
  const selected = els.filter((e) => sel.includes(e.id))
  const one = selected.length === 1 ? selected[0]! : null
  const center = (w: number, h: number) => ({ x: Math.round((panel.width - w) / 2), y: Math.round((panel.height - h) / 2), w, h })
  const add = (e: Omit<PanelElement, 'id'>) => {
    const el = { ...e, id: sid() } as PanelElement
    commit([...els, el])
    setSel([el.id])
  }
  const del = () => {
    if (!sel.length) return
    commit(els.filter((e) => !sel.includes(e.id) || e.locked))
    setSel([])
  }
  const duplicate = () => {
    if (!selected.length) return
    const copies = selected.map((e) => ({ ...e, id: sid(), x: e.x + 24, y: e.y + 24, locked: false }))
    commit([...els, ...copies])
    setSel(copies.map((c) => c.id))
  }
  const order = (kind: 'front' | 'back' | 'up' | 'down') => {
    if (!selected.length) return
    let next = [...els]
    if (kind === 'front') next = [...next.filter((e) => !sel.includes(e.id)), ...selected]
    else if (kind === 'back') next = [...selected, ...next.filter((e) => !sel.includes(e.id))]
    else {
      const idxs = sel.map((id) => next.findIndex((e) => e.id === id)).sort((a, b) => (kind === 'up' ? b - a : a - b))
      for (const i of idxs) {
        const j = kind === 'up' ? i + 1 : i - 1
        if (j < 0 || j >= next.length || sel.includes(next[j]!.id)) continue
        ;[next[i], next[j]] = [next[j]!, next[i]!]
      }
    }
    commit(next)
  }
  const align = (kind: 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom') => {
    const box = selected.length > 1 ? bounds(selected) : { x: 0, y: 0, w: panel.width, h: panel.height }
    patchEls(sel, (e) =>
      kind === 'left' ? { x: box.x } : kind === 'right' ? { x: box.x + box.w - e.w } : kind === 'hcenter' ? { x: box.x + (box.w - e.w) / 2 } : kind === 'top' ? { y: box.y } : kind === 'bottom' ? { y: box.y + box.h - e.h } : { y: box.y + (box.h - e.h) / 2 },
    )
  }
  const distribute = (axis: 'x' | 'y') => {
    if (selected.length < 3) return
    const size = axis === 'x' ? 'w' : 'h'
    const sorted = [...selected].sort((a, b) => a[axis] - b[axis])
    const first = sorted[0]!
    const last = sorted[sorted.length - 1]!
    const total = sorted.reduce((s, e) => s + e[size], 0)
    const gap = (last[axis] + last[size] - first[axis] - total) / (sorted.length - 1)
    let pos = first[axis]
    const at = new Map<string, number>()
    for (const e of sorted) {
      at.set(e.id, pos)
      pos += e[size] + gap
    }
    patchEls(sel, (e) => ({ [axis]: at.get(e.id) }))
  }

  /* ----- arrastar e redimensionar ----- */
  const drag = useRef<{ kind: 'move' | 'resize'; x: number; y: number; start: Map<string, PanelElement>; ratio: boolean } | null>(null)
  const onDown = (e: RPointerEvent, el: PanelElement) => {
    e.stopPropagation()
    const multi = e.shiftKey || e.metaKey || e.ctrlKey
    let nextSel = sel
    if (multi) nextSel = sel.includes(el.id) ? sel.filter((x) => x !== el.id) : [...sel, el.id]
    else if (!sel.includes(el.id)) nextSel = [el.id]
    setSel(nextSel)
    if (el.locked || multi) return
    setPast((p) => [...p.slice(-60), { els, bg }])
    setFuture([])
    drag.current = { kind: 'move', x: e.clientX, y: e.clientY, start: new Map(els.filter((x) => nextSel.includes(x.id) && !x.locked).map((x) => [x.id, x])), ratio: false }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  const onResizeDown = (e: RPointerEvent, el: PanelElement) => {
    e.stopPropagation()
    setPast((p) => [...p.slice(-60), { els, bg }])
    setFuture([])
    drag.current = { kind: 'resize', x: e.clientX, y: e.clientY, start: new Map([[el.id, el]]), ratio: e.shiftKey || el.type === 'image' || el.type === 'look' }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  const onMove = (e: RPointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = (e.clientX - d.x) / scale
    const dy = (e.clientY - d.y) / scale
    setEls((cur) =>
      cur.map((x) => {
        const s = d.start.get(x.id)
        if (!s) return x
        if (d.kind === 'move') return { ...x, x: Math.round(s.x + dx), y: Math.round(s.y + dy) }
        let w = Math.max(16, s.w + dx)
        let h = Math.max(16, s.h + dy)
        if (d.ratio && !e.altKey) {
          const k = Math.max(w / s.w, h / s.h)
          w = Math.max(16, s.w * k)
          h = Math.max(16, s.h * k)
        }
        return { ...x, w: Math.round(w), h: Math.round(h) }
      }),
    )
    dirty.current = true
  }
  const onUp = () => {
    drag.current = null
  }

  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest('input, textarea, select')) return
    const mod = e.metaKey || e.ctrlKey
    const k = e.key.toLowerCase()
    const stop = (f: () => void) => {
      e.preventDefault()
      f()
    }
    if (mod && k === 'z') stop(e.shiftKey ? redo : undo)
    else if (mod && k === 'y') stop(redo)
    else if (mod && k === 'd') stop(duplicate)
    else if (mod && k === 'a') stop(() => setSel(els.map((x) => x.id)))
    else if (e.key === 'Delete' || e.key === 'Backspace') stop(del)
    else if (e.key === 'Escape') setSel([])
    else if (e.key.startsWith('Arrow') && sel.length) {
      e.preventDefault()
      const n = e.shiftKey ? 10 : 1
      patchEls(sel, (x) => (x.locked ? {} : e.key === 'ArrowLeft' ? { x: x.x - n } : e.key === 'ArrowRight' ? { x: x.x + n } : e.key === 'ArrowUp' ? { y: x.y - n } : { y: x.y + n }))
    }
  }

  const exp = async (kind: 'png' | 'pdf') => {
    flush()
    setBusy(kind)
    setError(null)
    try {
      const m = await import('./panelExport')
      const p = { ...panel, elements: els, background: bg }
      await (kind === 'png' ? m.exportPanelPng(p, refMap, lookMap) : m.exportPanelPdf(p, refMap, lookMap))
    } catch {
      setError('Não deu para exportar agora. Confira a internet (as imagens vêm da sua conta) e tente de novo.')
    } finally {
      setBusy(null)
    }
  }
  const paletteColors = v.palettes.filter((p) => !p.archived).flatMap((p) => p.colors.map((c) => c.hex))
  const tb = (label: string, icon: React.ReactNode, onClick: () => void, disabled = false) => (
    <button type="button" className="vp-tool" aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      {icon}
    </button>
  )

  return (
    <article className="vp-editor">
      <div className="vp-top">
        <Button size="sm" variant="ghost" onClick={() => (flush(), nav.setSub({ id: undefined }))}>
          <ArrowLeft className="h-4 w-4" aria-hidden /> Painéis
        </Button>
        <input className="vi-title-input" aria-label="Nome do painel" defaultValue={panel.name} maxLength={160} onBlur={(e) => e.target.value.trim() && e.target.value !== panel.name && update.mutate({ id: panel.id, patch: { name: e.target.value.trim() } })} />
        <FavStar on={panel.favorite} label={panel.name} onChange={(on) => update.mutate({ id: panel.id, patch: { favorite: on } })} />
        <select className="input input-sm" aria-label="Status" value={panel.status} onChange={(e) => update.mutate({ id: panel.id, patch: { status: e.target.value as VisualPanel['status'] } })}>
          {PANEL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {PANEL_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <div className="ml-auto flex flex-wrap gap-1.5">
          <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => void exp('png')}>
            <Download className="h-4 w-4" aria-hidden /> {busy === 'png' ? 'Gerando…' : 'PNG'}
          </Button>
          <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => void exp('pdf')}>
            <FileText className="h-4 w-4" aria-hidden /> {busy === 'pdf' ? 'Gerando…' : 'PDF'}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setMeta(true)}>
            Detalhes e versões
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="vp-toolbar" role="toolbar" aria-label="Ferramentas do painel">
        <div className="vp-group" aria-label="Adicionar">
          {tb('Adicionar imagem do Arquivo', <ImagePlus />, () => setPicking('add'))}
          {tb('Adicionar texto', <Type />, () => add({ type: 'text', ...center(500, 80), text: 'Escreva aqui', size: 48, font: 'serif', color: '#2a2238' }))}
          {tb('Adicionar cor', <Palette />, () => add({ type: 'color', ...center(160, 160), color: paletteColors[0] ?? '#b5838d', radius: 10 }))}
          {tb('Adicionar forma', <Square />, () => add({ type: 'shape', ...center(220, 220), shape: 'rect', color: '#d9c2a5' }))}
          {tb('Adicionar círculo', <Circle />, () => add({ type: 'shape', ...center(200, 200), shape: 'circle', color: '#b5838d' }))}
          {tb('Adicionar textura', <Waves />, () => add({ type: 'texture', ...center(260, 260), texture: 'linho', radius: 0 }))}
          {tb('Adicionar combinação do Laboratório', <Shirt />, () => setLookPick(true), !v.looks.length)}
        </div>
        <div className="vp-group" aria-label="Editar">
          {tb('Desfazer (Ctrl+Z)', <Undo2 />, undo, !past.length)}
          {tb('Refazer (Ctrl+Shift+Z)', <Redo2 />, redo, !future.length)}
          {tb('Duplicar (Ctrl+D)', <Copy />, duplicate, !sel.length)}
          {tb('Excluir elemento (Delete)', <Trash2 />, del, !sel.length)}
        </div>
        <div className="vp-group" aria-label="Camadas">
          {tb('Trazer para a frente', <BringToFront />, () => order('front'), !sel.length)}
          {tb('Uma camada para cima', <ChevronUp />, () => order('up'), !sel.length)}
          {tb('Uma camada para baixo', <ChevronDown />, () => order('down'), !sel.length)}
          {tb('Mandar para trás', <SendToBack />, () => order('back'), !sel.length)}
        </div>
        <div className="vp-group" aria-label="Alinhar">
          {tb('Alinhar à esquerda', <AlignStartVertical />, () => align('left'), !sel.length)}
          {tb('Centralizar na horizontal', <AlignCenterVertical />, () => align('hcenter'), !sel.length)}
          {tb('Alinhar à direita', <AlignEndVertical />, () => align('right'), !sel.length)}
          {tb('Alinhar em cima', <AlignStartHorizontal />, () => align('top'), !sel.length)}
          {tb('Centralizar na vertical', <AlignCenterHorizontal />, () => align('vcenter'), !sel.length)}
          {tb('Alinhar embaixo', <AlignEndHorizontal />, () => align('bottom'), !sel.length)}
          {tb('Distribuir na horizontal (3 ou mais)', <AlignHorizontalSpaceAround />, () => distribute('x'), selected.length < 3)}
          {tb('Distribuir na vertical (3 ou mais)', <AlignVerticalSpaceAround />, () => distribute('y'), selected.length < 3)}
        </div>
        <div className="vp-group" aria-label="Zoom">
          {tb('Diminuir zoom', <ZoomOut />, () => setZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2))))}
          <button type="button" className="vp-zoom" onClick={() => setZoom(1)} title="Caber na tela">
            {Math.round(scale * 100)}%
          </button>
          {tb('Aumentar zoom', <ZoomIn />, () => setZoom((z) => Math.min(4, +(z + 0.25).toFixed(2))))}
        </div>
        <label className="vp-bg">
          Fundo
          <input type="color" value={bg} aria-label="Cor de fundo" onChange={(e) => commit(els, e.target.value)} />
        </label>
      </div>
      <div className="vp-body">
        <div ref={fit.ref} className="vp-scroll">
          <div className="vp-canvas-wrap" style={{ width: panel.width * scale, height: panel.height * scale }}>
            <div
              className="vp-stage is-edit"
              style={{ width: panel.width, height: panel.height, background: bg, transform: `scale(${scale})` }}
              tabIndex={0}
              role="application"
              aria-label={`Painel ${panel.name}: clique num elemento para selecionar; Shift + clique seleciona vários; setas movem`}
              onKeyDown={onKey}
              onPointerDown={() => setSel([])}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            >
              {els.map((el) => (
                <div key={el.id} style={elStyle(el)} className={cn('vp-el', sel.includes(el.id) && 'is-sel', el.locked && 'is-locked')} onPointerDown={(e) => onDown(e, el)} onDoubleClick={() => el.type === 'image' && (setSel([el.id]), setPicking('swap'))}>
                  <ElementBody el={el} refs={refMap} looks={lookMap} />
                  {one?.id === el.id && !el.locked && <span className="vp-handle" style={{ '--s': 1 / scale } as CSSProperties} onPointerDown={(e) => onResizeDown(e, el)} aria-hidden />}
                </div>
              ))}
              {!els.length && <p className="vp-empty-hint">Use a barra acima para adicionar imagens, textos, cores, formas, texturas e combinações.</p>}
            </div>
          </div>
        </div>
        <aside className="vp-side">
          {one ? (
            <Inspector el={one} onChange={(p) => patchEls([one.id], () => p)} onSwap={() => setPicking('swap')} looks={v.looks} paletteColors={paletteColors} />
          ) : selected.length > 1 ? (
            <p className="m-0 text-sm text-muted">{selected.length} elementos selecionados. Use alinhar, distribuir e camadas na barra.</p>
          ) : (
            <p className="m-0 text-sm text-muted">Toque num elemento para editar. Shift + toque seleciona vários. Dois toques numa imagem trocam a imagem.</p>
          )}
          <section aria-label="Camadas">
            <h3 className="vi-h4">Camadas</h3>
            <ol className="vp-layers">
              {[...els].reverse().map((el) => (
                <li key={el.id}>
                  <button type="button" aria-pressed={sel.includes(el.id)} onClick={(e) => setSel(e.shiftKey ? (sel.includes(el.id) ? sel.filter((x) => x !== el.id) : [...sel, el.id]) : [el.id])}>
                    <span className="vp-layer-dot" style={{ background: el.type === 'color' || el.type === 'shape' ? el.color : undefined }} />
                    <span className="truncate">{layerName(el, refMap, lookMap)}</span>
                  </button>
                  <button type="button" className="icon-btn" aria-label={el.locked ? 'Destravar' : 'Travar'} onClick={() => patchEls([el.id], () => ({ locked: !el.locked }))}>
                    {el.locked ? <Lock aria-hidden /> : <Unlock aria-hidden />}
                  </button>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
      <RefPicker
        open={!!picking}
        multi={picking === 'add'}
        onOpenChange={(o) => !o && setPicking(null)}
        refs={v.refs}
        onPick={(ids) => {
          if (picking === 'swap' && one) patchEls([one.id], () => ({ refId: ids[0] ?? null, zoom: 1, cx: 0.5, cy: 0.5 }))
          else if (ids.length) {
            const made = ids.map((refId, i) => ({ id: sid(), type: 'image' as const, refId, radius: 8, ...center(320, 400), x: 60 + i * 40, y: 60 + i * 40 }))
            commit([...els, ...made])
            setSel(made.map((m) => m.id))
          }
        }}
      />
      {lookPick && (
        <Dialog open onOpenChange={(o) => !o && setLookPick(false)} title="Escolher combinação">
          <div className="flex flex-wrap gap-2">
            {v.looks
              .filter((l) => !l.archived)
              .map((l) => (
                <button key={l.id} type="button" className="vi-look-mini" onClick={() => (add({ type: 'look', lookId: l.id, ...center(240, 400) }), setLookPick(false))}>
                  <PanelLook id={l.id} v={v} />
                  <small className="truncate">{l.name}</small>
                </button>
              ))}
          </div>
        </Dialog>
      )}
      {meta && (
        <MetaDialog
          panel={panel}
          els={els}
          bg={bg}
          onClose={() => setMeta(false)}
          onRestore={(ver) => {
            commit(ver.elements, ver.background ?? bg)
            setMeta(false)
          }}
          onDuplicate={() => {
            flush()
            const id = insPanel.mutate({ ...panel, id: undefined, name: `${panel.name} (cópia)`, elements: els, background: bg, favorite: false, position: Date.now() } as never)
            setMeta(false)
            nav.setSub({ id })
          }}
          onDelete={() => {
            if (!confirmDelete(`o painel “${panel.name}”`, 'As imagens continuam no Arquivo visual.')) return
            dirty.current = false
            remove.mutate(panel, 'Painel excluído')
            nav.setSub({ id: undefined })
          }}
        />
      )}
    </article>
  )
}

function PanelLook({ id, v }: { id: string; v: Visual }) {
  const map = useMemo(() => new Map(v.looks.map((l) => [l.id, l])), [v.looks])
  return <ElementBody el={{ id: 'x', type: 'look', lookId: id, x: 0, y: 0, w: 60, h: 100 }} refs={new Map()} looks={map} />
}

const bounds = (list: PanelElement[]) => {
  const x = Math.min(...list.map((e) => e.x))
  const y = Math.min(...list.map((e) => e.y))
  return { x, y, w: Math.max(...list.map((e) => e.x + e.w)) - x, h: Math.max(...list.map((e) => e.y + e.h)) - y }
}

function layerName(el: PanelElement, refs: Map<string, { title: string }>, looks: Map<string, { name: string }>) {
  if (el.type === 'text') return `Texto: ${(el.text ?? '').split('\n')[0]!.slice(0, 30)}`
  if (el.type === 'image') return `Imagem: ${(el.refId && refs.get(el.refId)?.title) || 'vazia'}`
  if (el.type === 'color') return `Cor: ${colorName(el.color ?? '#cccccc')}`
  if (el.type === 'look') return `Combinação: ${(el.lookId && looks.get(el.lookId)?.name) || '—'}`
  if (el.type === 'texture') return `Textura: ${TEXTURE_LABELS[(el.texture ?? 'linho') as keyof typeof TEXTURE_LABELS] ?? el.texture}`
  return `Forma (${el.shape === 'circle' ? 'círculo' : el.shape === 'arch' ? 'arco' : el.shape === 'pill' ? 'pílula' : el.shape === 'line' ? 'linha' : 'retângulo'})`
}

function Num({ label, value, onChange, min, max, step = 1 }: { label: string; value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number }) {
  return (
    <label className="vp-num">
      <span>{label}</span>
      <input type="number" className="input input-sm" value={Math.round(value * 100) / 100} min={min} max={max} step={step} onChange={(e) => e.target.value !== '' && onChange(Number(e.target.value))} />
    </label>
  )
}

function Inspector({ el, onChange, onSwap, looks, paletteColors }: { el: PanelElement; onChange: (p: Partial<PanelElement>) => void; onSwap: () => void; looks: Visual['looks']; paletteColors: string[] }) {
  const colors = [...new Set(paletteColors)].slice(0, 16)
  return (
    <section className="vp-inspector" aria-label={`Editar ${TYPE_LABELS[el.type].toLowerCase()}`}>
      <h3 className="vi-h4">{TYPE_LABELS[el.type]}</h3>
      {el.type === 'text' && (
        <>
          <TextArea label="Texto" value={el.text ?? ''} maxLength={2000} onChange={(e) => onChange({ text: e.target.value })} />
          <select className="input input-sm" aria-label="Fonte" value={el.font ?? 'serif'} onChange={(e) => onChange({ font: e.target.value })}>
            {PANEL_FONTS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap items-center gap-1.5">
            <Num label="Tamanho" value={el.size ?? 40} min={8} max={400} onChange={(n) => onChange({ size: n })} />
            <button type="button" className="chip" aria-pressed={!!el.bold} onClick={() => onChange({ bold: !el.bold })}>
              <b>N</b>
            </button>
            <button type="button" className="chip" aria-pressed={!!el.italic} onClick={() => onChange({ italic: !el.italic })}>
              <i>I</i>
            </button>
            <select className="input input-sm" aria-label="Alinhamento do texto" value={el.align ?? 'left'} onChange={(e) => onChange({ align: e.target.value as PanelElement['align'] })}>
              <option value="left">à esquerda</option>
              <option value="center">no centro</option>
              <option value="right">à direita</option>
            </select>
          </div>
        </>
      )}
      {(el.type === 'text' || el.type === 'color' || el.type === 'shape') && (
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Cor</span>
          <ColorPick value={el.color ?? '#2a2238'} label="Cor do elemento" onChange={(color) => onChange({ color })} />
          {colors.length > 0 && (
            <div className="vp-quick-colors" aria-label="Cores das suas paletas">
              {colors.map((c) => (
                <button key={c} type="button" style={{ background: c }} aria-label={`Usar ${colorName(c)}`} onClick={() => onChange({ color: c })} />
              ))}
            </div>
          )}
        </div>
      )}
      {el.type === 'color' && (
        <label className="vp-num">
          <span>Legenda</span>
          <input className="input input-sm" value={el.label ?? ''} placeholder={(el.color ?? '').toUpperCase()} maxLength={120} onChange={(e) => onChange({ label: e.target.value })} />
        </label>
      )}
      {el.type === 'shape' && (
        <select className="input input-sm" aria-label="Formato" value={el.shape ?? 'rect'} onChange={(e) => onChange({ shape: e.target.value as PanelElement['shape'] })}>
          <option value="rect">Retângulo</option>
          <option value="circle">Círculo</option>
          <option value="arch">Arco</option>
          <option value="pill">Pílula</option>
          <option value="line">Linha</option>
        </select>
      )}
      {el.type === 'texture' && (
        <select className="input input-sm" aria-label="Textura" value={el.texture ?? 'linho'} onChange={(e) => onChange({ texture: e.target.value })}>
          {TEXTURES.map((t) => (
            <option key={t} value={t}>
              {TEXTURE_LABELS[t]}
            </option>
          ))}
        </select>
      )}
      {el.type === 'image' && (
        <>
          <Button size="sm" variant="secondary" onClick={onSwap}>
            {el.refId ? 'Trocar imagem' : 'Escolher imagem'}
          </Button>
          <span className="text-sm font-semibold">Cortar</span>
          <label className="vp-range">
            Zoom
            <input type="range" min={1} max={4} step={0.05} value={el.zoom ?? 1} onChange={(e) => onChange({ zoom: Number(e.target.value) })} />
          </label>
          <label className="vp-range">
            Horizontal
            <input type="range" min={0} max={1} step={0.01} value={el.cx ?? 0.5} onChange={(e) => onChange({ cx: Number(e.target.value) })} />
          </label>
          <label className="vp-range">
            Vertical
            <input type="range" min={0} max={1} step={0.01} value={el.cy ?? 0.5} onChange={(e) => onChange({ cy: Number(e.target.value) })} />
          </label>
        </>
      )}
      {el.type === 'look' && (
        <select className="input input-sm" aria-label="Combinação" value={el.lookId ?? ''} onChange={(e) => onChange({ lookId: e.target.value || null })}>
          {looks.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      )}
      <div className="vp-nums">
        <Num label="X" value={el.x} onChange={(x) => onChange({ x })} />
        <Num label="Y" value={el.y} onChange={(y) => onChange({ y })} />
        <Num label="Largura" value={el.w} min={16} onChange={(w) => onChange({ w: Math.max(16, w) })} />
        <Num label="Altura" value={el.h} min={16} onChange={(h) => onChange({ h: Math.max(16, h) })} />
        <Num label="Giro (°)" value={el.rot ?? 0} min={-180} max={180} onChange={(rot) => onChange({ rot })} />
        {el.type !== 'text' && el.type !== 'look' && <Num label="Cantos" value={el.radius ?? 0} min={0} max={600} onChange={(radius) => onChange({ radius })} />}
      </div>
      <label className="vp-range">
        Transparência
        <input type="range" min={0.1} max={1} step={0.05} value={el.opacity ?? 1} onChange={(e) => onChange({ opacity: Number(e.target.value) })} />
      </label>
    </section>
  )
}

function MetaDialog({ panel, els, bg, onClose, onRestore, onDuplicate, onDelete }: { panel: VisualPanel; els: PanelElement[]; bg: string; onClose: () => void; onRestore: (v: VisualPanelVersion) => void; onDuplicate: () => void; onDelete: () => void }) {
  const update = useUpdate('visual_panels')
  const versions = useCollection('visual_panel_versions', { panelId: panel.id })
  const insV = useInsert('visual_panel_versions')
  const remV = useRemove('visual_panel_versions')
  const [note, setNote] = useState('')
  const list = [...(versions.data ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const tpl = TEMPLATES.find((t) => t.key === panel.template)
  const empty = useMemo(() => new Map(), [])
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Detalhes do painel" side>
      <div className="flex flex-col gap-3">
        <PanelView panel={{ ...panel, elements: els, background: bg }} refs={empty} looks={empty} className="vp-thumb is-cover" label="Capa do painel" />
        <p className="m-0 text-sm text-muted">
          Modelo: {tpl?.label ?? 'Livre'} · {els.length} {els.length === 1 ? 'elemento' : 'elementos'} · criado em {dateShort(localDayOf(panel.createdAt))} · editado em {dateShort(localDayOf(panel.updatedAt))}
        </p>
        <TextArea label="Descrição" defaultValue={panel.description ?? ''} maxLength={4000} onBlur={(e) => e.target.value !== (panel.description ?? '') && update.mutate({ id: panel.id, patch: { description: e.target.value || null } })} />
        <TagInput label="Etiquetas" values={panel.tags} onChange={(tags) => update.mutate({ id: panel.id, patch: { tags } })} max={30} maxLength={60} />
        <section className="flex flex-col gap-2">
          <h3 className="vi-h4">Histórico de versões</h3>
          <div className="flex gap-2">
            <input className="input input-sm flex-1" aria-label="Nome da versão" placeholder="Ex.: antes de trocar as cores" value={note} maxLength={400} onChange={(e) => setNote(e.target.value)} />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                insV.mutate({ panelId: panel.id, note: note.trim() || null, background: bg, elements: els })
                setNote('')
              }}
            >
              Salvar versão
            </Button>
          </div>
          {list.length ? (
            <ul className="vi-list">
              {list.map((ver) => (
                <li key={ver.id} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate">
                    {ver.note || 'Versão'} <small className="text-muted">· {new Date(ver.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</small>
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (!window.confirm('Voltar para esta versão? O painel de agora é guardado antes como uma versão nova.')) return
                      insV.mutate({ panelId: panel.id, note: 'Antes de restaurar', background: bg, elements: els })
                      onRestore(ver)
                    }}
                  >
                    Restaurar
                  </Button>
                  <button type="button" className="icon-btn" aria-label="Excluir versão" onClick={() => remV.mutate(ver, 'Versão excluída')}>
                    <Trash2 aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <small className="text-muted">Nenhuma versão salva ainda.</small>
          )}
        </section>
        <LinksBlock me={{ type: 'painel', id: panel.id }} name="este painel" />
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={onDuplicate}>
            <Copy className="h-4 w-4" aria-hidden /> Duplicar painel
          </Button>
          <Button size="sm" variant="ghost" onClick={() => (update.mutate({ id: panel.id, patch: { archived: !panel.archived } }), onClose())}>
            {panel.archived ? 'Desarquivar' : 'Arquivar'}
          </Button>
          <Button size="sm" variant="danger" onClick={onDelete}>
            <Trash2 className="h-4 w-4" aria-hidden /> Excluir
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
