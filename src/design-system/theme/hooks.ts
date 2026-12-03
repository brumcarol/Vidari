import { useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useCollection } from '@/data/hooks'
import { getAdapter } from '@/data'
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

export function useSaveAppearance() {
  const qc = useQueryClient()
  const { layers } = useAppearanceLayers()
  return async (changes: TokenValues, scope: SaveScope, onConflict: 'keep' | 'replace') => {
    const writes = planSave(layers, changes, scope, onConflict)
    const db = getAdapter()
    for (const w of writes) {
      const existing = layers.find((l) => l.scope === w.scope && l.pageKey === w.pageKey)
      if (existing) await db.update('appearance_layers', existing.id, { tokens: w.tokens })
      else await db.insert('appearance_layers', { scope: w.scope, pageKey: w.pageKey, tokens: w.tokens })
    }
    await qc.invalidateQueries({ queryKey: ['appearance_layers'] })
  }
}

/** Remove personalizações: global inteira ou de uma página. */
export function useResetAppearance() {
  const qc = useQueryClient()
  const { layers } = useAppearanceLayers()
  return async (target: { scope: 'global' } | { scope: 'page'; pageKey: string }) => {
    const layer = layers.find((l) =>
      target.scope === 'global' ? l.scope === 'global' : l.scope === 'page' && l.pageKey === target.pageKey,
    )
    if (layer) await getAdapter().update('appearance_layers', layer.id, { tokens: {} })
    await qc.invalidateQueries({ queryKey: ['appearance_layers'] })
  }
}
