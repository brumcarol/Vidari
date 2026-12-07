import { useMemo } from 'react'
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

export function usePageViews<Id extends ViewTypeId>(pageKey: string, source: string, options: ViewOption<Id>[], defaults: Id[]) {
  const q = useCollection('views', { pageKey })
  const saved = useMemo(() => {
    const has = (id: string) => options.some((o) => o.id === id)
    // "Mensal" e "Calendário" viraram um só: a escolha antiga continua valendo com o nome novo
    const same = (t: string) => (has(t) ? t : t === 'calendar' && has('month') ? 'month' : t === 'month' && has('calendar') ? 'calendar' : t)
    return (q.data ?? []).filter((v) => !v.deletedAt).map((v) => (same(v.type) === v.type ? v : { ...v, type: same(v.type) as typeof v.type })).filter((v) => has(v.type))
  }, [q.data, options])
  const enabled = useMemo(() => {
    const ids = saved.length ? saved.map((v) => v.type as Id) : defaults
    return options.filter((o) => ids.includes(o.id)).map((o) => o.id)
  }, [saved, defaults, options])

  const insert = (id: Id, config = emptyConfig()) => {
    const vid = newId()
    const now = nowISO()
    const label = options.find((o) => o.id === id)!.label
    enqueue('views', 'insert', vid, { id: vid, pageKey, source, type: id, name: label, position: options.findIndex((o) => o.id === id), config, createdAt: now, updatedAt: now })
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
  const optionsOf = (id: Id): Record<string, unknown> => saved.find((v) => v.type === id)?.config.options ?? {}
  const setOptions = (id: Id, patch: Record<string, unknown>) => {
    const row: SavedView | undefined = saved.find((v) => v.type === id)
    if (row) {
      enqueue('views', 'update', row.id, { config: { ...row.config, options: { ...row.config.options, ...patch } }, updatedAt: nowISO() })
      return
    }
    materialize(id)
    insert(id, { ...emptyConfig(), options: patch })
  }

  return { enabled, toggle, optionsOf, setOptions, isLoading: q.isLoading }
}

/** Abas com as visualizações ligadas. */
export function ViewTabs<Id extends string>({ options, enabled, value, onChange, label }: { options: ViewOption[]; enabled: Id[]; value: Id; onChange: (v: Id) => void; label: string }) {
  const ref = useSlidingPill<HTMLDivElement>(value)
  return (
    <div ref={ref} className="view-tabs has-pill" role="tablist" aria-label={label}>
      <span className="seg-pill" aria-hidden />
      {options
        .filter((o) => enabled.includes(o.id as Id))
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
export function ViewsMenu<Id extends ViewTypeId>({ pageLabel, options, enabled, onToggle }: { pageLabel: string; options: ViewOption<Id>[]; enabled: Id[]; onToggle: (id: Id) => void }) {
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
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
