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
  const meds = useCollection('health_meds')
  const medLogs = useCollection('health_med_logs')
  const later = usePreference<{ at: Record<string, string> }>('remedios-adiados', { at: {} }).value.at
  const closed = useMissing(today).length === 0
  const { value, loading } = usePreference<NoticePrefs>('avisos', NOTICE_PREFS)
  const last = useRef('')
  const ready = !isLoading && !loading && !bills.isLoading && !meds.isLoading && !medLogs.isLoading
  // “Daqui a pouco” é para já: ela pode fechar o app em seguida
  const laterKey = JSON.stringify(later)
  useEffect(() => {
    if (!ready) return
    const hasLater = Object.values(later).some((iso) => new Date(iso).getTime() > Date.now())
    // espera ela parar de mexer: uma gravação só para várias mudanças
    const t = setTimeout(() => {
      const list = buildNotices({ ...NOTICE_PREFS, ...value }, { now: new Date(), today, itemsOn: (d) => calendarItemsOn(data, d, null), bills: bills.data ?? EMPTY, meds: meds.data ?? EMPTY, medLogs: medLogs.data ?? EMPTY, medLater: later, documents: data.documents ?? EMPTY, people: data.people ?? EMPTY, habits: data.habits, closed })
      const now = JSON.stringify(list)
      if (now === last.current) return
      void sendQueue(list).then(() => (last.current = now)).catch(() => {})
    }, hasLater ? 1500 : 6000)
    return () => clearTimeout(t)
    // `later` nasce de novo a cada desenho: vale o conteúdo dele
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, data, bills.data, meds.data, medLogs.data, laterKey, value, closed, today])
  return null
}
