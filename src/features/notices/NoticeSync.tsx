import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useCollection } from '@/data/hooks'
import { calendarItemsOn } from '@/domain/calendar'
import { useCalendarData } from '@/domain/calendar-hooks'
import { buildNotices, NOTICE_PREFS, type NoticePrefs } from '@/domain/notices'
import { todayISO } from '@/lib/format'
import { useMissing } from '../dashboard/CloseDay'
import { usePreference } from '../prefs/usePreference'
import { anyDevice, sendQueue } from './push'

const EMPTY: never[] = []
/** Mantém a lista do que vai tocar nos próximos 30 dias (28/12). Sem nenhum aparelho ligado, não faz nada. */
export default function NoticeSync() {
  const { data } = useQuery({ queryKey: ['avisos-aparelhos'], queryFn: anyDevice, staleTime: 10 * 60_000 })
  return data ? <Sync /> : null
}
function Sync() {
  const today = todayISO()
  const { data, isLoading } = useCalendarData()
  const bills = useCollection('fin_bills')
  const closed = useMissing(today).length === 0
  const { value, loading } = usePreference<NoticePrefs>('avisos', NOTICE_PREFS)
  const last = useRef('')
  const ready = !isLoading && !loading && !bills.isLoading
  useEffect(() => {
    if (!ready) return
    // espera ela parar de mexer: uma gravação só para várias mudanças
    const t = setTimeout(() => {
      const list = buildNotices({ ...NOTICE_PREFS, ...value }, { now: new Date(), today, itemsOn: (d) => calendarItemsOn(data, d, null), bills: bills.data ?? EMPTY, documents: data.documents ?? EMPTY, people: data.people ?? EMPTY, habits: data.habits, closed })
      const now = JSON.stringify(list)
      if (now === last.current) return
      void sendQueue(list).then(() => (last.current = now)).catch(() => {})
    }, 6000)
    return () => clearTimeout(t)
  }, [ready, data, bills.data, value, closed, today])
  return null
}
