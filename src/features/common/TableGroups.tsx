import { useMemo, useState, type ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { ChevronDown, LayoutList } from 'lucide-react'
import { cn } from '@/lib/cn'

/**
 * Agrupar por coluna (D204): o mesmo jeito em todas as tabelas do VIDARI.
 * A tabela Notion (NotionTable) já agrupa; as tabelas próprias (Finanças, Poemas, Médicos, Produtos, Estudos…)
 * usam este hook + o botão “Agrupar” + a linha do grupo. Os filtros, a busca e a ordem da tabela continuam valendo:
 * o agrupamento só reparte as linhas que já estão na tela.
 */
export interface GroupOpt<T> {
  key: string
  label: string
  /** o valor do grupo da linha (vazio vira “Sem …”); `order` decide a ordem dos grupos */
  get: (row: T) => string | null | undefined | { key: string; label: string; order?: number }
}

export interface RowGroup<T> {
  key: string
  label: string
  rows: T[]
}

/** Reparte as linhas pelos valores de uma coluna, mantendo a ordem das linhas dentro de cada grupo. */
export function groupRows<T>(rows: T[], opt: GroupOpt<T> | undefined): RowGroup<T>[] {
  if (!opt) return [{ key: '', label: '', rows }]
  const map = new Map<string, RowGroup<T> & { order: number }>()
  for (const r of rows) {
    const v = opt.get(r)
    const g = typeof v === 'object' && v ? v : { key: v || '—', label: v || `Sem ${opt.label.toLowerCase()}`, order: v ? 0 : 1 }
    if (!map.has(g.key)) map.set(g.key, { key: g.key, label: g.label, order: g.order ?? 0, rows: [] })
    map.get(g.key)!.rows.push(r)
  }
  return [...map.values()].sort((a, b) => a.order - b.order || a.label.localeCompare(b.label, 'pt-BR', { numeric: true })).map(({ key, label, rows }) => ({ key, label, rows }))
}

const storeKey = (id: string) => `vidari:agrupar:${id}`
const readStored = (id: string) => {
  try {
    return localStorage.getItem(storeKey(id))
  } catch {
    return null
  }
}

export function useTableGroups<T>(id: string, rows: T[], opts: GroupOpt<T>[]) {
  const [by, setByState] = useState<string | null>(() => readStored(id))
  const [closed, setClosed] = useState<Set<string>>(new Set())
  const opt = opts.find((o) => o.key === by)
  const groups = useMemo(() => groupRows(rows, opt), [rows, opt])
  const setBy = (key: string | null) => {
    setByState(key)
    setClosed(new Set())
    try {
      if (key) localStorage.setItem(storeKey(id), key)
      else localStorage.removeItem(storeKey(id))
    } catch {
      /* sem espaço: vale só agora */
    }
  }
  return {
    opts,
    by: opt?.key ?? null,
    label: opt?.label ?? null,
    setBy,
    groups,
    grouped: !!opt,
    isOpen: (k: string) => !closed.has(k),
    toggle: (k: string) => setClosed((x) => (x.has(k) ? new Set([...x].filter((y) => y !== k)) : new Set(x).add(k))),
    openAll: () => setClosed(new Set()),
    closeAll: () => setClosed(new Set(groups.map((g) => g.key))),
  }
}
export type TableGroups<T> = ReturnType<typeof useTableGroups<T>>

/** O botão “Agrupar” (o mesmo visual da barra da tabela Notion). */
export function GroupByMenu<T>({ g, className }: { g: TableGroups<T>; className?: string }) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className={cn('nt-tool', g.grouped && 'is-on', className)}>
          <LayoutList aria-hidden /> {g.label ? `Agrupar: ${g.label.toLowerCase()}` : 'Agrupar'}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="chip-menu" aria-label="Agrupar" align="start" sideOffset={6} collisionPadding={12}>
          <p className="chip-menu-title">Agrupar</p>
          <button type="button" role="menuitemradio" aria-checked={!g.grouped} onClick={() => g.setBy(null)}>
            Sem agrupar
            {!g.grouped && <span aria-hidden>✓</span>}
          </button>
          {g.opts.map((o) => (
            <button key={o.key} type="button" role="menuitemradio" aria-checked={g.by === o.key} onClick={() => g.setBy(o.key)}>
              {o.label}
              {g.by === o.key && <span aria-hidden>✓</span>}
            </button>
          ))}
          {g.grouped && g.groups.length > 1 && <GroupAllToggle g={g} />}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

/** Abrir ou recolher todos os grupos de uma vez. */
export function GroupAllToggle<T>({ g }: { g: { groups: { key: string }[]; isOpen: (k: string) => boolean; openAll: () => void; closeAll: () => void } & Partial<Pick<TableGroups<T>, 'by'>> }) {
  const anyOpen = g.groups.some((x) => g.isOpen(x.key))
  return (
    <button type="button" className="btn btn-secondary btn-sm mt-1" onClick={anyOpen ? g.closeAll : g.openAll}>
      {anyOpen ? 'Recolher todos os grupos' : 'Abrir todos os grupos'}
    </button>
  )
}

/** A linha do título do grupo, com a setinha e a quantidade. */
export function GroupRow({ label, count, open, onToggle, span, extra }: { label: string; count: number; open: boolean; onToggle: () => void; span: number; extra?: ReactNode }) {
  return (
    <tr className="nt-group">
      <th colSpan={span} scope="colgroup">
        <button type="button" aria-expanded={open} onClick={onToggle}>
          <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', !open && '-rotate-90')} aria-hidden />
          {label} <span className="nt-count">{count}</span>
        </button>
        {extra}
      </th>
    </tr>
  )
}

/** As linhas da tabela já repartidas: um <tbody> por grupo, com a linha do título quando agrupada. */
export function GroupedBodies<T>({ g, span, render }: { g: TableGroups<T>; span: number; render: (row: T) => ReactNode }) {
  return (
    <>
      {g.groups.map((gr) => (
        <tbody key={gr.key || 'all'} aria-label={g.grouped ? gr.label : undefined}>
          {g.grouped && <GroupRow label={gr.label} count={gr.rows.length} open={g.isOpen(gr.key)} onToggle={() => g.toggle(gr.key)} span={span} />}
          {(!g.grouped || g.isOpen(gr.key)) && gr.rows.map(render)}
        </tbody>
      ))}
    </>
  )
}

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
/** Grupo pelo mês de uma data (os mais recentes primeiro). */
export function monthGroup(iso: string | null | undefined): { key: string; label: string; order: number } | null {
  if (!iso || iso.length < 7) return null
  const [y, m] = [Number(iso.slice(0, 4)), Number(iso.slice(5, 7))]
  return { key: iso.slice(0, 7), label: `${MONTHS[m - 1] ?? ''} de ${y}`, order: -(y * 12 + m) }
}
