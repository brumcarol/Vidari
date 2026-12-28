import { lazy, Suspense, useCallback, useState, type ReactNode } from 'react'
import { MapPin, RefreshCw } from 'lucide-react'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { nowLabel, skyKind } from '@/domain/weather'
import { formatLongDate, formatTime, greeting, hourInBrasilia, toISODateInTZ } from '@/lib/format'
import { LOCALE } from '@/config/locale'
import type { moonInfo } from '@/lib/moon'
import { Photo } from '../explore/PhotoField'
import { SkyIcon, WeatherDialog } from '../weather/WeatherParts'
import { useWeather } from '../weather/useWeather'
import type { SkyImage } from './prefs'
import { SkyScene } from './SkyScene'
import { useSpiritualCount } from '../spirituality/useSpiritualDone'
import { sceneHour, scenePhase, seasonOf } from './sky-colors'

const AltarDialog = lazy(() => import('../spirit/AltarDialog'))
const formatHM24 = (now: Date) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: LOCALE.timeZone }).format(now).split(':').map(Number) as [number, number]

/** O Céu do dia (22/12, opção A): a data, a saudação, o clima, a Lua e o relógio numa faixa só. Atrás, a paisagem viva (28/12) ou a foto dela. */
export function SkyTop({ now, moon, showGreeting, showMoon, image = 'lua', photo, onMoon, tools }: { image?: SkyImage; photo?: string | null; now: Date; moon: ReturnType<typeof moonInfo>; showGreeting: boolean; showMoon: boolean; onMoon: () => void; tools: ReactNode }) {
  const { weather, hasCity, city, loading, failed, retry, day } = useWeather()
  const [open, setOpen] = useState(false)
  const [altar, setAltar] = useState<boolean | null>(null)
  const openAltar = useCallback(() => setAltar(true), [])
  const hour = hourInBrasilia(now)
  const today = toISODateInTZ(now)
  const d = day(today)
  const practices = useSpiritualCount(today)
  // a hora com os minutos, de 5 em 5: a paisagem anda junto com o relógio
  const [hh, mm] = formatHM24(now)
  const at = hh + Math.floor(mm / 5) / 12
  const hm = `${String(hour).padStart(2, '0')}:00`
  return (
    <div className="sky">
      {!(image === 'foto' && photo) && <SkyScene hour={sceneHour(at, d?.sunrise, d?.sunset)} kind={weather ? skyKind(weather.code) : null} phase={scenePhase(moon.phase)} season={seasonOf(today, LOCALE.southernHemisphere)} practices={practices} onAltar={openAltar} />}
      {image === 'foto' && photo && <Photo src={photo} alt="" className="sky-photo" />}
      <div className="sky-main">
        {showGreeting && <p className="sky-date">{formatLongDate(now)}</p>}
        <h1 className={showGreeting ? 'sky-hi' : 'sr-only'}>{greeting(now)}</h1>
        <div className="sky-caps">
          {weather ? (
            <button type="button" className="sky-cap" onClick={() => setOpen(true)} aria-label={`Clima em ${city.name}: ${weather.temp}°, ${nowLabel(weather, today, hm)}. Ver os próximos dias`}>
              <SkyIcon code={weather.code} night={!weather.isDay} />
              <b>{weather.temp}°</b> {nowLabel(weather, today, hm)}
            </button>
          ) : !hasCity && !loading ? (
            <button type="button" className="sky-cap" onClick={() => setOpen(true)}>
              <MapPin className="h-4 w-4" aria-hidden /> Escolher a cidade do clima
            </button>
          ) : failed ? (
            <button type="button" className="sky-cap" onClick={retry}>
              <RefreshCw className="h-4 w-4" aria-hidden /> Clima fora do ar. Tentar de novo
            </button>
          ) : null}
          {showMoon && (
            <button type="button" className="sky-cap" onClick={onMoon} aria-label={`${moon.name}. Ver o painel da Lua`}>
              <MoonPhaseIcon phase={moon.phase} className="h-[18px] w-[18px] shrink-0" /> {moon.name}
            </button>
          )}
        </div>
      </div>
      <div className="sky-side">
        <div className="sky-tools">{tools}</div>
        <div className="dash-clock" role="timer" aria-label={`Agora são ${formatTime(now)}, horário de Brasília`}>
          <span className="dash-clock-time">{formatTime(now)}</span>
          <span className="dash-clock-tz">
            horário de Brasília{d ? ` · máx ${d.max}° · mín ${d.min}°` : ''}
          </span>
        </div>
      </div>
      {altar !== null && (
        <Suspense fallback={null}>
          <AltarDialog open={altar} onOpenChange={setAltar} onMoon={onMoon} />
        </Suspense>
      )}
      <WeatherDialog open={open} onOpenChange={setOpen} />
    </div>
  )
}
