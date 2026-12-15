import { useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { ArrowDownToLine, ArrowUpToLine, CalendarPlus, Copy, GitBranch, ListChecks, Maximize2, Minimize2, RefreshCw, RotateCcw, RotateCw, Trash2 } from 'lucide-react'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import type { LookElement, WardrobeItem, WardrobeLook } from '@/domain/entities'
import { fold, isAvailable, itemText, itemTitle, optName } from '@/domain/wardrobe'
import { cn } from '@/lib/cn'
import { FavStar } from '../common/FavStar'
import { SearchBox } from '../common/SearchBox'
import { SubTabs, confirmDelete } from '../visual/parts'
import { ItemPhoto, OptionChips } from './parts'
import { ElementPhoto, elementFor, elId } from './lookView'
import { useWardrobeActions, type Wardrobe } from './useWardrobe'
import { useWardrobeUI } from './ui'
import { LinksBlock } from '../links/LinksPanel'
import { ToPanelButton } from './ToPanel'

type Draft = Pick<WardrobeLook, 'name' | 'elements' | 'occasions' | 'styles' | 'seasons' | 'climates' | 'notes' | 'favorite'>
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const round = (v: number) => Math.round(v * 10) / 10

/**
 * Editor livre de looks: arrastar, mudar o tamanho, girar, camadas (frente/trás), trocar e tirar peças.
 * Funciona com o dedo (alças grandes) e com botões, para quem prefere tocar.
 */
export function LookEditor({ w, id, seed, onClose, onOpen }: { w: Wardrobe; id: string | 'novo'; seed?: { itemIds: string[]; occasion?: string | null; climate?: string | null }; onClose: () => void; onOpen: (id: string) => void }) {
  const act = useWardrobeActions()
  const ui = useWardrobeUI()
  const look = id === 'novo' ? undefined : w.lookById.get(id)
  const [d, setD] = useState<Draft>(() => {
    if (look) return { name: look.name, elements: look.elements, occasions: look.occasions, styles: look.styles, seasons: look.seasons, climates: look.climates, notes: look.notes ?? null, favorite: look.favorite }
    const els: LookElement[] = []
    for (const iid of seed?.itemIds ?? []) {
      const it = w.itemById.get(iid)
      if (it) els.push(elementFor(it, w.o, els, itemTitle(it, w.o)))
    }
    return { name: '', elements: els, occasions: seed?.occasion ? [seed.occasion] : [], styles: [], seasons: [], climates: seed?.climate ? [seed.climate] : [], notes: null, favorite: false }
  })
  const [dirty, setDirty] = useState(id === 'novo' && !!seed)
  const [sel, setSel] = useState<string | null>(null)
  const [panel, setPanel] = useState<'pecas' | 'detalhes'>(d.elements.length ? 'detalhes' : 'pecas')
  const [replacing, setReplacing] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const canvas = useRef<HTMLDivElement>(null)
  const drag = useRef<{ mode: 'move' | 'size' | 'rot'; id: string; px: number; py: number; start: LookElement } | null>(null)

  const set = (patch: Partial<Draft>) => (setD((x) => ({ ...x, ...patch })), setDirty(true))
  const setEls = (fn: (els: LookElement[]) => LookElement[]) => (setD((x) => ({ ...x, elements: fn(x.elements) })), setDirty(true))
  const patchEl = (eid: string, p: Partial<LookElement>) => setEls((els) => els.map((e) => (e.id === eid ? { ...e, ...p } : e)))
  const cur = d.elements.find((e) => e.id === sel)

  if (id !== 'novo' && !look)
    return (
      <Dialog open onOpenChange={(o) => !o && onClose()} title="Look não encontrado">
        <p className="text-sm">Este look foi excluído (ele fica na Lixeira por 30 dias).</p>
      </Dialog>
    )

  const addItem = (it: WardrobeItem) => {
    if (replacing && cur) {
      patchEl(cur.id, { itemId: it.id, photo: it.photos[0] ?? null, label: itemTitle(it, w.o) })
      setReplacing(false)
      return
    }
    const el = elementFor(it, w.o, d.elements, itemTitle(it, w.o))
    setEls((els) => [...els, el])
    setSel(el.id)
  }
  const down = (mode: 'move' | 'size' | 'rot', el: LookElement) => (e: RPointerEvent) => {
    e.stopPropagation()
    e.preventDefault()
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    setSel(el.id)
    drag.current = { mode, id: el.id, px: e.clientX, py: e.clientY, start: el }
  }
  const move = (e: RPointerEvent) => {
    const g = drag.current
    const box = canvas.current?.getBoundingClientRect()
    if (!g || !box) return
    const s = g.start
    if (g.mode === 'move') {
      const dx = ((e.clientX - g.px) / box.width) * 100
      const dy = ((e.clientY - g.py) / box.height) * 100
      patchEl(g.id, { x: round(clamp(s.x + dx, -s.w / 2, 100 - s.w / 2)), y: round(clamp(s.y + dy, -s.h / 2, 100 - s.h / 2)) })
    } else if (g.mode === 'size') {
      const dx = ((e.clientX - g.px) / box.width) * 100
      const k = clamp((s.w + dx) / s.w, 0.2, 4)
      patchEl(g.id, { w: round(clamp(s.w * k, 6, 120)), h: round(clamp(s.h * k, 6, 120)) })
    } else {
      const cx = box.left + ((s.x + s.w / 2) / 100) * box.width
      const cy = box.top + ((s.y + s.h / 2) / 100) * box.height
      const deg = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI + 90
      patchEl(g.id, { rot: Math.round(((deg + 540) % 360) - 180) })
    }
  }
  const scale = (k: number) => cur && patchEl(cur.id, { w: round(clamp(cur.w * k, 6, 120)), h: round(clamp(cur.h * k, 6, 120)) })
  const layer = (to: 'front' | 'back') =>
    cur &&
    setEls((els) => {
      const rest = els.filter((e) => e.id !== cur.id)
      return to === 'front' ? [...rest, cur] : [cur, ...rest]
    })
  const removeEl = () => cur && (setEls((els) => els.filter((e) => e.id !== cur.id)), setSel(null))
  const key = (e: React.KeyboardEvent) => {
    if (!cur) return
    const step = e.shiftKey ? 5 : 1
    const map: Record<string, Partial<LookElement>> = { ArrowLeft: { x: cur.x - step }, ArrowRight: { x: cur.x + step }, ArrowUp: { y: cur.y - step }, ArrowDown: { y: cur.y + step } }
    if (map[e.key]) {
      e.preventDefault()
      patchEl(cur.id, map[e.key]!)
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      removeEl()
    }
  }

  const itemIds = [...new Set(d.elements.map((e) => e.itemId).filter((x): x is string => !!x))]
  const save = () => {
    const name = d.name.trim() || `Look ${new Date().toLocaleDateString('pt-BR')}`
    if (!d.elements.length) return setErr('Coloque pelo menos uma peça no look.')
    setErr(null)
    const data = { ...d, name: name.slice(0, 120), itemIds }
    if (look) act.updateLook(look.id, data)
    else onOpen(act.insertLook({ ...data, baseId: null, archived: false, position: Date.now() }))
    setD((x) => ({ ...x, name }))
    setDirty(false)
  }
  const copy = (variation: boolean) => {
    if (!look) return
    const nid = act.insertLook({ ...d, name: `${d.name} (${variation ? 'variação' : 'cópia'})`.slice(0, 120), elements: d.elements.map((e) => ({ ...e, id: elId() })), itemIds, baseId: variation ? look.id : (look.baseId ?? null), favorite: false, archived: false, position: Date.now() })
    onOpen(nid)
  }
  const close = () => {
    if (dirty && !window.confirm('Sair sem salvar as mudanças do look?')) return
    onClose()
  }
  const base = look?.baseId ? w.lookById.get(look.baseId) : undefined
  const variations = look ? w.looks.filter((l) => l.baseId === look.id) : []
  const u = look ? w.lookUsage.get(look.id) : undefined

  return (
    <Dialog open onOpenChange={(o) => !o && close()} title={look ? look.name : 'Novo look'} eyebrow="Editor de look" description="Arraste as peças; a alça do canto muda o tamanho e a de cima gira. Ou use os botões.">
      <div className="gr-editor">
        <div className="gr-editor-stage">
          <div ref={canvas} className="gr-canvas is-edit" tabIndex={0} aria-label="Montagem do look. Setas movem a peça escolhida; Delete tira." onKeyDown={key} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)} onPointerDown={() => setSel(null)}>
            {d.elements.length === 0 && <span className="gr-canvas-empty">Escolha peças ao lado para montar</span>}
            {d.elements.map((el, i) => {
              const it = el.itemId ? w.itemById.get(el.itemId) : undefined
              const gone = !!el.itemId && !it
              const away = it && !isAvailable(it, w.o)
              return (
                <div key={el.id} className={cn('gr-el', sel === el.id && 'is-sel')} style={{ left: `${el.x}%`, top: `${el.y}%`, width: `${el.w}%`, height: `${el.h}%`, zIndex: i + 1, transform: el.rot ? `rotate(${el.rot}deg)` : undefined }} onPointerDown={down('move', el)}>
                  <ElementPhoto el={el} item={it} o={w.o} />
                  {(gone || away) && <span className="gr-el-flag">{gone ? 'indisponível' : optName(w.o, 'estado', it!.status)}</span>}
                  {sel === el.id && (
                    <>
                      <span className="gr-h gr-h-size" onPointerDown={down('size', el)} aria-hidden />
                      <span className="gr-h gr-h-rot" onPointerDown={down('rot', el)} aria-hidden />
                    </>
                  )}
                </div>
              )
            })}
          </div>
          <div className="gr-el-tools" role="toolbar" aria-label="Peça escolhida">
            {cur ? (
              <>
                <small className="gr-el-name">{cur.label ?? 'Peça'}</small>
                <Button size="sm" variant="secondary" aria-label="Maior" onClick={() => scale(1.12)}>
                  <Maximize2 aria-hidden />
                </Button>
                <Button size="sm" variant="secondary" aria-label="Menor" onClick={() => scale(1 / 1.12)}>
                  <Minimize2 aria-hidden />
                </Button>
                <Button size="sm" variant="secondary" aria-label="Girar para a esquerda" onClick={() => patchEl(cur.id, { rot: ((cur.rot ?? 0) - 15 + 540) % 360 - 180 })}>
                  <RotateCcw aria-hidden />
                </Button>
                <Button size="sm" variant="secondary" aria-label="Girar para a direita" onClick={() => patchEl(cur.id, { rot: ((cur.rot ?? 0) + 15 + 540) % 360 - 180 })}>
                  <RotateCw aria-hidden />
                </Button>
                <Button size="sm" variant="secondary" aria-label="Trazer para a frente" onClick={() => layer('front')}>
                  <ArrowUpToLine aria-hidden />
                </Button>
                <Button size="sm" variant="secondary" aria-label="Mandar para trás" onClick={() => layer('back')}>
                  <ArrowDownToLine aria-hidden />
                </Button>
                <Button size="sm" variant={replacing ? 'primary' : 'secondary'} onClick={() => (setReplacing(!replacing), setPanel('pecas'))}>
                  <RefreshCw aria-hidden /> {replacing ? 'Escolha ao lado' : 'Trocar'}
                </Button>
                <Button size="sm" variant="danger" aria-label="Tirar do look" onClick={removeEl}>
                  <Trash2 aria-hidden />
                </Button>
              </>
            ) : (
              <small className="text-muted">Toque numa peça para mexer nela.</small>
            )}
          </div>
        </div>

        <div className="gr-editor-side">
          <SubTabs
            label="Painel do editor"
            value={panel}
            onChange={setPanel}
            options={[
              { value: 'pecas', label: replacing ? 'Trocar por…' : 'Peças' },
              { value: 'detalhes', label: 'Detalhes' },
            ]}
          />
          {panel === 'pecas' ? (
            <AddPieces w={w} onPick={addItem} used={new Set(itemIds)} />
          ) : (
            <div className="gr-form">
              <TextField label="Nome do look" value={d.name} maxLength={120} placeholder="Ex.: Trabalho de sexta" onChange={(e) => set({ name: e.target.value })} />
              <div className="flex items-center gap-2">
                <FavStar on={d.favorite} label="este look" onChange={(v) => set({ favorite: v })} />
                <small className="text-muted">{d.favorite ? 'Favorito' : 'Favoritar'}</small>
              </div>
              <OptionChips o={w.o} kind="ocasiao" label="Ocasiões" value={d.occasions} onChange={(v) => set({ occasions: v })} />
              <OptionChips o={w.o} kind="estilo" label="Estilo" value={d.styles} onChange={(v) => set({ styles: v })} />
              <OptionChips o={w.o} kind="estacao" label="Estação" value={d.seasons} onChange={(v) => set({ seasons: v })} />
              <OptionChips o={w.o} kind="clima" label="Clima" value={d.climates} onChange={(v) => set({ climates: v })} />
              <TextArea label="Observações" value={d.notes ?? ''} maxLength={4000} rows={3} onChange={(e) => set({ notes: e.target.value || null })} />
              {look && <LinksBlock me={{ type: 'look', id: look.id }} name="este look" />}
              {look && (
                <div className="gr-look-info">
                  <small>{u ? `Usado ${u.count} ${u.count === 1 ? 'vez' : 'vezes'}.` : 'Ainda não usado.'}</small>
                  {base && (
                    <small>
                      Variação de <button type="button" className="gr-link" onClick={() => onOpen(base.id)}>{base.name}</button>
                    </small>
                  )}
                  {variations.length > 0 && (
                    <small>
                      Variações:{' '}
                      {variations.map((v, i) => (
                        <span key={v.id}>
                          {i > 0 && ', '}
                          <button type="button" className="gr-link" onClick={() => onOpen(v.id)}>
                            {v.name}
                          </button>
                        </span>
                      ))}
                    </small>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {err && (
          <p className="text-sm text-danger" role="alert">
            {err}
          </p>
        )}
        <div className="gr-dialog-foot is-wrap">
          {look && (
            <>
              <Button size="sm" variant="ghost" onClick={() => ui.openPlan({ lookId: look.id })}>
                <CalendarPlus aria-hidden /> Planejar
              </Button>
              <Button size="sm" variant="ghost" onClick={() => ui.openWear({ lookId: look.id, itemIds: look.itemIds })}>
                <ListChecks aria-hidden /> Registrar uso
              </Button>
              <ToPanelButton look={look} />
              <Button size="sm" variant="ghost" onClick={() => copy(false)}>
                <Copy aria-hidden /> Duplicar
              </Button>
              <Button size="sm" variant="ghost" onClick={() => copy(true)}>
                <GitBranch aria-hidden /> Criar variação
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  if (!confirmDelete(`o look “${look.name}”`, 'As peças continuam no acervo.')) return
                  act.removeLook(look)
                  onClose()
                }}
              >
                <Trash2 aria-hidden /> Excluir
              </Button>
            </>
          )}
          <span className="flex-1" />
          <Button variant="ghost" onClick={close}>
            Fechar
          </Button>
          <Button onClick={save} disabled={!dirty && !!look}>
            {look ? (dirty ? 'Salvar' : 'Salvo') : 'Salvar look'}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

/** Peças para pôr no look (busca; as fora de uso aparecem apagadinhas, mas dá para usar). */
function AddPieces({ w, onPick, used }: { w: Wardrobe; onPick: (it: WardrobeItem) => void; used: Set<string> }) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const list = useMemo(() => {
    const needle = fold(q.trim())
    return w.items.filter((i) => !i.archived && (!cat || i.category === cat) && (!needle || itemText(i, w.o).includes(needle)))
  }, [w.items, w.o, q, cat])
  return (
    <div className="gr-picker">
      <SearchBox value={q} onChange={setQ} label="Buscar peça para o look" />
      <div className="chip-scroll" role="group" aria-label="Categoria">
        <button type="button" className="chip" aria-pressed={!cat} onClick={() => setCat('')}>
          Todas
        </button>
        {w.o.categoria
          .filter((c) => !c.parent)
          .map((c) => (
            <button key={c.key} type="button" className="chip" aria-pressed={cat === c.key} onClick={() => setCat(cat === c.key ? '' : c.key)}>
              {c.name}
            </button>
          ))}
      </div>
      {list.length ? (
        <ul className="gr-pick-grid is-small">
          {list.map((it) => (
            <li key={it.id}>
              <button type="button" className={cn('gr-pick', !isAvailable(it, w.o) && 'is-away', used.has(it.id) && 'is-used')} onClick={() => onPick(it)} aria-label={`Pôr ${itemTitle(it, w.o)} no look`}>
                <ItemPhoto item={it} o={w.o} />
                <span>{itemTitle(it, w.o)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted">{w.items.length ? 'Nenhuma peça aqui.' : 'Cadastre peças no acervo primeiro.'}</p>
      )}
    </div>
  )
}
