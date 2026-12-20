import { createContext } from 'react'

/** A busca da página de Avaliações, para as partes de cima (ex.: Itens e produtos) usarem a mesma barra (20/12). */
export const ReviewsSearchCtx = createContext<string | null>(null)
