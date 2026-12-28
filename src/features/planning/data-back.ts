import { create } from 'zustand'

/** Para onde voltar quando ela sai de uma etapa para uma página. */
type Back = { search: Record<string, string>; label: string } | null
const KEY = 'vidari:planejamento-volta'
const read = (): Back => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Back
  } catch {
    return null
  }
}
export const usePlanBack = create<{ back: Back; set: (b: Back) => void }>((set) => ({
  back: read(),
  set: (back) => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(back))
    } catch {
      // sem armazenamento: a volta vale só até recarregar
    }
    set({ back })
  },
}))
