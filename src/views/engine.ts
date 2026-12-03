import type { FilterRule, SortRule, ViewConfig } from './types'

/** Funções puras: aplicam a configuração da visualização sem alterar os dados originais. */
type Item = Record<string, unknown>

function matches(item: Item, rule: FilterRule): boolean {
  const v = item[rule.field]
  switch (rule.op) {
    case 'eq':
      return v === rule.value
    case 'neq':
      return v !== rule.value
    case 'in':
      return Array.isArray(rule.value) && rule.value.includes(v)
    case 'contains':
      return String(v ?? '').toLocaleLowerCase('pt-BR').includes(String(rule.value ?? '').toLocaleLowerCase('pt-BR'))
    case 'empty':
      return v === null || v === undefined || v === ''
    case 'notEmpty':
      return !(v === null || v === undefined || v === '')
    case 'before':
      return v != null && String(v) < String(rule.value)
    case 'after':
      return v != null && String(v) > String(rule.value)
  }
}

export function applyFilters<T extends object>(items: T[], config: Pick<ViewConfig, 'filters' | 'match'>): T[] {
  if (!config.filters.length) return items
  return items.filter((it) =>
    config.match === 'any'
      ? config.filters.some((r) => matches(it as Item, r))
      : config.filters.every((r) => matches(it as Item, r)),
  )
}

const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' })

export function applySorts<T extends object>(items: T[], sorts: SortRule[]): T[] {
  if (!sorts.length) return items
  return [...items].sort((a, b) => {
    for (const s of sorts) {
      const av = (a as Item)[s.field]
      const bv = (b as Item)[s.field]
      if (av == null && bv == null) continue
      if (av == null) return 1 // vazios sempre no fim
      if (bv == null) return -1
      const cmp = typeof av === 'number' && typeof bv === 'number' ? av - bv : collator.compare(String(av), String(bv))
      if (cmp !== 0) return s.dir === 'asc' ? cmp : -cmp
    }
    return 0
  })
}

export function applyGrouping<T extends object>(items: T[], groupBy?: string | null): { key: string; items: T[] }[] {
  if (!groupBy) return [{ key: '', items }]
  const map = new Map<string, T[]>()
  for (const it of items) {
    const k = String((it as Item)[groupBy] ?? '')
    if (!map.has(k)) map.set(k, [])
    map.get(k)!.push(it)
  }
  return [...map.entries()].map(([key, list]) => ({ key, items: list }))
}

export function runView<T extends object>(items: T[], config: ViewConfig) {
  return applyGrouping(applySorts(applyFilters(items, config), config.sorts), config.groupBy)
}
