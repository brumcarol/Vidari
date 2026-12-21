import { useEffect, useMemo, useState } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { hourInBrasilia } from '@/lib/format'
import type { TokenValues } from '../tokens/definitions'
import { AUTO_KEYS, autoPalette, isNightHour, paletteChoices } from './auto-scheme'
import { PALETTE_KEYS, pickPalette } from '../tokens/presets'
import { planSave, resolveTokens } from './engine'
import { useAppearanceDraft } from './store'
import type { AppearanceLayer, Palette, SaveScope } from './types'

export function useAppearanceLayers() {
  const q = useCollection('appearance_layers')
  return { layers: (q.data ?? []) as AppearanceLayer[], isLoading: q.isLoading }
}

/** É noite agora no horário de Brasília? Confere a cada minuto. */
export function useIsNight(): boolean {
  const [night, setNight] = useState(() => isNightHour(hourInBrasilia()))
  useEffect(() => {
    const id = window.setInterval(() => setNight(isNightHour(hourInBrasilia())), 60_000)
    return () => window.clearInterval(id)
  }, [])
  return night
}

/** Paletas prontas + as dela, para o modo Automático. */
export function usePaletteChoices() {
  const mine = useCollection('palettes')
  const list = mine.data as Palette[] | undefined
  return useMemo(() => paletteChoices(list ?? []), [list])
}

/** Cores do modo Automático que valem agora (ou nada, se estiver desligado). */
export function useAutoPalette(layers: AppearanceLayer[]): TokenValues | undefined {
  const night = useIsNight()
  const choices = usePaletteChoices()
  const global = layers.find((l) => l.scope === 'global')?.tokens
  return useMemo(() => autoPalette(global ?? {}, night, choices), [global, night, choices])
}

/** Tokens finais para uma página (inclui o rascunho quando a prévia ao vivo está ligada). */
export function useResolvedTokens(pageKey: string | null): TokenValues {
  const { layers } = useAppearanceLayers()
  const { draft, livePreview } = useAppearanceDraft()
  const auto = useAutoPalette(layers)
  return useMemo(() => resolveTokens(layers, pageKey, livePreview ? draft : undefined, auto), [layers, pageKey, draft, livePreview, auto])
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

/**
 * O rascunho da Aparência comparado com o que está salvo, e o Salvar sem perguntas:
 * na aparência geral grava para o app todo; em “Página por página”, só na página (ou nas páginas) escolhida(s).
 */
export function useAppearanceDraftState() {
  const { layers } = useAppearanceLayers()
  const auto = useAutoPalette(layers)
  const draft = useAppearanceDraft((s) => s.draft)
  const draftPage = useAppearanceDraft((s) => s.draftPage)
  const draftExtra = useAppearanceDraft((s) => s.draftExtra)
  const draftPages = useMemo(() => (draftPage ? [draftPage, ...draftExtra] : []), [draftPage, draftExtra])
  const reset = useAppearanceDraft((s) => s.reset)
  const save = useSaveAppearance()
  const base = useMemo(() => resolveTokens(layers, draftPage, undefined, auto), [layers, draftPage, auto])
  const preview = useMemo(() => ({ ...base, ...draft }), [base, draft])
  const changes = useMemo(() => Object.fromEntries(Object.entries(draft).filter(([k, v]) => base[k] !== v)), [draft, base])
  const count = Object.keys(changes).length
  const commit = () => {
    if (!count) return
    // escolher cores fixas para o app todo desliga o modo Automático
    const fixed = auto && !draftPage && Object.keys(changes).some((k) => (PALETTE_KEYS as readonly string[]).includes(k))
    save(fixed ? { ...pickPalette(preview), ...changes, [AUTO_KEYS.on]: 'off' } : changes, draftPage ? { mode: 'pages', pages: draftPages } : { mode: 'global' }, 'keep')
    reset()
  }
  return { layers, auto, base, preview, changes, count, draftPage, draftPages, commit, reset }
}
