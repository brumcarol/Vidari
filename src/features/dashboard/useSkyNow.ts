import { LOCALE } from '@/config/locale'
import { skyKind } from '@/domain/weather'
import { toISODateInTZ } from '@/lib/format'
import { moonInfo } from '@/lib/moon'
import { useSpiritualCount } from '../spirituality/useSpiritualDone'
import { useWeather } from '../weather/useWeather'
import { sceneHour, scenePhase, seasonOf } from './sky-colors'

const formatHM24 = (now: Date) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: LOCALE.timeZone }).format(now).split(':').map(Number) as [number, number]

/** O que a paisagem viva precisa saber agora: a hora do sol, o tempo lá fora, a Lua, a estação e as velas do altar. */
export function useSkyNow(now: Date) {
  const { weather, day } = useWeather()
  const today = toISODateInTZ(now)
  const d = day(today)
  const practices = useSpiritualCount(today)
  // a hora com os minutos, de 5 em 5: a paisagem anda junto com o relógio
  const [hh, mm] = formatHM24(now)
  return { hour: sceneHour(hh + Math.floor(mm / 5) / 12, d?.sunrise, d?.sunset), kind: weather ? skyKind(weather.code) : null, phase: scenePhase(moonInfo(now).phase), season: seasonOf(today, LOCALE.southernHemisphere), practices }
}
