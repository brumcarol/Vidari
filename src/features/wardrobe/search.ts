/** Endereço do Guarda-roupa: a parte aberta (?parte=), a sub-aba (?aba=), a peça ou look aberto (?id=), a peça principal da combinação (?peca=), o dia do calendário (?dia=) e o Planejar look vindo de fora (?planejar=, ?lugar=). */
export const WARDROBE_PARTS = ['inicio', 'acervo', 'looks', 'calendario', 'favoritos', 'estatisticas', 'organizar'] as const
export type WardrobePart = (typeof WARDROBE_PARTS)[number]
export type WardrobeSearch = { parte?: WardrobePart; aba?: string; id?: string; dia?: string; peca?: string; planejar?: string; lugar?: string; usei?: string; look?: string }
export const validateWardrobeSearch = (s: Record<string, unknown>): WardrobeSearch => {
  const out: WardrobeSearch = {}
  if (typeof s.parte === 'string' && (WARDROBE_PARTS as readonly string[]).includes(s.parte)) out.parte = s.parte as WardrobePart
  if (typeof s.aba === 'string' && s.aba.length <= 40) out.aba = s.aba
  if (typeof s.id === 'string' && s.id.length <= 80) out.id = s.id
  // 22/12: abre o editor do look (o “Editar” da página do look)
  if (typeof s.look === 'string' && s.look.length <= 80) out.look = s.look
  if (typeof s.peca === 'string' && s.peca.length <= 80) out.peca = s.peca
  if (typeof s.dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.dia)) out.dia = s.dia
  // vindo de outra página (Explorar): abre o Planejar look já com o dia e para quê; ?lugar= liga o look ao lugar
  if (typeof s.planejar === 'string' && s.planejar.length <= 60) out.planejar = s.planejar
  if (typeof s.lugar === 'string' && s.lugar.length <= 80) out.lugar = s.lugar
  // vindo do “Fui!” do Explorar: abre o Registrar uso no dia
  if (typeof s.usei === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.usei)) out.usei = s.usei
  return out
}
export const WARDROBE_PATH = '/pilares/beleza/guarda-roupa'
