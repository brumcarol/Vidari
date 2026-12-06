import { useEffect, useMemo } from 'react'
import { usePeek } from '../item/peek'
import type { ItemKind } from '../item/ItemRoute'
import type { CalendarItemKind } from '@/domain/calendar'
import { useCalendarData } from '@/domain/calendar-hooks'
import { useCollection } from '@/data/hooks'
import { durationLabel, leafKeys, routineMinutes, stepTree, toggleStep } from '@/domain/mini-routines'
import { useToggleRoutine } from '@/domain/day'
import { todayISO } from '@/lib/format'
import { StepsChecklist } from '../routine/StepsChecklist'

export type ItemTarget = { kind: CalendarItemKind; id: string; date: string }

export const ITEM_SLUG: Record<CalendarItemKind, string> = { event: 'compromisso', task: 'tarefa', routine: 'atividade', habit: 'habito' }

/**
 * Tocar num item do Calendário (compromisso, tarefa, rotina ou hábito) abre a paginazinha dele;
 * dentro dela, “Abrir página ›” leva para /ver/<tipo>/<id>?data=<dia>. Quem chamava continua igual.
 */
export function ItemDialog({ target, onClose }: { target: ItemTarget | null; onClose: () => void; onOpenDay?: (date: string) => void }) {
  const open = usePeek((s) => s.open)
  useEffect(() => {
    if (!target) return
    open({ tipo: ITEM_SLUG[target.kind] as ItemKind, id: target.id, data: target.date })
    onClose()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])
  return null
}

/** Passos da atividade da rotina naquele dia, com check em cada um. */
export function RoutineSteps({ blockId, date }: { blockId: string; date: string }) {
  const { data } = useCalendarData()
  const minis = useCollection('mini_routines').data
  const toggle = useToggleRoutine()
  const block = data.routine.find((b) => b.id === blockId)
  const nodes = useMemo(() => stepTree(block?.steps, minis ?? []), [block?.steps, minis])
  if (!block || !nodes.length) return null
  const log = data.routineLogs.find((l) => l.routineBlockId === blockId && l.date === date)
  const done = new Set(log?.done ? leafKeys(nodes) : (log?.stepsDone ?? []))
  const dur = durationLabel(routineMinutes(block, nodes))
  return (
    <section className="flex flex-col gap-1.5">
      <b className="text-xs text-muted">Passos{dur ? ` · ${dur}` : ''}</b>
      <StepsChecklist
        nodes={nodes}
        done={done}
        disabled={date > todayISO()}
        label={`Passos de ${block.title}`}
        onToggle={(n, v) => {
          const r = toggleStep(nodes, [...done], n, v)
          toggle(block.id, date, log?.id ?? null, r.done, r.stepsDone)
        }}
      />
    </section>
  )
}

