import { lazy, Suspense, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { Button, Dialog, SelectField, TextField } from '@/design-system/components'
import { useInsert } from '@/data/hooks'
import { enqueue } from '@/data/write-queue'
import type { PanelStatus, VisualPanel } from '@/domain/entities'
import { PANEL_STATUS_LABELS, PANEL_STATUSES } from '@/domain/entities'
import { matches } from '@/domain/visual'
import { dateShort, localDayOf } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { cn } from '@/lib/cn'
import { FavStar } from '../common/FavStar'
import { SearchBox } from '../common/SearchBox'
import { CountChips, PillSelect, ToolbarRow } from '../common/Toolbar'
import { Empty, useVisualNav, VHead } from './parts'
import { PanelView } from './PanelView'
import { SIZES, TEMPLATES, templateElements, type TemplateKey } from './panelTemplates'
import { useAnswerMap, type Visual } from './useVisual'
import { useOpenItem } from '../item/useOpenItem'

const PanelEditor = lazy(() => import('./PanelEditor').then((m) => ({ default: m.PanelEditor })))

type F = 'todos' | 'favoritos' | 'arquivados'

export function PanelsPart({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const open = nav.id ? v.panels.find((p) => p.id === nav.id) : null
  const openItem = useOpenItem()
  const [creating, setCreating] = useState(nav.aba === 'novo')
  const [q, setQ] = useState('')
  const [f, setF] = useState<F>('todos')
  const [status, setStatus] = useState<'' | PanelStatus>('')
  const refMap = useMemo(() => new Map(v.refs.map((r) => [r.id, r])), [v.refs])
  const lookMap = useMemo(() => new Map(v.looks.map((l) => [l.id, l])), [v.looks])
  if (open)
    return (
      <Suspense fallback={<p className="vi-loading">Abrindo o editor…</p>}>
        <PanelEditor key={open.id} panel={open} v={v} />
      </Suspense>
    )
  const list = v.panels.filter((p) => (f === 'arquivados' ? p.archived : !p.archived && (f === 'todos' || p.favorite)) && (!status || p.status === status) && matches(q, p.name, p.description, p.tags.join(' ')))
  return (
    <div className="flex flex-col gap-4">
      <VHead title="Painéis de inspiração" text="Comece por um modelo ou pelo editor livre. Imagens, textos, cores, formas, texturas e combinações; exporte em PNG ou PDF.">
        <Button onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" aria-hidden /> Novo painel
        </Button>
      </VHead>
      <ToolbarRow>
        <CountChips
          label="Filtrar painéis"
          value={f}
          onChange={setF}
          options={[
            { value: 'todos', label: 'Todos', n: v.panels.filter((p) => !p.archived).length },
            { value: 'favoritos', label: 'Favoritos', n: v.panels.filter((p) => !p.archived && p.favorite).length },
            { value: 'arquivados', label: 'Arquivados', n: v.panels.filter((p) => p.archived).length },
          ]}
        />
        <PillSelect label="Status" value={status} neutral="" onChange={setStatus} options={[{ value: '', label: 'todos' }, ...PANEL_STATUSES.map((s) => ({ value: s, label: PANEL_STATUS_LABELS[s].toLowerCase() }))]} />
        <SearchBox value={q} onChange={setQ} label="Buscar painéis" className="ml-auto" />
      </ToolbarRow>
      {list.length ? (
        <ul className="vi-panel-grid">
          {list.map((p) => (
            <li key={p.id} className="vi-panel-card">
              <button type="button" className="vi-panel-open" onClick={() => openItem('painel', p.id)}>
                <PanelView panel={p} refs={refMap} looks={lookMap} />
                <span className="vi-panel-meta">
                  <b className="truncate">{p.name}</b>
                  <small className="text-muted">
                    <span className={cn('vi-status', `is-${p.status}`)}>{PANEL_STATUS_LABELS[p.status]}</span> · editado {dateShort(localDayOf(p.updatedAt))}
                  </small>
                </span>
              </button>
              <FavStar on={p.favorite} label={p.name} className="vi-ref-fav" onChange={(on) => enqueue('visual_panels', 'update', p.id, { favorite: on, updatedAt: nowISO() })} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty action={!v.panels.length ? <Button onClick={() => setCreating(true)}>Criar o primeiro painel</Button> : undefined}>{v.panels.length ? 'Nada com esses filtros.' : 'Nenhum painel ainda.'}</Empty>
      )}
      {creating && <NewPanelDialog v={v} onClose={() => (setCreating(false), nav.aba === 'novo' && nav.setSub({ aba: undefined }))} />}
    </div>
  )
}

function NewPanelDialog({ v, onClose }: { v: Visual; onClose: () => void }) {
  const nav = useVisualNav()
  const ins = useInsert('visual_panels')
  const map = useAnswerMap(v.answers)
  const [tpl, setTpl] = useState<TemplateKey>('identidade')
  const [size, setSize] = useState<(typeof SIZES)[number]['key']>('paisagem')
  const [name, setName] = useState('')
  const create = () => {
    const s = SIZES.find((x) => x.key === size)!
    const fav = v.palettes.find((p) => p.favorite && !p.archived) ?? v.palettes.find((p) => !p.archived)
    const refIds = v.refs.filter((r) => !r.archived && r.image).sort((a, b) => Number(b.favorite) - Number(a.favorite)).map((r) => r.id)
    const words = (map.get('s-tres')?.text ?? '').trim()
    const elements = templateElements(tpl, s.w, s.h, { colors: fav?.colors.map((c) => c.hex) ?? [], refIds, words })
    const id = ins.mutate({ name: name.trim() || `${TEMPLATES.find((t) => t.key === tpl)!.label} ${v.panels.length + 1}`, description: null, template: tpl, status: 'rascunho', background: tpl === 'atmosfera' ? '#f4ede4' : '#ffffff', width: s.w, height: s.h, elements, tags: [], favorite: false, archived: false, position: Date.now() } as Omit<VisualPanel, 'id' | 'createdAt' | 'updatedAt'>)
    onClose()
    nav.setSub({ id, aba: undefined })
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Novo painel" description="Os modelos usam a sua paleta favorita e as suas imagens favoritas, quando houver. Tudo pode ser mudado depois.">
      <form className="flex flex-col gap-3" onSubmit={(e) => (e.preventDefault(), create())}>
        <TextField label="Nome" value={name} maxLength={160} onChange={(e) => setName(e.target.value)} />
        <div role="radiogroup" aria-label="Modelo" className="vi-tpl-grid">
          {TEMPLATES.map((t) => (
            <button key={t.key} type="button" role="radio" aria-checked={tpl === t.key} className="vi-tpl" onClick={() => setTpl(t.key)}>
              <b>{t.label}</b>
              <small>{t.text}</small>
            </button>
          ))}
        </div>
        <SelectField label="Tamanho" value={size} onChange={(e) => setSize(e.target.value as typeof size)} options={SIZES.map((s) => ({ value: s.key, label: `${s.label} (${s.w} × ${s.h})` }))} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit">Criar painel</Button>
        </div>
      </form>
    </Dialog>
  )
}
