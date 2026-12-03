import type { ComponentType } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { ViewConfig, ViewTypeId } from './types'

/**
 * Registro de tipos de visualização. Para criar um tipo novo:
 * 1. crie o componente em src/views/<tipo>/
 * 2. chame registerViewType() em src/views/builtin.ts
 * Nenhuma página precisa ser reconstruída.
 */
export interface FieldDef {
  key: string
  label: string
  kind: 'text' | 'date' | 'time' | 'number' | 'pillar' | 'status' | 'boolean' | 'image'
}

export interface DataSourceDef<T = unknown> {
  id: string
  label: string
  fields: FieldDef[]
  /** campo usado como título dos itens */
  titleField: string
  _type?: T
}

export interface ViewRenderProps<T = Record<string, unknown>> {
  items: T[]
  source: DataSourceDef
  config: ViewConfig
  onOpenItem?: (item: T) => void
}

export interface ViewTypeDef {
  id: ViewTypeId
  label: string
  icon: LucideIcon
  /** quais fontes de dados conseguem ser exibidas por este tipo */
  supports: (source: DataSourceDef) => boolean
  component: ComponentType<ViewRenderProps>
}

const registry = new Map<ViewTypeId, ViewTypeDef>()

export function registerViewType(def: ViewTypeDef) {
  registry.set(def.id, def)
}
export function getViewType(id: ViewTypeId): ViewTypeDef | undefined {
  return registry.get(id)
}
export function viewTypesFor(source: DataSourceDef, allowed?: ViewTypeId[]): ViewTypeDef[] {
  return [...registry.values()].filter((v) => v.supports(source) && (!allowed || allowed.includes(v.id)))
}
