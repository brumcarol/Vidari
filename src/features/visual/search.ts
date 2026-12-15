/** Endereço da Identidade Visual: a parte aberta (?parte=), a sub-aba (?aba=) e um item (?id=). */
export const VISUAL_PARTS = ['inicio', 'jornada', 'sobre', 'biblioteca', 'laboratorio', 'estilo', 'arquivo', 'paineis', 'evolucao'] as const
export type VisualPart = (typeof VISUAL_PARTS)[number]
export type VisualSearch = { parte?: VisualPart; aba?: string; id?: string }
export const validateVisualSearch = (s: Record<string, unknown>): VisualSearch => {
  const out: VisualSearch = {}
  if (typeof s.parte === 'string' && (VISUAL_PARTS as readonly string[]).includes(s.parte)) out.parte = s.parte as VisualPart
  if (typeof s.aba === 'string' && s.aba.length <= 40) out.aba = s.aba
  if (typeof s.id === 'string' && s.id.length <= 80) out.id = s.id
  return out
}
export const VISUAL_PATH = '/pilares/beleza/identidade-visual'
