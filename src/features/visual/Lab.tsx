import { useMemo, useState } from 'react'
import { ArrowLeft, Copy, LayoutDashboard, Plus, Trash2 } from 'lucide-react'
import { Button, TextArea } from '@/design-system/components'
import { TagInput } from '@/design-system/components/TagInput'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { LookPart, VisualLook } from '@/domain/entities'
import { matches } from '@/domain/visual'
import { newId, nowISO } from '@/lib/id'
import { enqueue } from '@/data/write-queue'
import { Photo } from '../explore/PhotoField'
import { FavStar } from '../common/FavStar'
import { SearchBox } from '../common/SearchBox'
import { CountChips, ToolbarRow } from '../common/Toolbar'
import { TESTS } from './content/journey'
import { STYLES } from './content/styles'
import { QuestionView } from './Journey'
import { BOTTOM_SHAPES, LOOK_SLOTS, LookFigure, lookColors, textureOptions } from './look'
import { ColorPick, confirmDelete, Empty, RefPicker, Swatches, SubTabs, useVisualNav, VHead } from './parts'
import { useAnswerMap, type Visual } from './useVisual'
import { LinksBlock } from '../links/LinksPanel'
import { LabWardrobe } from './LabWardrobe'

export function LabPart({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const tab = nav.aba === 'testes' ? 'testes' : 'combinacoes'
  const map = useAnswerMap(v.answers)
  return (
    <div className="flex flex-col gap-4">
      <VHead title="Laboratório" text="Um espaço para experimentar sem compromisso: monte combinações, crie variações e faça testes visuais rápidos." />
      <SubTabs
        label="Partes do Laboratório"
        value={tab}
        onChange={(t) => nav.setSub({ aba: t === 'combinacoes' ? undefined : t, id: undefined })}
        options={[
          { value: 'combinacoes', label: 'Combinações', n: v.looks.filter((l) => !l.archived).length },
          { value: 'testes', label: 'Testes visuais', n: TESTS.filter((t) => map.has(t.id)).length },
        ]}
      />
      {tab === 'testes' ? <Tests v={v} /> : nav.id && v.looks.some((l) => l.id === nav.id) ? <LookEditor key={nav.id} look={v.looks.find((l) => l.id === nav.id)!} v={v} /> : <Looks v={v} />}
    </div>
  )
}

const blankLook = (n: number) => ({ name: `Combinação ${n + 1}`, parts: { cima: { color: '#efe3d0' }, baixo: { color: '#1f3a5f', label: 'calca' }, sapato: { color: '#5b3a29' }, cabelo: { color: '#5b3a29' } } as Record<string, LookPart>, baseId: null, notes: null, tags: [], favorite: false, archived: false, position: Date.now() })

type F = 'todas' | 'favoritas' | 'arquivadas'
function Looks({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const ins = useInsert('visual_looks')
  const [q, setQ] = useState('')
  const [f, setF] = useState<F>('todas')
  const [cmp, setCmp] = useState<string[]>([])
  const list = v.looks.filter((l) => (f === 'arquivadas' ? l.archived : !l.archived && (f === 'todas' || l.favorite)) && matches(q, l.name, l.notes, l.tags.join(' ')))
  const pair = cmp.map((id) => v.looks.find((l) => l.id === id)).filter((l): l is VisualLook => !!l)
  return (
    <>
      <ToolbarRow>
        <CountChips
          label="Filtrar combinações"
          value={f}
          onChange={setF}
          options={[
            { value: 'todas', label: 'Todas', n: v.looks.filter((l) => !l.archived).length },
            { value: 'favoritas', label: 'Favoritas', n: v.looks.filter((l) => !l.archived && l.favorite).length },
            { value: 'arquivadas', label: 'Arquivadas', n: v.looks.filter((l) => l.archived).length },
          ]}
        />
        <div className="ml-auto flex items-center gap-2">
          <SearchBox value={q} onChange={setQ} label="Buscar combinações" />
          <Button size="sm" onClick={() => nav.setSub({ id: ins.mutate(blankLook(v.looks.length)) })}>
            <Plus className="h-4 w-4" aria-hidden /> Nova combinação
          </Button>
        </div>
      </ToolbarRow>
      {pair.length === 2 && (
        <section className="vi-card" aria-label="Comparar combinações">
          <div className="flex items-center justify-between">
            <h3 className="vi-h3">Lado a lado</h3>
            <Button size="sm" variant="ghost" onClick={() => setCmp([])}>
              Fechar
            </Button>
          </div>
          <div className="vi-grid-2">
            {pair.map((l) => (
              <figure key={l.id} className="vi-look-cmp">
                <LookFigure parts={l.parts} label={l.name} />
                <figcaption>
                  <b>{l.name}</b>
                  <Swatches colors={lookColors(l.parts)} size="sm" />
                  {l.notes && <small className="text-muted">{l.notes}</small>}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
      {list.length ? (
        <ul className="vi-look-grid">
          {list.map((l) => (
            <li key={l.id} className="vi-look-card">
              <button type="button" onClick={() => nav.setSub({ id: l.id })} className="vi-look-open">
                <LookFigure parts={l.parts} label={l.name} />
                <b className="truncate">{l.name}</b>
                <Swatches colors={lookColors(l.parts)} size="sm" />
                {l.baseId && <small className="text-muted">variação</small>}
              </button>
              <div className="vi-pal-tools">
                <FavStar on={l.favorite} label={l.name} onChange={(on) => upd(l.id, { favorite: on })} />
                <label className="vi-cmp">
                  <input type="checkbox" checked={cmp.includes(l.id)} onChange={(e) => setCmp(e.target.checked ? [...cmp, l.id].slice(-2) : cmp.filter((x) => x !== l.id))} /> Comparar
                </label>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{f === 'todas' && !q ? 'Nenhuma combinação ainda. Monte a primeira escolhendo as cores de cada parte.' : 'Nada com esse filtro.'}</Empty>
      )}
    </>
  )
}

/** Favoritar direto do cartão. */
const upd = (id: string, patch: Partial<VisualLook>) => enqueue('visual_looks', 'update', id, { ...patch, updatedAt: nowISO() })

function LookEditor({ look, v }: { look: VisualLook; v: Visual }) {
  const nav = useVisualNav()
  const update = useUpdate('visual_looks')
  const ins = useInsert('visual_looks')
  const remove = useRemove('visual_looks')
  const updPanel = useUpdate('visual_panels')
  const [picking, setPicking] = useState<string | null>(null)
  const [panelId, setPanelId] = useState('')
  const set = (patch: Partial<VisualLook>) => update.mutate({ id: look.id, patch })
  const setPart = (k: string, patch: Partial<LookPart> | null) => set({ parts: { ...look.parts, ...(patch ? { [k]: { ...look.parts[k], ...patch } } : {}) } })
  const clearPart = (k: string) => {
    const next = { ...look.parts }
    delete next[k]
    set({ parts: next })
  }
  const refMap = useMemo(() => new Map(v.refs.map((r) => [r.id, r])), [v.refs])
  const variations = v.looks.filter((l) => l.baseId === look.id)
  const base = look.baseId ? v.looks.find((l) => l.id === look.baseId) : null
  const panels = v.panels.filter((p) => !p.archived)
  const addToPanel = () => {
    const p = panels.find((x) => x.id === panelId)
    if (!p) return
    updPanel.mutate({ id: p.id, patch: { elements: [...p.elements, { id: newId().slice(0, 12), type: 'look', lookId: look.id, x: 60, y: 60, w: 240, h: 400 }] } })
    nav.go('paineis', { id: p.id })
  }
  return (
    <article className="flex flex-col gap-4">
      <Button size="sm" variant="ghost" className="self-start" onClick={() => nav.setSub({ id: undefined })}>
        <ArrowLeft className="h-4 w-4" aria-hidden /> Todas as combinações
      </Button>
      <div className="vi-look-edit">
        <div className="vi-look-stage">
          <LookFigure parts={look.parts} label={`Desenho da combinação ${look.name}`} className="vi-look is-big" />
          <Swatches colors={lookColors(look.parts)} />
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input className="vi-title-input" aria-label="Nome da combinação" defaultValue={look.name} maxLength={120} onBlur={(e) => e.target.value.trim() && e.target.value !== look.name && set({ name: e.target.value.trim() })} />
            <FavStar on={look.favorite} label={look.name} onChange={(on) => set({ favorite: on })} />
          </div>
          {base && (
            <p className="m-0 text-sm text-muted">
              Variação de{' '}
              <button type="button" className="pm-linkbtn" onClick={() => nav.setSub({ id: base.id })}>
                {base.name}
              </button>
            </p>
          )}
          <ul className="vi-slots">
            {LOOK_SLOTS.map((s) => {
              const part = look.parts[s.key]
              const ref = part?.refId ? refMap.get(part.refId) : undefined
              return (
                <li key={s.key} className="vi-slot">
                  <b>{s.label}</b>
                  {part?.color ? (
                    <ColorPick value={part.color} label={s.label} onChange={(color) => setPart(s.key, { color })} />
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => setPart(s.key, { color: s.def || '#808080' })}>
                      + cor
                    </Button>
                  )}
                  {s.key === 'baixo' && (
                    <select className="input input-sm" aria-label="Formato da parte de baixo" value={part?.label ?? 'calca'} onChange={(e) => setPart('baixo', { label: e.target.value })}>
                      {BOTTOM_SHAPES.map((b) => (
                        <option key={b.value} value={b.value}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  )}
                  {s.key === 'cima' && (
                    <select className="input input-sm" aria-label="Estampa ou textura" value={part?.texture ?? ''} onChange={(e) => setPart('cima', { texture: e.target.value || null })}>
                      {textureOptions().map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  )}
                  <button type="button" className="vi-slot-ref" onClick={() => setPicking(s.key)} aria-label={ref ? `Trocar a referência de ${s.label}` : `Ligar uma referência a ${s.label}`}>
                    {ref ? <Photo src={ref.image} alt={ref.title} className="vi-slot-img" fallback={<span className="vi-slot-img is-empty" />} /> : <span className="text-xs">+ referência</span>}
                  </button>
                  {part && (
                    <button type="button" className="icon-btn" aria-label={`Tirar ${s.label}`} onClick={() => clearPart(s.key)}>
                      ×
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          <TextArea label="Observações" defaultValue={look.notes ?? ''} maxLength={4000} onBlur={(e) => e.target.value !== (look.notes ?? '') && set({ notes: e.target.value || null })} />
          <TagInput label="Etiquetas (ex.: estilos, ocasião)" values={look.tags} onChange={(tags) => set({ tags })} suggestions={STYLES.map((s) => s.name)} max={30} maxLength={60} />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => nav.setSub({ id: ins.mutate({ name: `${look.name} · variação ${variations.length + 1}`, parts: look.parts, baseId: look.id, notes: null, tags: look.tags, favorite: false, archived: false, position: Date.now() }) })}>
              <Copy className="h-4 w-4" aria-hidden /> Criar variação
            </Button>
            {panels.length > 0 && (
              <span className="flex items-center gap-1">
                <select className="input input-sm" aria-label="Painel" value={panelId} onChange={(e) => setPanelId(e.target.value)}>
                  <option value="">Escolher painel…</option>
                  {panels.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <Button size="sm" variant="secondary" disabled={!panelId} onClick={addToPanel}>
                  <LayoutDashboard className="h-4 w-4" aria-hidden /> Pôr no painel
                </Button>
              </span>
            )}
            <Button size="sm" variant="ghost" onClick={() => set({ archived: !look.archived })}>
              {look.archived ? 'Desarquivar' : 'Arquivar'}
            </Button>
            <Button size="sm" variant="danger" onClick={() => confirmDelete(`a combinação “${look.name}”`) && (remove.mutate(look, 'Combinação excluída'), nav.setSub({ id: undefined }))}>
              <Trash2 className="h-4 w-4" aria-hidden /> Excluir
            </Button>
          </div>
          {variations.length > 0 && (
            <div className="flex flex-col gap-1">
              <b className="text-sm">Variações</b>
              <div className="flex flex-wrap gap-2">
                {variations.map((x) => (
                  <button key={x.id} type="button" className="vi-look-mini" onClick={() => nav.setSub({ id: x.id })}>
                    <LookFigure parts={x.parts} label={x.name} />
                    <small className="truncate">{x.name}</small>
                  </button>
                ))}
              </div>
            </div>
          )}
          <LabWardrobe look={look} />
          <LinksBlock me={{ type: 'combinacao', id: look.id }} name="esta combinação" />
        </div>
      </div>
      <RefPicker open={!!picking} onOpenChange={(o) => !o && setPicking(null)} refs={v.refs} onPick={(ids) => picking && setPart(picking, { refId: ids[0] ?? null })} />
    </article>
  )
}

function Tests({ v }: { v: Visual }) {
  const map = useAnswerMap(v.answers)
  const [onlyOpen, setOnlyOpen] = useState(false)
  const list = TESTS.filter((t) => !onlyOpen || !map.has(t.id))
  return (
    <div className="flex flex-col gap-3">
      <p className="vi-lead">Comparações rápidas, fora da Jornada. Respostas: Gosto, Não gosto, Talvez, Não sei ou Nenhuma. Depois aparece o que dá para observar, nunca um diagnóstico. Tudo soma nas hipóteses.</p>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} /> Mostrar só os que faltam ({TESTS.filter((t) => !map.has(t.id)).length})
      </label>
      {list.length ? (
        <div className="vi-tests">
          {list.map((t) => (
            <div key={t.id} className="vi-card">
              <QuestionView q={t} stage="teste" v={v} answer={map.get(t.id)} compact />
            </div>
          ))}
        </div>
      ) : (
        <Empty>Você respondeu todos os testes. Pode editar qualquer resposta desmarcando o filtro.</Empty>
      )}
    </div>
  )
}
