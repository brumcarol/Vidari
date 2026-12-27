import type { NotionSettings } from './NotionTable'
import { useMemo, type ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Eye } from 'lucide-react'
import { useCollection } from '@/data/hooks'
import { enqueue } from '@/data/write-queue'
import { newId, nowISO } from '@/lib/id'
import { cn } from '@/lib/cn'
import { useSlidingPill } from '@/design-system/components/useSlidingPill'
import { toast } from '@/design-system/components/Toaster'
import type { SavedView, ViewTypeId } from '@/views/types'
import { emptyConfig } from '@/views/types'
import { DragHandle, useDragReorder } from './Reorder'
import { useRouterState } from '@tanstack/react-router'
import { OPEN_MODES, useOpenModes } from '../item/openMode'

/**
 * "⚙ Visualizações": cada página guarda quais visualizações aparecem como abas.
 * Cada visualização ligada é um registro na tabela `views` (página + tipo);
 * desligar apaga só esse registro — nunca os dados.
 */
export interface ViewOption<Id extends ViewTypeId = ViewTypeId> {
  id: Id
  label: string
  icon?: React.ComponentType<{ className?: string }>
  hint?: string
  /** 'own' = combina com esta página; 'other' = vem de outra página do app */
  group?: 'own' | 'other'
}

export function usePageViews<Id extends ViewTypeId>(pageKey: string, source: string, options: ViewOption<Id>[], firstDefaults: Id[], /** a chave antiga da página, quando ela ganhou um desenho novo: a visão nova abre primeiro e as que ela já tinha ligado continuam depois */ oldKey?: string) {
  // a coleção inteira (já fica pronta na memória): ler só a desta página fazia as abas padrão aparecerem antes das escolhidas
  const q = useCollection('views')
  const [saved, old] = useMemo(() => {
    const has = (id: string) => options.some((o) => o.id === id)
    // "Mensal" e "Calendário" viraram um só: a escolha antiga continua valendo com o nome novo
    const same = (t: string) => (has(t) ? t : t === 'calendar' && has('month') ? 'month' : t === 'month' && has('calendar') ? 'calendar' : t)
    const rows = (key: string) => (q.data ?? []).filter((v) => v.pageKey === key && !v.deletedAt).map((v) => (same(v.type) === v.type ? v : { ...v, type: same(v.type) as typeof v.type })).filter((v) => has(v.type))
    return [rows(pageKey), oldKey ? rows(oldKey).sort((a, b) => a.position - b.position) : []]
  }, [q.data, options, pageKey, oldKey])
  const defaults = useMemo(() => (old.length ? [...new Set([firstDefaults[0]!, ...old.map((v) => v.type as Id)])] : firstDefaults), [old, firstDefaults])
  // a ordem das abas (3.14): a `position` de cada registro; sem nada guardado, a ordem das opções. Só muda as abas, nunca os registros de dentro.
  const enabled = useMemo(() => {
    if (!saved.length && old.length) return defaults
    if (!saved.length) return options.filter((o) => defaults.includes(o.id)).map((o) => o.id)
    const idx = (id: string) => options.findIndex((o) => o.id === id)
    const ids = [...new Set([...saved].sort((a, b) => a.position - b.position || idx(a.type) - idx(b.type)).map((v) => v.type as Id))]
    return ids.filter((id) => idx(id) >= 0)
  }, [saved, old, defaults, options])

  /** o que ela já tinha ajustado na visão antiga vale na nova chave, menos na primeira, que recomeça no desenho novo */
  const oldConfig = (id: Id) => (id === firstDefaults[0] ? undefined : old.find((v) => v.type === id)?.config)
  const insert = (id: Id, config = oldConfig(id) ?? emptyConfig(), position?: number) => {
    const vid = newId()
    const now = nowISO()
    const label = options.find((o) => o.id === id)!.label
    // ligada depois: entra no fim das abas
    const pos = position ?? (saved.length ? Math.max(...saved.map((v) => v.position)) + 1 : old.length ? (defaults.includes(id) ? defaults.indexOf(id) : defaults.length) : options.findIndex((o) => o.id === id))
    enqueue('views', 'insert', vid, { id: vid, pageKey, source, type: id, name: label, position: pos, config, createdAt: now, updatedAt: now })
  }
  /** Muda a ordem das abas: grava a posição de cada visualização ligada (as não guardadas são criadas já no lugar). */
  const move = (id: Id, toIndex: number) => {
    const from = enabled.indexOf(id)
    if (from < 0) return
    const next = [...enabled]
    next.splice(from, 1)
    next.splice(Math.max(0, Math.min(next.length, toIndex)), 0, id)
    const now = nowISO()
    next.forEach((vid, i) => {
      const rows = saved.filter((v) => v.type === vid)
      if (!rows.length) insert(vid, undefined, i)
      for (const r of rows) if (r.position !== i) enqueue('views', 'update', r.id, { position: i, updatedAt: now })
    })
  }
  /** grava as escolhas padrão na primeira mudança, para que a escolha fique salva */
  const materialize = (except?: Id) => {
    if (saved.length) return
    for (const id of defaults) if (id !== except) insert(id)
  }

  const toggle = (id: Id) => {
    const on = enabled.includes(id)
    if (on && enabled.length === 1) {
      toast({ message: 'Deixe pelo menos uma visualização ligada.' })
      return
    }
    if (!saved.length) {
      materialize(on ? id : undefined)
      if (!on) insert(id)
      return
    }
    if (on) {
      for (const v of saved.filter((x) => x.type === id)) enqueue('views', 'remove', v.id, { ...v })
    } else insert(id)
  }

  /** opções guardadas numa visualização (ex.: horário do dia na visão diária) */
  const optionsOf = (id: Id): Record<string, unknown> => (saved.length ? saved.find((v) => v.type === id)?.config : oldConfig(id))?.options ?? {}
  const setOptions = (id: Id, patch: Record<string, unknown>) => {
    const row: SavedView | undefined = saved.find((v) => v.type === id)
    if (row) {
      enqueue('views', 'update', row.id, { config: { ...row.config, options: { ...row.config.options, ...patch } }, updatedAt: nowISO() })
      return
    }
    materialize(id)
    insert(id, { ...emptyConfig(), options: { ...optionsOf(id), ...patch } })
  }

  /** Agrupar, Filtrar e Ordenar dos cartões, guardados em cada visualização */
  const grouping = (id: Id) => ({ stored: optionsOf(id).ntc as NotionSettings | undefined, onStore: (ntc: NotionSettings) => setOptions(id, { ntc }) })
  return { enabled, toggle, move, optionsOf, setOptions, grouping, isLoading: q.isLoading }
}

