import type { ReactNode } from 'react'
import { usePreference } from '../prefs/usePreference'
import { NotionTable, type NCol, type NotionSettings } from '../common/NotionTable'

/** Por onde dá para agrupar, filtrar e ordenar: nome da coluna e o valor (vazio vira “Sem …”). */
export type Facts<T> = { label: string; of: (x: T) => string | number | null | undefined }[]

/**
 * Agrupar, Filtrar e Ordenar em cima de cartões e listas próprios de uma página (27/12), com os mesmos botões das tabelas.
 * `id` guarda a escolha de cada página; o desenho continua sendo o da página (`children`).
 */
export function GroupList<T>({ id, items, name, facts, rowKey, count, group, children }: { id: string; /** já vem agrupada por esta ficha */ group?: string; items: T[]; name: (x: T) => string; facts: Facts<T>; rowKey: (x: T) => string; count: [string, string]; children: (list: T[]) => ReactNode }) {
  const pref = usePreference<{ s: NotionSettings }>(`agrupar:${id}`, { s: {} })
  const columns: NCol<T>[] = [
    { key: 'name', label: 'Nome', fixed: true, sort: (x) => name(x).toLocaleLowerCase('pt-BR'), cell: name },
    ...facts.map(({ label, of }): NCol<T> => {
      const by = (x: T) => {
        const v = of(x)
        return v === null || v === undefined || v === '' ? { key: '—', label: `Sem ${label.toLowerCase()}`, order: 1 } : { key: String(v), label: String(v) }
      }
      return { key: label, label, sort: (x) => of(x) ?? '', group: by, filter: by, cell: (x) => of(x) ?? '—' }
    }),
  ]
  return <NotionTable layout="cards" label="Cartões" rows={items} columns={columns} rowKey={rowKey} searchText={name} countLabel={(n) => `${n} ${count[n === 1 ? 0 : 1]}`} defaults={group ? { group } : undefined} stored={pref.value.s} onStore={(s) => pref.save({ s })} renderCards={children} />
}
