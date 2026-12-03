import { useMemo } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import type { TokenValues } from '../tokens/definitions'
import { planSave, resolveTokens } from './engine'
import { useAppearanceDraft } from './store'
import type { AppearanceLayer, SaveScope } from './types'

export function useAppearanceLayers() {
  const q = useCollection('appearance_layers')
  return { layers: (q.data ?? []) as AppearanceLayer[], isLoading: q.isLoading }
}

/** Tokens finais para uma página (inclui o rascunho quando a prévia ao vivo está ligada). */
export function useResolvedTokens(pageKey: string | null): TokenValues {
  const { layers } = useAppearanceLayers()
  const { draft, livePreview } = useAppearanceDraft()
  return useMemo(() => resolveTokens(layers, pageKey, livePreview ? draft : undefined), [layers, pageKey, draft, livePreview])
}

/** Aplica a aparência escolhida. A gravação segue pela fila (salvamento automático). */
export function useSaveAppearance() {
  const { layers } = useAppearanceLayers()
  const insert = useInsert('appearance_layers')
  const update = useUpdate('appearance_layers')
  return (changes: TokenValues, scope: SaveScope, onConflict: 'keep' | 'replace') => {
    for (const w of planSave(layers, changes, scope, onConflict)) {
      const existing = layers.find((l) => l.scope === w.scope && l.pageKey === w.pageKey)
      if (existing) update.mutate({ id: existing.id, patch: { tokens: w.tokens } })
      else insert.mutate({ scope: w.scope, pageKey: w.pageKey, tokens: w.tokens })
    }
  }
}

/** Remove personalizações: global inteira ou de uma página. */
export function useResetAppearance() {
  const { layers } = useAppearanceLayers()
  const update = useUpdate('appearance_layers')
  return (target: { scope: 'global' } | { scope: 'page'; pageKey: string }) => {
    const layer = layers.find((l) =>
      target.scope === 'global' ? l.scope === 'global' : l.scope === 'page' && l.pageKey === target.pageKey,
    )
    if (layer) update.mutate({ id: layer.id, patch: { tokens: {} } })
  }
}
