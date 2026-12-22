import { useEffect } from 'react'
import type { SavedDay } from '@/domain/weather'
import { todayISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import { useWeather } from './useWeather'

type Saved = { days: Record<string, SavedDay> }
const NONE: Saved = { days: {} }
/** O clima guardado de cada dia escrito no Diário (o dia guarda como estava lá fora; trocar de cidade não muda os antigos). */
export const useSavedDays = () => usePreference<Saved>('clima-diario', NONE)

/** Guarda o clima dos dias escritos que ainda não têm (o serviço devolve as duas últimas semanas). */
export function useKeepDayWeather(written: string[], ready: boolean) {
  const { weather } = useWeather()
  const { value, save, loading } = useSavedDays()
  const today = todayISO()
  const missing = !ready || loading || !weather ? [] : weather.days.filter((d) => d.date <= today && written.includes(d.date) && !value.days[d.date])
  const key = missing.map((d) => d.date).join('|')
  useEffect(() => {
    if (missing.length) save({ days: { ...value.days, ...Object.fromEntries(missing.map((d) => [d.date, [d.code, d.max, d.min] as SavedDay])) } })
    // grava uma vez por dia que falta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
}
