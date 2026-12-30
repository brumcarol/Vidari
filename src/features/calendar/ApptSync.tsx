import { useEffect, useRef } from 'react'
import { getAdapter } from '@/data'
import { useCollection, useInsert } from '@/data/hooks'
import { enqueue } from '@/data/write-queue'
import { planAppts, type ApptOp, type ApptSeen } from '@/domain/appointments'
import type { HealthItem } from '@/domain/entities'
import { nowISO } from '@/lib/id'
import { todayISO } from '@/lib/format'
import { createNext } from '../health/dialogs'

/** Consulta única (31/12): mantém o compromisso do Calendário e a ficha de Médicos iguais, em qualquer página. */
export default function ApptSync() {
  const events = useCollection('events')
  const logs = useCollection('event_logs')
  const items = useCollection('health_items')
  const insert = useInsert('health_items').mutate
  const seen = useRef<ApptSeen>(new Map())
  const making = useRef(new Set<string>())
  // só com as três listas completas e em dia: uma lista pela metade pareceria uma exclusão
  const ready = [events, logs, items].every((q) => !!q.data && !q.isFetching)
  useEffect(() => {
    if (!ready) return
    const t = window.setTimeout(() => {
      const plan = planAppts({ events: events.data!, logs: logs.data!, items: items.data!, today: todayISO(), seen: seen.current })
      seen.current = plan.seen
      for (const op of plan.ops) apply(op)
    }, 400)
    const apply = (op: ApptOp) => {
      const now = nowISO()
      if (op.kind === 'insert' && op.c === 'health_items') {
        if (making.current.has(op.id)) return
        making.current.add(op.id)
        const rec = { ...op.data, createdAt: now, updatedAt: now }
        // se a ficha já existe na Lixeira, ela volta como era, sem perder o que estava escrito
        void getAdapter().insertMissing('health_items', [rec as never]).then(() => enqueue('health_items', 'restore', op.id, rec)).catch(() => undefined).finally(() => making.current.delete(op.id))
      } else if (op.kind === 'insert') enqueue(op.c, 'insert', op.id, { ...op.data, createdAt: now, updatedAt: now })
      else if (op.kind === 'update') {
        enqueue(op.c, 'update', op.id, { ...op.data, updatedAt: now })
        // feito marcado no Calendário: o próximo e o retorno nascem como se fosse em Médicos
        const it = op.c === 'health_items' && op.data.status === 'realizado' ? items.data!.find((i) => i.id === op.id) : undefined
        if (it) createNext({ ...it, ...op.data } as HealthItem, items.data!, insert)
      } else enqueue(op.c, op.kind, op.id, op.data)
    }
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, events.data, logs.data, items.data])
  return null
}
