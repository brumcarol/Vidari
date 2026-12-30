import { useMemo } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import type { HealthMed } from '@/domain/entities'
import { doseId, dosesOn, stockLeft } from '@/domain/meds'
import { nowISO } from '@/lib/id'
import { todayISO } from '@/lib/format'

const EMPTY: never[] = []
/** Os remédios, o que foi tomado e quanto resta na caixa. */
export function useMeds() {
  const medsQ = useCollection('health_meds')
  const logsQ = useCollection('health_med_logs')
  const insert = useInsert('health_med_logs')
  const update = useUpdate('health_med_logs')
  const meds = medsQ.data ?? EMPTY
  const logs = logsQ.data ?? EMPTY
  const date = todayISO()
  const today = useMemo(() => dosesOn(meds, logs, date), [meds, logs, date])
  /** Um registro por dose (id fixo): marcar em dois aparelhos não conta duas vezes. */
  const take = (medId: string, day: string, time: string, taken: boolean) => {
    const id = doseId(medId, day, time)
    const patch = { taken, takenAt: taken ? nowISO() : null }
    if (logs.some((l) => l.id === id)) update.mutate({ id, patch })
    else insert.mutate({ id, medId, date: day, time, ...patch })
  }
  return { loading: medsQ.isLoading || logsQ.isLoading, meds, logs, today, take, left: (m: HealthMed) => stockLeft(m, logs) }
}
