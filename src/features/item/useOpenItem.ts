import { useNavigate } from '@tanstack/react-router'
import type { ItemKind } from './ItemRoute'
import { usePeek, type PeekKind } from './peek'

/** Tocar numa coisa: abre a paginazinha dela (com “Abrir página ›” para a página grande). */
export function useOpenItem() {
  const open = usePeek((s) => s.open)
  return (tipo: ItemKind, id: string, data?: string) => open({ tipo, id, data })
}

/** O lápis de uma coisa: abre direto a janela de editar dela (a mesma do “Editar” da paginazinha). */
export function useEditItem() {
  const open = usePeek((s) => s.open)
  return (tipo: PeekKind, id: string, data?: string) => open({ tipo, id, data, edit: true })
}

/** Vai direto para a página grande (em /ver/<tipo>/<id>). */
export function useOpenFullItem() {
  const navigate = useNavigate()
  return (tipo: ItemKind, id: string, data?: string) => navigate({ to: '/ver/$tipo/$id', params: { tipo, id }, search: data ? { data } : {} } as never)
}
