import { useNavigate } from '@tanstack/react-router'
import type { ItemKind } from './ItemRoute'

/** Abre a página completa de uma coisa (no lugar da página atual, com “← Voltar”). */
export function useOpenItem() {
  const navigate = useNavigate()
  return (tipo: ItemKind, id: string, data?: string) => navigate({ to: '/ver/$tipo/$id', params: { tipo, id }, search: data ? { data } : {} } as never)
}
