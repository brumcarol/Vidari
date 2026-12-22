import { useState, type CSSProperties, type ReactNode } from 'react'
import { MapPin, RefreshCw } from 'lucide-react'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { nowLabel, skyColors, skyKind } from '@/domain/weather'
import { formatLongDate, formatTime, greeting, hourInBrasilia, toISODateInTZ } from '@/lib/format'
import type { moonInfo } from '@/lib/moon'
import { Photo } from '../explore/PhotoField'
import { SkyIcon, WeatherDialog } from '../weather/WeatherParts'
import { useWeather } from '../weather/useWeather'
import type { SkyImage } from './prefs'

const STARS = [[380, 30], [450, 70], [520, 26], [600, 58], [700, 24], [330, 84], [930, 40], [1040, 70], [780, 72], [860, 20], [250, 26], [990, 104]] as const

/** O desenho do céu: estrelas à noite, sol ou lua, nuvens e chuva conforme o tempo lá fora. */
function SkyArt({ hour, code, phase }: { hour: number; code: number | null; /** com a fase, a Lua de hoje no lugar do tempo */ phase: number | null }) {
  const moonOnly = phase != null
  const night = hour >= 19 || hour < 5
  const k = moonOnly || code == null ? null : skyKind(code)
  const wet = k === 'chuva' || k === 'temporal'
  const cover = wet || k === 'nublado' || k === 'neblina' || k === 'neve'
  return (
    <svg viewBox="0 0 1100 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {(night || moonOnly) && !cover && <g fill="#fff">{STARS.map(([x, y], i) => <circle key={x} cx={x} cy={y} r={1 + (i % 3) * 0.6} opacity=".8" />)}</g>}
      {moonOnly && (
        <>
          <circle cx="640" cy="66" r="52" fill="#fff" opacity=".08" />
          <MoonPhaseIcon phase={phase} x={602} y={28} width={76} height={76} className="sky-moon" />
        </>
      )}
      {!cover && !moonOnly && (night ? <path d="M668 78a30 30 0 1 1-34-42 24 24 0 0 0 34 42z" fill="#f6ecff" opacity=".9" /> : <><circle cx="640" cy="66" r="46" fill="#fff" opacity=".12" /><circle cx="640" cy="66" r="28" fill="#fff1f4" opacity=".9" /></>)}
      {(cover || k === 'nuvens') && (
        <g fill="#fff" opacity={night ? 0.16 : 0.3}>
          <path d="M560 84a26 26 0 0 1 4-52 38 38 0 0 1 72-6 28 28 0 0 1 14 58z" />
          <path d="M760 62a18 18 0 0 1 3-36 27 27 0 0 1 51-4 20 20 0 0 1 10 40z" opacity=".8" />
          {cover && <path d="M400 52a16 16 0 0 1 3-32 24 24 0 0 1 45-3 17 17 0 0 1 8 35z" opacity=".7" />}
        </g>
      )}
      {wet && <g stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".45">{Array.from({ length: 34 }, (_, i) => <path key={i} d={`M${330 + ((i * 97) % 640)} ${60 + ((i * 37) % 90)}l-5 14`} />)}</g>}
      <path d="M0 150q120-46 250-14t270-6 260 8 320-22v64H0z" fill="#2c1f4e" opacity=".3" />
      <path d="M0 168q180-34 380-10t360-4 360-6v32H0z" fill="#22183d" opacity=".4" />
    </svg>
  )
}

/** O Céu do dia (22/12, opção A): a data, a saudação, o clima, a Lua e o relógio numa faixa só. As cores mudam com a hora e com o tempo. */
export function SkyTop({ now, moon, showGreeting, showMoon, image = 'lua', photo, onMoon, tools }: { image?: SkyImage; photo?: string | null; now: Date; moon: ReturnType<typeof moonInfo>; showGreeting: boolean; showMoon: boolean; onMoon: () => void; tools: ReactNode }) {
  const { weather, hasCity, city, loading, failed, retry, day } = useWeather()
  const [open, setOpen] = useState(false)
  const hour = hourInBrasilia(now)
  const today = toISODateInTZ(now)
  const d = day(today)
  const [a, b, c] = skyColors(hour, weather ? skyKind(weather.code) : null)
  const hm = `${String(hour).padStart(2, '0')}:00`
  return (
    <div className="sky" style={{ '--s1': a, '--s2': b, '--s3': c } as CSSProperties}>
      <SkyArt hour={hour} code={weather?.code ?? null} phase={image === 'tempo' ? null : moon.phase} />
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
      <WeatherDialog open={open} onOpenChange={setOpen} />
    </div>
  )
}
