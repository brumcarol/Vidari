export type FoodSearch = { item?: string; lista?: string }
/** ?item = a página de uma coisa da Biblioteca; ?lista = uma lista de compras aberta. */
export const validateFoodSearch = (s: Record<string, unknown>): FoodSearch => ({
  ...(typeof s.item === 'string' && /^[\w-]{1,40}$/.test(s.item) ? { item: s.item } : {}),
  ...(typeof s.lista === 'string' && /^[\w-]{1,40}$/.test(s.lista) ? { lista: s.lista } : {}),
})
