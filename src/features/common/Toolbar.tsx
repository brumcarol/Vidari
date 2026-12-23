import { Heart } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { ViewTypeId } from '@/views/types'
import { cn } from '@/lib/cn'
import { catalogOptions } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from './PageViews'

/**
 * A barra padrão das páginas (15/12):
 * linha 1 = abas de visualização com ícone + olho + botão principal;
 * linha 2 = chips com contagem (o escolhido em roxo) + busca à direita;
 * linha 3 = filtros em pílula com ⌄ (data, etiqueta, ordem), todos da mesma altura.
 */

/** As visualizações próprias de uma página: as abas e o olho (que liga e desliga cada uma). */
export function useOwnViews<Id extends ViewTypeId>(pageKey: string, pageLabel: string, ids: readonly Id[], opts: { oldKey?: string; labels?: Partial<Record<Id, string>>; hints?: Partial<Record<Id, string>>; defaults?: Id[] } = {}) {
  const [options] = useState(() => catalogOptions(ids, opts.hints ?? {}, opts.labels ?? {}))
  const views = usePageViews(pageKey, pageKey, options, opts.defaults ?? [...ids], opts.oldKey)
  const [picked, setPicked] = useState<Id | null>(null)
  const view: Id = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? ids[0]!)
  const tabs = <ViewTabs label={`Visualização: ${pageLabel}`} options={options} enabled={views.enabled} value={view} onChange={setPicked} />
  const menu = <ViewsMenu pageLabel={pageLabel} options={options} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
  return { view, setView: setPicked, tabs, menu, enabled: views.enabled }
}

/** Linha 1: abas à esquerda; olho e botões à direita. */
export function ToolbarTop({ tabs, children }: { tabs?: ReactNode; children?: ReactNode }) {
  return (
    <div className="page-toolbar">
      {tabs}
      <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

export type CountOption<V extends string> = { value: V; label: string; n?: number; color?: string | null }

/** Linha 2: chips com contagem; o escolhido fica roxo. */
/** Favoritos é sempre só o coração, sem a palavra (23/12, a pedido dela). */
const isFav = (label: string) => /^(♥ )?Favorit[oa]s$/.test(label)

export function CountChips<V extends string>({ label, value, options, onChange, className }: { label: string; value: V; options: CountOption<V>[]; onChange: (v: V) => void; className?: string }) {
  return (
    <div className={cn('count-chips', className)} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className="chip count-chip" aria-pressed={value === o.value} aria-label={isFav(o.label) ? `Só os favoritos${o.n === undefined ? '' : `: ${o.n}`}` : undefined} title={isFav(o.label) ? 'Só os favoritos' : undefined} onClick={() => onChange(o.value)}>
          {o.color && <i className="room-dot" style={{ background: o.color }} aria-hidden />}
          {isFav(o.label) ? <Heart aria-hidden className="h-4 w-4" fill={value === o.value ? 'currentColor' : 'none'} /> : o.label}
          {o.n !== undefined && <span className="count-chip-n">{o.n}</span>}
        </button>
      ))}
    </div>
  )
}

/** Linha 3: um filtro em pílula (“Ordem: acaba antes ⌄”). A primeira opção é a de “todos”, se houver. */
export function PillSelect<V extends string>({ label, value, options, onChange, neutral }: { label: string; value: V; options: { value: V; label: string }[]; onChange: (v: V) => void; /** o valor que não filtra nada (fica sem destaque) */ neutral?: V }) {
  return (
    <label className={cn('filter-pill', neutral !== undefined && value !== neutral && 'is-on')}>
      <span className="filter-pill-label">{label}:</span>
      <select value={value} onChange={(e) => onChange(e.target.value as V)} aria-label={label}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Linha 2 ou 3 (as duas são iguais por fora): os filtros à esquerda e o que vier por último à direita. */
export function ToolbarRow({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <div className="filter-bar toolbar-row" role={label ? 'group' : undefined} aria-label={label}>
      {children}
    </div>
  )
}
