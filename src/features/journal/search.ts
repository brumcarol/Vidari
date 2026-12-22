/** Os endereços do Diário (leves: o roteador lê antes de carregar a página). */
export const isISODay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

export type DaySearch = { d?: string; aba?: 'dia' | 'emocional' | 'paginas'; pg?: string }
export function validateDaySearch(s: Record<string, unknown>): DaySearch {
  return {
    ...(isISODay(s.d) ? { d: s.d } : {}),
    ...(s.aba === 'emocional' || s.aba === 'paginas' || s.aba === 'dia' ? { aba: s.aba } : {}),
    ...(typeof s.pg === 'string' && s.pg.length <= 40 ? { pg: s.pg } : {}),
  }
}
export const validateNotebookSearch = (s: Record<string, unknown>): { d?: string } => (isISODay(s.d) ? { d: s.d } : {})
