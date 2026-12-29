import type { ReactNode } from 'react'
import { Icon } from '@/design-system/icons/Icon'
import { useCollection } from '@/data/hooks'

/** O ícone de cada tarefa da casa (29/12): um da biblioteca do app ou uma imagem dela (`img:<id>`, também GIF), numa preferência só. */
export const TASK_ICONS = 'casa-icones'

/** Só lê: `iconOf(id)` devolve o desenho escolhido, ou nada quando ela não escolheu. */
export function useTaskIcons() {
  const data = (useCollection('preferences').data ?? []).find((p) => p.key === TASK_ICONS && !p.deletedAt)?.data as Record<string, unknown> | undefined
  return (id: string | null | undefined): ReactNode => {
    const v = id ? data?.[id] : null
    return typeof v === 'string' && v ? <Icon name={v} /> : null
  }
}
