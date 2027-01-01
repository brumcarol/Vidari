import { useState } from 'react'
import { Luggage } from 'lucide-react'
import { useCollection, useInsert, useRemove } from '@/data/hooks'
import { useToggleTaskOn } from '@/domain/calendar-hooks'
import type { Task, Trip } from '@/domain/entities'
import { PREP, PREP_BAG, prepDue, prepOf } from '@/domain/trip-prep'
import { dateShort } from '@/lib/format'
import { AddRow, CheckBox, PencilBtn, XBtn } from '../central/kit'
import { TaskDialog } from '../pending/TaskDialog'

const EMPTY: never[] = []
export const usePrep = (tripId: string) => prepOf(tripId, useCollection('entity_links').data ?? EMPTY, useCollection('tasks').data ?? EMPTY)

/** Antes de viajar (01/01): cada linha é uma pendência de verdade; marcar aqui marca lá, e o contrário. */
export function PrepBlock({ t, today }: { t: Trip; today: string }) {
  const list = usePrep(t.id)
  const insert = useInsert('tasks')
  const link = useInsert('entity_links')
  const remove = useRemove('tasks')
  const toggle = useToggleTaskOn()
  const [editing, setEditing] = useState<Task | null>(null)
  const left = t.bag.filter((x) => !x.done).length
  const add = (title: string, relation = PREP) => {
    const id = insert.mutate({ title, area: 'pendencias', status: 'pendente', dueDate: prepDue(t, today), position: Date.now() })
    link.mutate({ fromType: 'tarefa', fromId: id, toType: 'viagem', toId: t.id, relation, note: null })
  }
  return (
    <section className="mb-6" aria-label="Antes de viajar">
      <h3 className="ce-h">Antes de viajar</h3>
      <p className="ce-sm">O que falta preparar. Aparece também nas suas Pendências{t.startsOn && t.startsOn >= today ? ', com prazo até a véspera' : ''}.</p>
      {list.length > 0 && (
        <ul className="ce-li" aria-label="Falta preparar">
          {list.map(({ task, bag }) => {
            const done = task.status === 'concluido'
            return (
              <li key={task.id}>
                <CheckBox on={done} label={task.title} onChange={(v) => toggle(task, task.dueDate ?? today, v)} />
                <span className={done ? 'ce-t is-done' : 'ce-t'}>
                  {task.title}
                  {!done && <small>{[task.dueDate ? `até ${dateShort(task.dueDate, today)}` : null, bag && left ? `${left === 1 ? 'falta 1 coisa' : `faltam ${left} coisas`} na mala` : null].filter(Boolean).join(' · ')}</small>}
                </span>
                <PencilBtn label={`Editar ${task.title}`} onClick={() => setEditing(task)} />
                <XBtn label={`Tirar: ${task.title}`} onClick={() => remove.mutate(task, 'Pendência excluída')} />
              </li>
            )
          })}
        </ul>
      )}
      <AddRow label="O que falta preparar" onAdd={(x) => add(x)} />
      {!list.some((x) => x.bag) && (
        <button type="button" className="ce-b mt-3" onClick={() => add(`Arrumar a mala: ${t.name}`, PREP_BAG)}>
          <Luggage aria-hidden /> Arrumar a mala
        </button>
      )}
      <TaskDialog task={editing} draft={null} onOpenChange={(o) => !o && setEditing(null)} />
    </section>
  )
}
