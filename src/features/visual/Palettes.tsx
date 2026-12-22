import { useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Download, Plus, Trash2 } from 'lucide-react'
import { Button, TextArea } from '@/design-system/components'
import { TagInput } from '@/design-system/components/TagInput'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { VisualColor, VisualPalette } from '@/domain/entities'
import { PALETTE_ROLE_LABELS, PALETTE_ROLES } from '@/domain/entities'
import { colorName, describePalette, harmony, HARMONY_LABELS, matches, type Harmony } from '@/domain/visual'
import { cn } from '@/lib/cn'
import { FavStar } from '../common/FavStar'
import { SearchBox } from '../common/SearchBox'
import { CountChips, ToolbarRow } from '../common/Toolbar'
import { ColorPick, confirmDelete, Empty, PaletteStrip, useVisualNav } from './parts'
import { colorItem, exportPalettePng, newPalette } from './palettes'
import type { Visual } from './useVisual'
import { enqueue } from '@/data/write-queue'
import { nowISO } from '@/lib/id'
import { LinksBlock } from '../links/LinksPanel'
import { useOpenItem } from '../item/useOpenItem'

type F = 'todas' | 'favoritas' | 'arquivadas'

/** Minhas paletas: sem limite, com editor, comparação e exportar como imagem. */
export function PalettesPart({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const ins = useInsert('visual_palettes')
  const [q, setQ] = useState('')
  const [f, setF] = useState<F>('todas')
  const [compare, setCompare] = useState<string[]>([])
  const open = nav.id ? v.palettes.find((p) => p.id === nav.id) : null
  const openItem = useOpenItem()
  if (nav.id && open) return <PaletteEditor key={open.id} p={open} v={v} />
  const list = v.palettes.filter((p) => (f === 'arquivadas' ? p.archived : !p.archived && (f === 'todas' || p.favorite)) && matches(q, p.name, p.notes, p.tags.join(' '), p.colors.map((c) => `${c.name ?? ''} ${c.hex}`).join(' ')))
  const cmp = compare.map((id) => v.palettes.find((p) => p.id === id)).filter((p): p is VisualPalette => !!p)
  return (
    <div className="flex flex-col gap-4">
      <ToolbarRow>
        <CountChips
          label="Filtrar paletas"
          value={f}
          onChange={setF}
          options={[
            { value: 'todas', label: 'Todas', n: v.palettes.filter((p) => !p.archived).length },
            { value: 'favoritas', label: 'Favoritas', n: v.palettes.filter((p) => !p.archived && p.favorite).length },
            { value: 'arquivadas', label: 'Arquivadas', n: v.palettes.filter((p) => p.archived).length },
          ]}
        />
        <div className="ml-auto flex items-center gap-2">
          <SearchBox value={q} onChange={setQ} label="Buscar paletas" />
          <Button size="sm" onClick={() => nav.setSub({ id: ins.mutate(newPalette(v.palettes.length)) })}>
            <Plus className="h-4 w-4" aria-hidden /> Nova paleta
          </Button>
        </div>
      </ToolbarRow>
      {cmp.length === 2 && <Compare a={cmp[0]!} b={cmp[1]!} onClose={() => setCompare([])} />}
      {list.length ? (
        <ul className="vi-pal-grid">
          {list.map((p) => (
            <li key={p.id} className="vi-pal-card">
              <button type="button" className="vi-pal-open" onClick={() => openItem('paleta', p.id)}>
                <PaletteStrip colors={p.colors.map((c) => c.hex)} className="vi-pal-strip" />
                <b className="truncate">{p.name}</b>
                <small className="text-muted">
                  {p.colors.length} {p.colors.length === 1 ? 'cor' : 'cores'}
                  {p.tags.length ? ` · ${p.tags.join(', ')}` : ''}
                </small>
              </button>
              <div className="vi-pal-tools">
                <FavStar on={p.favorite} label={p.name} onChange={(on) => upd(v, p.id, { favorite: on })} />
                <label className="vi-cmp">
                  <input type="checkbox" checked={compare.includes(p.id)} onChange={(e) => setCompare(e.target.checked ? [...compare, p.id].slice(-2) : compare.filter((x) => x !== p.id))} /> Comparar
                </label>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty action={f === 'todas' && !q ? <Button size="sm" onClick={() => nav.setSub({ id: ins.mutate(newPalette(v.palettes.length)) })}>Criar a primeira paleta</Button> : undefined}>
          {f === 'todas' && !q ? 'Nenhuma paleta ainda. Crie uma do zero, a partir do Atlas de cores ou das cores de um estilo.' : 'Nada com esse filtro.'}
        </Empty>
      )}
      {compare.length === 1 && <p className="m-0 text-sm text-muted">Marque mais uma paleta para comparar.</p>}
    </div>
  )
}

/** Favoritar direto do cartão (pela mesma fila de gravação dos hooks). */
const upd = (_v: Visual, id: string, patch: Partial<VisualPalette>) => enqueue('visual_palettes', 'update', id, { ...patch, updatedAt: nowISO() })

function Compare({ a, b, onClose }: { a: VisualPalette; b: VisualPalette; onClose: () => void }) {
  const ha = a.colors.map((c) => c.hex.toLowerCase())
  const hb = b.colors.map((c) => c.hex.toLowerCase())
  return (
    <section className="vi-card" aria-label="Comparar paletas">
      <div className="flex items-center justify-between">
        <h3 className="vi-h3">Comparando</h3>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Fechar
        </Button>
      </div>
      <div className="vi-grid-2">
        {[a, b].map((p) => (
          <div key={p.id} className="flex flex-col gap-2">
            <b>{p.name}</b>
            <PaletteStrip colors={p.colors.map((c) => c.hex)} labels className="vi-demo-strip is-tall" />
            <ul className="vi-list">
              {describePalette(p.colors.map((c) => c.hex)).map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="m-0 text-sm">{ha.filter((h) => hb.includes(h)).length ? `Cores em comum: ${ha.filter((h) => hb.includes(h)).map(colorName).join(', ')}.` : 'Nenhuma cor exatamente igual entre as duas.'}</p>
    </section>
  )
}

function PaletteEditor({ p, v }: { p: VisualPalette; v: Visual }) {
  const nav = useVisualNav()
  const update = useUpdate('visual_palettes')
  const ins = useInsert('visual_palettes')
  const remove = useRemove('visual_palettes')
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<VisualPalette>) => update.mutate({ id: p.id, patch })
  const setColor = (i: number, patch: Partial<VisualColor>) => set({ colors: p.colors.map((c, j) => (j === i ? { ...c, ...patch } : c)) })
  const move = (i: number, d: number) => {
    const next = [...p.colors]
    const [c] = next.splice(i, 1)
    next.splice(Math.max(0, Math.min(next.length, i + d)), 0, c!)
    set({ colors: next })
  }
  const main = p.colors.find((c) => c.role === 'principal')?.hex ?? p.colors[0]?.hex ?? '#b5838d'
  return (
    <article className="flex flex-col gap-4">
      <Button size="sm" variant="ghost" className="self-start" onClick={() => nav.setSub({ id: undefined })}>
        <ArrowLeft className="h-4 w-4" aria-hidden /> Todas as paletas
      </Button>
      <div className="vi-card">
        <div className="flex flex-wrap items-center gap-2">
          <input className="vi-title-input" aria-label="Nome da paleta" defaultValue={p.name} maxLength={120} onBlur={(e) => e.target.value.trim() && e.target.value !== p.name && set({ name: e.target.value.trim() })} />
          <FavStar on={p.favorite} label={p.name} onChange={(on) => set({ favorite: on })} />
          <div className="ml-auto flex flex-wrap gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                try {
                  await exportPalettePng(p)
                } finally {
                  setBusy(false)
                }
              }}
            >
              <Download className="h-4 w-4" aria-hidden /> Baixar imagem
            </Button>
            <Button size="sm" variant="ghost" onClick={() => nav.setSub({ id: ins.mutate({ ...p, id: undefined, name: `${p.name} (cópia)`, favorite: false, position: Date.now() } as never) })}>
              <Copy className="h-4 w-4" aria-hidden /> Duplicar
            </Button>
            <Button size="sm" variant="ghost" onClick={() => set({ archived: !p.archived })}>
              {p.archived ? 'Desarquivar' : 'Arquivar'}
            </Button>
            <Button size="sm" variant="danger" onClick={() => confirmDelete(`a paleta “${p.name}”`) && (remove.mutate(p, 'Paleta excluída'), nav.setSub({ id: undefined }))}>
              <Trash2 className="h-4 w-4" aria-hidden /> Excluir
            </Button>
          </div>
        </div>
        <PaletteStrip colors={p.colors.map((c) => c.hex)} labels className="vi-demo-strip is-tall" />
        <ul className="vi-list">
          {describePalette(p.colors.map((c) => c.hex)).map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>
      <section className="vi-card">
        <h3 className="vi-h3">Cores</h3>
        <ul className="vi-color-rows">
          {p.colors.map((c, i) => (
            <li key={c.id} className="vi-color-row">
              <ColorPick value={c.hex} label={`Cor ${i + 1}`} onChange={(hex) => setColor(i, { hex, name: c.name === colorName(c.hex) || !c.name ? colorName(hex) : c.name })} />
              <input className="input input-sm" aria-label={`Nome da cor ${i + 1}`} defaultValue={c.name ?? ''} key={`${c.id}-${c.hex}`} maxLength={60} onBlur={(e) => e.target.value !== (c.name ?? '') && setColor(i, { name: e.target.value || null })} />
              <select className="input input-sm" aria-label={`Papel da cor ${i + 1}`} value={c.role} onChange={(e) => setColor(i, { role: e.target.value as VisualColor['role'] })}>
                {PALETTE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {PALETTE_ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
              <input className="input input-sm vi-color-note" aria-label={`Observação da cor ${i + 1}`} placeholder="observação" defaultValue={c.note ?? ''} maxLength={400} onBlur={(e) => e.target.value !== (c.note ?? '') && setColor(i, { note: e.target.value || null })} />
              <span className="flex gap-0.5">
                <button type="button" className="icon-btn" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp aria-hidden />
                </button>
                <button type="button" className="icon-btn" aria-label="Descer" disabled={i === p.colors.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown aria-hidden />
                </button>
                <button type="button" className="icon-btn" aria-label={`Duplicar a cor ${i + 1}`} onClick={() => set({ colors: [...p.colors.slice(0, i + 1), colorItem(c.hex, c.role, c.name ?? undefined), ...p.colors.slice(i + 1)] })}>
                  <Copy aria-hidden />
                </button>
                <button type="button" className="icon-btn" aria-label={`Tirar a cor ${i + 1}`} onClick={() => set({ colors: p.colors.filter((_, j) => j !== i) })}>
                  <Trash2 aria-hidden />
                </button>
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" disabled={p.colors.length >= 40} onClick={() => set({ colors: [...p.colors, colorItem('#808080')] })}>
            <Plus className="h-4 w-4" aria-hidden /> Cor
          </Button>
          <span className="text-sm text-muted">ou completar a partir da principal:</span>
          {(['complementar', 'analogas', 'triade', 'monocromatica'] as Harmony[]).map((h) => (
            <button key={h} type="button" className="chip" onClick={() => set({ colors: [...p.colors, ...harmony(main, h).filter((x) => x.toLowerCase() !== main.toLowerCase()).map((x) => colorItem(x, 'complementar'))].slice(0, 40) })}>
              + {HARMONY_LABELS[h]}
            </button>
          ))}
        </div>
      </section>
      <section className={cn('vi-card')}>
        <TextArea label="Observações" defaultValue={p.notes ?? ''} maxLength={4000} onBlur={(e) => e.target.value !== (p.notes ?? '') && set({ notes: e.target.value || null })} />
        <TagInput label="Etiquetas" values={p.tags} onChange={(tags) => set({ tags })} max={30} maxLength={60} />
        <small className="text-muted">{v.panels.filter((x) => x.elements.some((e) => e.type === 'color' && p.colors.some((c) => c.hex.toLowerCase() === (e.color ?? '').toLowerCase()))).length ? 'Cores desta paleta aparecem em painéis seus.' : ''}</small>
        <LinksBlock me={{ type: 'paleta', id: p.id }} name="esta paleta" />
      </section>
    </article>
  )
}
