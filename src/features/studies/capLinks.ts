import { createContext } from 'react'

/** Nos livros de Espiritualidade as cápsulas abrem páginas (29/12). Fora deles não há nada aqui e a cápsula segue como antes. */
export type CapLinks = {
  /** a página que a cápsula abre: a escolhida (`to`) ou a de mesmo nome */
  resolve: (label: string, group?: string, to?: string) => { id: string; title: string } | null
  open: (id: string) => void
  /** as páginas para ligar, com o lugar de cada uma */
  search: (q: string) => { id: string; title: string; sub: string }[]
}
export const CapLinksContext = createContext<CapLinks | null>(null)
