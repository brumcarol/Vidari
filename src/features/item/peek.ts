import { createContext, useContext } from 'react'
import { create } from 'zustand'
import type { ItemKind } from './ItemRoute'

/** O que a paginazinha pode mostrar: as coisas de /ver/<tipo>/<id> e filmes/séries, livros e hobbies. */
export type PeekKind = ItemKind | 'titulo' | 'livro' | 'hobby' | 'leitura'
/** `edit`: veio do lápis; abre direto a janela de editar (a paginazinha fica por trás, escondida). */
/** `como`: força um jeito de abrir (ex.: o botão “Lateral” da paginazinha); sem ele, vale o “Ao tocar, abrir:” da página. */
export type PeekTarget = { tipo: PeekKind; id: string; data?: string; aba?: string; edit?: boolean; como?: 'mini' | 'lateral' | 'grande' }

/** A paginazinha: tocar em qualquer coisa abre ela primeiro; dentro, “Abrir página ›” leva para a página grande. */
export const usePeek = create<{ target: PeekTarget | null; open: (t: PeekTarget) => void; close: () => void }>((set) => ({
  target: null,
  open: (target) => set({ target }),
  close: () => set({ target: null }),
}))

/** Verdadeiro dentro da paginazinha (o topo da página fica compacto e o resto some). */
export const PeekContext = createContext(false)
export const useInPeek = () => useContext(PeekContext)
/** Verdadeiro dentro da página lateral: o topo usa o mesmo bloco da paginazinha (padrão único, 22/12) e o resto da página aparece. */
export const SideContext = createContext(false)
export const useInSide = () => useContext(SideContext)
