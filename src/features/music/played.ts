import { useEffect, useRef } from 'react'
import { todayISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import { useMusic } from './store'

/** O que tocou em cada dia (28/12), por mês, nas preferências. Começa a contar desta versão em diante. */
type Played = { days: Record<string, string[]> }
const usePlayed = (ym: string) => usePreference<Played>(`tocou:${ym}`, { days: {} })
export const usePlayedOn = (iso: string): string[] => usePlayed(iso.slice(0, 7)).value.days[iso] ?? []

/** Anota o que ela pôs para tocar (não o que ficou lembrado de antes). */
export function PlayedLog() {
  const today = todayISO()
  const { value, save, loading } = usePlayed(today.slice(0, 7))
  const top = useMusic((s) => s.recent[0])
  const seen = useRef(top)
  useEffect(() => {
    if (loading || !top || top === seen.current) return
    seen.current = top
    const list = value.days[today] ?? []
    if (!list.includes(top)) save({ days: { ...value.days, [today]: [...list, top].slice(-40) } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [top, loading])
  return null
}
