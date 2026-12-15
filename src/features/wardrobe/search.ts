/** Endereço do Guarda-roupa: a parte aberta (?parte=), a sub-aba (?aba=), a peça ou look aberto (?id=), a peça principal da combinação (?peca=) e o dia do calendário (?dia=). */
export const WARDROBE_PARTS = ['inicio', 'acervo', 'looks', 'calendario', 'favoritos', 'estatisticas', 'organizar'] as const
export type WardrobePart = (typeof WARDROBE_PARTS)[number]
export type WardrobeSearch = { parte?: WardrobePart; aba?: string; id?: string; dia?: string; peca?: string }
export const validateWardrobeSearch = (s: Record<string, unknown>): WardrobeSearch => {
  const out: WardrobeSearch = {}
  if (typeof s.parte === 'string' && (WARDROBE_PARTS as readonly string[]).includes(s.parte)) out.parte = s.parte as WardrobePart
  if (typeof s.aba === 'string' && s.aba.length <= 40) out.aba = s.aba
  if (typeof s.id === 'string' && s.id.length <= 80) out.id = s.id
  if (typeof s.peca === 'string' && s.peca.length <= 80) out.peca = s.peca
  if (typeof s.dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.dia)) out.dia = s.dia
  return out
}
export const WARDROBE_PATH = '/pilares/beleza/guarda-roupa'
