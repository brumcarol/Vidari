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
  saude: { key: 'saude', name: 'Saúde', icon: 'heart', path: '/pilares/saude' },
  beleza: { key: 'beleza', name: 'Beleza', icon: 'sparkles', path: '/pilares/beleza' },
}

export const pillarList = (): PillarDef[] => PILLAR_KEYS.map((k) => PILLARS[k])

/** Nome da variável CSS da cor do pilar. */
export const pillarVar = (key: PillarKey) => `var(--v-pillar-${key})`
/**
 * Cor de algo do Calendário que vem de uma página (tarefa, hábito, rotina).
 * Com pilar: a cor que ela escolheu no menu para a página do pilar (Beleza, Saúde…) e, sem escolha, a do pilar.
 * Sem pilar: a cor escolhida para a página de origem (Casa, Pendências…) e, sem escolha, a neutra (`--v-np`: a cinza-lavanda,
 * ou a neutra dos itens coloridos quando eles estão ligados).
 */
export const originColor = (pageKey: string | null, pillar: PillarKey | null | undefined) =>
  pillar ? `var(--v-page-${pillar}, ${pillarVar(pillar)})` : pageKey ? `var(--v-page-${pageKey}, var(--v-np))` : 'var(--v-no-pillar)'
export const isPillarKey = (v: unknown): v is PillarKey => PILLAR_KEYS.includes(v as PillarKey)
