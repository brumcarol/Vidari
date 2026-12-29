import { useMemo } from 'react'
import type { PageDef } from '@/config/navigation'
import { pillarVar } from '@/domain/pillars'
import { hasIcon } from '../icons/Icon'
import type { TokenValues } from '../tokens/definitions'
import { useAppearanceLayers, useSaveAppearance } from './hooks'

/**
 * Enfeites por página (ícone e ornamentos).
 * Ficam na camada global de aparência e valem na hora (sem "Aplicar…").
 */
export const DECOR = {
  icon: (pageKey: string) => `icon.${pageKey}`,
  headerOrnament: (pageKey: string) => `ornament.header.${pageKey}`,
  emptyOrnament: (pageKey: string) => `ornament.empty.${pageKey}`,
  /** cor da página: destaque no menu quando ela está aberta e cor do ícone */
  color: (pageKey: string) => `color.page.${pageKey}`,
  /** foto do cartão da página nos atalhos das subpáginas (estilo Polaroid) */
  photo: (pageKey: string) => `photo.page.${pageKey}`,
  /** enfeite do menu, abaixo do nome VIDARI */
  menuOrnament: 'ornament.menu',
  /** fundo do topo das páginas (antes era sempre a constelação) */
  headerBackdrop: 'ornament.backdrop',
} as const

const HEX = /^#[0-9a-f]{6}$/i
/** Cor escolhida para a página, se houver. */
export const chosenPageColor = (page: Pick<PageDef, 'key'>, tokens: TokenValues): string | null => {
  const v = tokens[DECOR.color(page.key)]
  return typeof v === 'string' && HEX.test(v) ? v : null
}
/** Cor do ícone: a escolhida para a página, ou a padrão (pilar ou cor principal). */
export const pageIconColor = (page: Pick<PageDef, 'key' | 'pillar' | 'color'>, tokens: TokenValues) => chosenPageColor(page, tokens) ?? page.color ?? pageColor(page)

/** Cor do ícone duotom: a do pilar nas páginas de pilar; malva (cor principal da paleta) nas outras. */
export const pageColor = (page: Pick<PageDef, 'pillar'>) => (page.pillar ? pillarVar(page.pillar) : 'var(--v-brand)')

export function useGlobalTokens(): TokenValues {
  const { layers } = useAppearanceLayers()
  const global = layers.find((l) => l.scope === 'global')?.tokens
  return useMemo(() => global ?? {}, [global])
}

/** Ícone escolhido para a página (ou o padrão do menu). */
export function iconOf(page: Pick<PageDef, 'key' | 'icon'>, tokens: TokenValues): string {
  const chosen = tokens[DECOR.icon(page.key)]
  return chosen && hasIcon(chosen) ? chosen : page.icon
}

export function usePageIcon() {
  const tokens = useGlobalTokens()
  return (page: Pick<PageDef, 'key' | 'icon'>) => iconOf(page, tokens)
}

/** Grava enfeites direto na camada global. Valor vazio ('') = volta ao padrão. */
export function useSaveDecor() {
  const save = useSaveAppearance()
  return (changes: TokenValues) => save(changes, { mode: 'global' }, 'keep')
}
