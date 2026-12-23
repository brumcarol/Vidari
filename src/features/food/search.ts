export type FoodSearch = { item?: string; lista?: string; vez?: string }
/** ?vez = a avaliação de uma das vezes que fez a receita. ?item = a página de uma coisa da Biblioteca; ?lista = uma lista de compras aberta. */
export const validateFoodSearch = (s: Record<string, unknown>): FoodSearch => ({
  ...(typeof s.item === 'string' && /^[\w-]{1,40}$/.test(s.item) ? { item: s.item } : {}),
  ...(typeof s.vez === 'string' && /^[\w-]{1,40}$/.test(s.vez) ? { vez: s.vez } : {}),
  ...(typeof s.lista === 'string' && /^[\w-]{1,40}$/.test(s.lista) ? { lista: s.lista } : {}),
})
