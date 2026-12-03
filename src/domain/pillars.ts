/**
 * Os pilares da vida. As chaves são permanentes e usadas no banco.
 * As CORES não ficam aqui: são tokens de aparência (grupo "pilares"),
 * separados da paleta geral, para que possam ser personalizados sem
 * serem afetados por trocas de paleta.
 */
export const PILLAR_KEYS = ['financas', 'estudos', 'espiritualidade', 'saude', 'beleza'] as const
export type PillarKey = (typeof PILLAR_KEYS)[number]

export interface PillarDef {
  key: PillarKey
  name: string
  icon: string // nome do ícone (ver design-system/icons)
  path: string
}

export const PILLARS: Record<PillarKey, PillarDef> = {
  financas: { key: 'financas', name: 'Finanças', icon: 'wallet', path: '/pilares/financas' },
  estudos: { key: 'estudos', name: 'Estudos', icon: 'book-open', path: '/pilares/estudos' },
  espiritualidade: { key: 'espiritualidade', name: 'Espiritualidade', icon: 'moon-star', path: '/pilares/espiritualidade' },
  saude: { key: 'saude', name: 'Saúde', icon: 'heart-pulse', path: '/pilares/saude' },
  beleza: { key: 'beleza', name: 'Beleza', icon: 'sparkles', path: '/pilares/beleza' },
}

export const pillarList = (): PillarDef[] => PILLAR_KEYS.map((k) => PILLARS[k])

/** Nome da variável CSS da cor do pilar. */
export const pillarVar = (key: PillarKey) => `var(--v-pillar-${key})`
