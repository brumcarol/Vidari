import { MOOD_SKY_LABELS, moodSky, SKY_LABELS, skyKind, type MoodSky } from '@/domain/weather'
import type { useJournal } from '../journal/data'
import { dataList } from '../diary/data'
import { SkyIcon } from './WeatherParts'
import { useKeepDayWeather, useSavedDays } from './useDayWeather'

type J = ReturnType<typeof useJournal>

/** Embaixo do dia: como estava lá fora (só nos dias escritos). */
export function WrittenDayWeather({ day, j }: { day: string; j: J }) {
  useKeepDayWeather(j.written, !j.loading)
  const w = useSavedDays().value.days[day]
  if (!w || !j.written.includes(day)) return null
  return (
    <p className="wx-day">
      <SkyIcon code={w[0]} /> {SKY_LABELS[skyKind(w[0])]} · {w[1]}° / {w[2]}°
    </p>
  )
}

/** Os dias escritos agrupados pelo clima, com as emoções mais registradas em cada grupo. Só contagens. */
export function moodByWeather(j: J, days: string[], saved: Record<string, [number, number, number]>) {
  const groups = new Map<MoodSky, { days: number; count: Map<string, number> }>()
  for (const d of days) {
    const w = saved[d]
    if (!w) continue
    const g = groups.get(moodSky(w)) ?? { days: 0, count: new Map<string, number>() }
    g.days++
    for (const e of j.emotions.get(d) ?? []) for (const x of dataList(e, 'emotions')) g.count.set(x, (g.count.get(x) ?? 0) + 1)
    groups.set(moodSky(w), g)
  }
  return (['sol', 'nublado', 'chuva', 'frio'] as MoodSky[]).flatMap((k) => {
    const g = groups.get(k)
    return g ? [{ key: k, days: g.days, top: [...g.count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')).slice(0, 3) }] : []
  })
}

const CODE: Record<MoodSky, number> = { sol: 0, nublado: 3, chuva: 61, frio: 71 }
export function MoodWeatherList({ j, days }: { j: J; days: string[] }) {
  useKeepDayWeather(j.written, !j.loading)
  const list = moodByWeather(j, days, useSavedDays().value.days)
  if (!list.length) return <p className="m-0 text-sm text-muted">Os dias que você escrever a partir de agora guardam o clima. Aí a comparação aparece aqui.</p>
  return (
    <ul className="wx-mood">
      {list.map((g) => (
        <li key={g.key}>
          <SkyIcon code={CODE[g.key]} className="h-5 w-5" />
          <span>
            <b>{MOOD_SKY_LABELS[g.key]}</b>
            <small>{g.days === 1 ? '1 dia escrito' : `${g.days} dias escritos`}</small>
          </span>
          <span className="wx-mood-e">{g.top.length ? g.top.map(([e, n]) => `${e} (${n})`).join(', ') : 'sem emoções registradas'}</span>
        </li>
      ))}
    </ul>
  )
}
