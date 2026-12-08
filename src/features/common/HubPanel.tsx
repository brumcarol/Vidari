import { useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Settings2 } from 'lucide-react'
import { Button, ColorField, Dialog } from '@/design-system/components'
import { cn } from '@/lib/cn'
import { usePreference } from '../prefs/usePreference'

/**
 * O painel das páginas que têm subpáginas (item 14, aprovado em 08/12): igual à página principal.
 * Os cartões das subpáginas ficam em cima (fora daqui) e, embaixo, blocos de verdade, todos com a mesma altura
 * e rolagem por dentro. Em “Personalizar” ela escolhe quais blocos aparecem, a ordem, o tamanho e a cor.
 */

export type PanelSize = 'p' | 'm' | 'g'
export const PANEL_SIZE_LABELS: Record<PanelSize, string> = { p: 'Pequeno', m: 'Médio', g: 'Largura toda' }

export interface PanelBlock {
  id: string
  /** o nome que aparece no topo do bloco */
  title: string
  /** nome para leitores de tela, quando é diferente do título (ex.: “Hoje na casa”) */
  label?: string
  size?: PanelSize
  /** começa escondido (dá para ligar em Personalizar) */
  hidden?: boolean
  /** botãozinho do lado do título (ex.: “ver Gêneros ›”) */
  action?: ReactNode
  body: ReactNode
}

type Prefs = { order: string[]; hidden: string[]; shown: string[]; sizes: Record<string, PanelSize>; colors: Record<string, string> } & Record<string, unknown>
const EMPTY: Prefs = { order: [], hidden: [], shown: [], sizes: {}, colors: {} }

/** A ordem, o que aparece, o tamanho e a cor de cada bloco, guardados para a página. */
export function usePanelLayout(pageKey: string, blocks: PanelBlock[]) {
  const { value, save } = usePreference<Prefs>(`painel:${pageKey}`, EMPTY)
  const known = new Set(blocks.map((b) => b.id))
  const order = [...value.order.filter((id) => known.has(id)), ...blocks.map((b) => b.id).filter((id) => !value.order.includes(id))]
  const isOn = (b: PanelBlock) => (b.hidden ? value.shown.includes(b.id) : !value.hidden.includes(b.id))
  const sizeOf = (b: PanelBlock): PanelSize => value.sizes[b.id] ?? b.size ?? 'm'
  const colorOf = (b: PanelBlock) => value.colors[b.id] ?? null
  const setOn = (b: PanelBlock, on: boolean) =>
    b.hidden ? save({ shown: on ? [...value.shown, b.id] : value.shown.filter((x) => x !== b.id) }) : save({ hidden: on ? value.hidden.filter((x) => x !== b.id) : [...value.hidden, b.id] })
  const move = (id: string, dir: -1 | 1) => {
    const i = order.indexOf(id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= order.length) return
    const next = [...order]
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    save({ order: next })
  }
  return {
    order,
    isOn,
    sizeOf,
    colorOf,
    setOn,
    move,
    setSize: (id: string, s: PanelSize) => save({ sizes: { ...value.sizes, [id]: s } }),
    setColor: (id: string, c: string | null) => {
      const colors = { ...value.colors }
      if (c) colors[id] = c
      else delete colors[id]
      save({ colors })
    },
    reset: () => save({ order: [], hidden: [], shown: [], sizes: {}, colors: {} }),
  }
}

export function HubPanel({ pageKey, pageLabel, blocks, tools }: { pageKey: string; pageLabel: string; blocks: PanelBlock[]; /** do lado do Personalizar (ex.: o dadinho) */ tools?: ReactNode }) {
  const layout = usePanelLayout(pageKey, blocks)
  const [editing, setEditing] = useState(false)
  const byId = new Map(blocks.map((b) => [b.id, b]))
  const shown = layout.order.map((id) => byId.get(id)!).filter((b) => layout.isOn(b))
  return (
    <>
      <div className="page-toolbar hub-panel-bar">
        <span className="text-sm text-muted">{shown.length ? `Painel de ${pageLabel}` : 'Nenhum bloco ligado.'}</span>
        <div className="ml-auto flex items-center gap-2">
          {tools}
          <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
            <Settings2 /> Personalizar
          </Button>
        </div>
      </div>
      {shown.length > 0 && (
        <div className="hub-panel">
          {shown.map((b) => {
            const color = layout.colorOf(b)
            return (
              <section key={b.id} className={cn('card hub-blk', `is-${layout.sizeOf(b)}`, color && 'has-color')} style={color ? ({ '--bc': color } as CSSProperties) : undefined} aria-label={b.label ?? b.title}>
                <h2 className="hub-blk-h">
                  <span>{b.title}</span>
                  {b.action}
                </h2>
                <div className="hub-blk-body">{b.body}</div>
              </section>
            )
          })}
        </div>
      )}
      <Dialog open={editing} onOpenChange={setEditing} title="Personalizar o painel" eyebrow={pageLabel}>
        <p className="m-0 text-sm text-muted">Escolha quais blocos aparecem, a ordem (setinhas), o tamanho e a cor.</p>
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
                  <select className="select-sm" aria-label={`Tamanho de ${b.title}`} value={layout.sizeOf(b)} onChange={(e) => layout.setSize(id, e.target.value as PanelSize)}>
                    {(Object.keys(PANEL_SIZE_LABELS) as PanelSize[]).map((s) => (
                      <option key={s} value={s}>
                        {PANEL_SIZE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>
                {on && (
                  <details className="hub-custom-color">
                    <summary>
                      Cor <i style={{ background: layout.colorOf(b) ?? 'transparent' }} aria-hidden />
                    </summary>
                    <ColorField label={`Cor de ${b.title}`} value={layout.colorOf(b)} onChange={(c) => layout.setColor(id, c)} allowNone noneLabel="Sem cor" />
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
          <Button size="sm" onClick={() => setEditing(false)}>
            Pronto
          </Button>
        </div>
      </Dialog>
    </>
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
