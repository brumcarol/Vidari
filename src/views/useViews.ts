import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { SavedView, ViewConfig, ViewTypeId } from './types'
import { emptyConfig } from './types'

/**
 * Visualizações salvas de uma página: criar, editar, reordenar e excluir
 * sem reconstruir a página. Excluir uma visualização nunca apaga dados.
 */
export function useViews(pageKey: string, defaults: Omit<SavedView, 'id' | 'createdAt' | 'updatedAt' | 'pageKey'>[] = []) {
  const q = useCollection('views')
  const insert = useInsert('views')
  const update = useUpdate('views')
  const remove = useRemove('views')
  const saved = (q.data ?? []).filter((v) => v.pageKey === pageKey).sort((a, b) => a.position - b.position)
  const views: SavedView[] = saved.length
    ? saved
    : defaults.map((d, i) => ({ ...d, pageKey, id: `default-${i}`, createdAt: '', updatedAt: '' }))
  return {
    views,
    isLoading: q.isLoading,
    create: (source: string, type: ViewTypeId, name: string, config: ViewConfig = emptyConfig()) =>
      insert.mutate({ pageKey, source, type, name, config, position: views.length }),
    rename: (id: string, name: string) => update.mutate({ id, patch: { name } }),
    configure: (id: string, config: ViewConfig) => update.mutate({ id, patch: { config } }),
    reorder: (ids: string[]) => ids.forEach((id, position) => update.mutate({ id, patch: { position } })),
    remove: (view: SavedView) => remove.mutate(view, 'Visualização excluída (os dados continuam intactos)'),
  }
}