/** Abas com as visualizações ligadas. */
export function ViewTabs<Id extends string>({ options, enabled, value, onChange, label }: { options: ViewOption[]; enabled: Id[]; value: Id; onChange: (v: Id) => void; label: string }) {
  const ref = useSlidingPill<HTMLDivElement>(value)
  return (
    <div ref={ref} className="view-tabs has-pill" role="tablist" aria-label={label}>
      <span className="seg-pill" aria-hidden />
      {enabled
        .map((id) => options.find((o) => o.id === id))
        .filter((o): o is ViewOption => !!o)
        .map((o) => {
          const I = o.icon
          return (
            <button key={o.id} type="button" role="tab" aria-selected={value === o.id} className="view-tab" onClick={() => onChange(o.id as Id)}>
              {I && <I className="h-3.5 w-3.5" />}
              {o.label}
            </button>
          )
        })}
    </div>
  )
}

/** Botão do olho (Visualizações) com a lista para ligar e desligar. */
export function ViewsMenu<Id extends ViewTypeId>({ pageLabel, options, enabled, onToggle, onMove, children }: { pageLabel: string; options: ViewOption<Id>[]; enabled: Id[]; onToggle: (id: Id) => void; /** escolhas a mais desta página (ex.: jeito da lista) */ children?: ReactNode; /** mudar a ordem das abas (3.14) */ onMove?: (id: Id, toIndex: number) => void }) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className="views-eye" aria-label="Escolher as visualizações desta página" title="Visualizações">
          <Eye aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="popover" align="end" sideOffset={6} collisionPadding={12}>
          <p className="m-0 font-display text-xl font-semibold">Visualizações desta página</p>
          <p className="mb-2 mt-1 text-xs text-muted">Escolha quais aparecem como abas em {pageLabel}.</p>
          {children}
          {onMove && enabled.length > 1 && <TabOrder options={options} enabled={enabled} onMove={onMove} />}
          <div className="views-list flex flex-col">
            {options.map((o, i) => {
              const on = enabled.includes(o.id)
              const I = o.icon
              const head = o.group && o.group !== options[i - 1]?.group ? (o.group === 'own' ? 'Combinam com esta página' : 'Outras do app') : null
              return (
                <div key={o.id} className="contents">
                  {head && <p className="views-group">{head}</p>}
                  <label className={cn('views-option', on && 'is-on')}>
                    <input type="checkbox" checked={on} onChange={() => onToggle(o.id)} aria-label={o.label} aria-describedby={o.hint ? `hint-${o.id}` : undefined} />
                    {I && <I className="h-4 w-4 text-muted" />}
                    <span className="flex-1">{o.label}</span>
                    {o.hint && (
                      <span id={`hint-${o.id}`} className="text-xs text-muted">
                        {o.hint}
                      </span>
                    )}
                  </label>
                </div>
              )
            })}
          </div>
          <p className="mb-0 mt-2 text-xs text-muted">Cada página guarda a sua escolha. As “outras do app” mostram os dados desta página do jeito delas.</p>
          <OpenModePicker />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

/** “Ordem das abas”: as visualizações ligadas, com o ⋮⋮ (arrastar ou ↑ ↓) para mudar a ordem. */
function TabOrder<Id extends ViewTypeId>({ options, enabled, onMove }: { options: ViewOption<Id>[]; enabled: Id[]; onMove: (id: Id, toIndex: number) => void }) {
  const list = enabled.map((id, position) => ({ id, position }))
  const d = useDragReorder(null, list, { onMove: (id, to) => onMove(id as Id, to) })
  return (
    <div className="views-order">
      <p className="views-group views-order-title">Ordem das abas</p>
      <ol aria-label="Ordem das abas" {...d.listProps}>
        {enabled.map((id) => {
          const o = options.find((x) => x.id === id)
          if (!o) return null
          const I = o.icon
          return (
            <li key={id} {...d.rowProps(id)} className={cn('views-order-row', d.rowProps(id).className)}>
              <DragHandle {...d.handleProps(id, o.label)} />
              {I && <I className="h-4 w-4 text-muted" />}
              <span>{o.label}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** “Ao tocar, abrir:” (22/12): paginazinha, página lateral ou página grande, guardado para esta página. */
export function OpenModePicker() {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const { modeOf, setMode } = useOpenModes()
  const mode = modeOf(path)
  return (
    <div className="views-open">
      <p className="views-group views-order-title">Ao tocar, abrir:</p>
      <div className="views-open-row" role="radiogroup" aria-label="Ao tocar, abrir">
        {OPEN_MODES.map((m) => (
          <button key={m.value} type="button" role="radio" aria-checked={mode === m.value} className={cn('chip chip-sm', mode === m.value && 'is-on')} onClick={() => setMode(path, m.value)}>
            {m.label}
          </button>
        ))}
      </div>
    </div>
  )
}
