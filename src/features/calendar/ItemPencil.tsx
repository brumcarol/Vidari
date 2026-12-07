import type { CalendarItem } from '@/domain/calendar'
import type { ItemKind } from '../item/ItemRoute'
import { usePeek, type PeekKind } from '../item/peek'
import { EditPencil } from '../common/EditPencil'
import { ITEM_SLUG } from './ItemDialog'

/** O lápis de uma coisa do Calendário (compromisso, tarefa, rotina ou hábito): abre direto o editar dela. */
export function ItemPencil({ item, date, className }: { item: Pick<CalendarItem, 'kind' | 'id' | 'title'>; date?: string; className?: string }) {
  const open = usePeek((s) => s.open)
  return <EditPencil title={item.title} className={className} onClick={() => open({ tipo: ITEM_SLUG[item.kind] as ItemKind, id: item.id, data: date, edit: true })} />
}

/** O lápis de uma tarefa (Pendências e as visões de tarefas): abre direto o editar dela. */
export function TaskPencil({ task, date, className }: { task: { id: string; title: string }; date?: string | null; className?: string }) {
  const open = usePeek((s) => s.open)
  return <EditPencil title={task.title} className={className} onClick={() => open({ tipo: 'tarefa', id: task.id, data: date ?? undefined, edit: true })} />
}

/** O lápis de qualquer coisa que abre na paginazinha (tarefa da casa, meta, lugar, filme…). */
export function PeekPencil({ tipo, id, title, date, className }: { tipo: PeekKind; id: string; title: string; date?: string | null; className?: string }) {
  const open = usePeek((s) => s.open)
  return <EditPencil title={title} className={className} onClick={() => open({ tipo, id, data: date ?? undefined, edit: true })} />
}
