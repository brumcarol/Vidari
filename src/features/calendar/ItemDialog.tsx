import { useNavigate } from '@tanstack/react-router'
import { useEffect, useMemo } from 'react'
import { usePeek } from '../item/peek'
import type { ItemKind } from '../item/ItemRoute'
import { isLinkedKind, linkedRoute, type CalendarItemKind } from '@/domain/calendar'
import { useCalendarData } from '@/domain/calendar-hooks'
import { useCollection } from '@/data/hooks'
import { durationLabel, leafKeys, routineMinutes, stepTree, toggleStep } from '@/domain/mini-routines'
import { useToggleRoutine } from '@/domain/day'
import { todayISO } from '@/lib/format'
import { StepsChecklist } from '../routine/StepsChecklist'

export type ItemTarget = { kind: CalendarItemKind; id: string; date: string; edit?: boolean }

export const ITEM_SLUG: Record<CalendarItemKind, string> = { event: 'compromisso', task: 'tarefa', routine: 'atividade', habit: 'habito', workout: 'treino', meal: 'refeicao', shop: 'lista', visit: 'lugar', care: 'consulta', spirit: 'espirito', fav: 'favorito', plan: 'planejamento', central: 'data' }

/**
 * Tocar num item do Calendário (compromisso, tarefa, rotina ou hábito) abre a paginazinha dele;
 * dentro dela, “Abrir página ›” leva para /ver/<tipo>/<id>?data=<dia>. Quem chamava continua igual.
 */
export function ItemDialog({ target, onClose }: { target: ItemTarget | null; onClose: () => void; onOpenDay?: (date: string) => void }) {
  const open = usePeek((s) => s.open)
  const navigate = useNavigate()
  useEffect(() => {
    if (!target) return
    // refeição: a página dela é a de Refeições da Alimentação
    if (target.kind === 'visit') {
      open({ tipo: 'lugar', id: target.id, aba: 'visitas' })
      return onClose()
    }
    if (target.kind === 'care') {
      open({ tipo: 'consulta', id: target.id })
      return onClose()
    }
    if (isLinkedKind(target.kind)) {
      void navigate(linkedRoute(target.kind, target.id) as never)
      return onClose()
    }
    open({ tipo: ITEM_SLUG[target.kind] as ItemKind, id: target.id, data: target.date, edit: target.edit })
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
  const total = leafKeys(nodes).length
  const doneN = leafKeys(nodes).filter((k) => done.has(k)).length
  return (
    <section className="flex flex-col gap-1.5" aria-label="Passos">
      <b className="text-xs text-muted">
        Passos · {doneN} de {total}
        {dur ? ` · ${dur}` : ''}
      </b>
      <StepsBar done={doneN} total={total} />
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


/** A barrinha do quanto das etapas já foi feito. */
export function StepsBar({ done, total }: { done: number; total: number }) {
  if (!total) return null
  return (
    <span className="steps-bar" role="img" aria-label={`${done} de ${total} feitas`}>
      <i style={{ width: `${Math.round((done / total) * 100)}%` }} />
    </span>
  )
}
