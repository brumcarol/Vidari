import { useEffect, useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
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
 * Antes era a janelinha do item; agora tocar num item do Calendário (compromisso, tarefa, rotina ou hábito)
 * abre a página completa dele em /ver/<tipo>/<id>?data=<dia>. Quem chamava continua igual.
 */
export function ItemDialog({ target, onClose }: { target: ItemTarget | null; onClose: () => void; onOpenDay?: (date: string) => void }) {
  const navigate = useNavigate()
  useEffect(() => {
    if (!target) return
    navigate({ to: '/ver/$tipo/$id', params: { tipo: ITEM_SLUG[target.kind], id: target.id }, search: { data: target.date } } as never)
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

