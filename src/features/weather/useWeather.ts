import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { agreeNow, fixedCode, parseNow, parseWeather, type City, type DayWeather, type SkyFix, type SkyKind, type Weather } from '@/domain/weather'
import { usePreference } from '../prefs/usePreference'

export const NO_CITY: City = { name: null, region: null, lat: null, lon: null }
/** A cidade do clima, escolhida por ela (preferência `clima`). */
export const useCity = () => usePreference<City>('clima', NO_CITY)

/** Os serviços ouvidos para o céu de agora (europeu, americano e alemão), além do principal. */
const MODELS = ['ecmwf_ifs025', 'gfs_seamless', 'icon_seamless']
const NO_FIX: SkyFix = { kind: null, at: 0 }

const KEEP = 'vidari-clima'
/** O último clima fica no aparelho: sem internet, ou ao abrir, o céu já aparece (vale por 3 h). */
function kept(key: string): { data: Weather; at: number } | undefined {
  try {
    const x = JSON.parse(localStorage.getItem(KEEP) ?? 'null') as { key: string; at: number; data: Weather } | null
    return x && x.key === key && Date.now() - x.at < 3 * 3600_000 ? { data: x.data, at: x.at } : undefined
  } catch {
    return undefined
  }
}

export function useWeather() {
  const { value: city, loading } = useCity()
  const on = typeof city.lat === 'number' && typeof city.lon === 'number'
  const key = on ? `${city.lat!.toFixed(2)},${city.lon!.toFixed(2)}` : ''
  const q = useQuery({
    queryKey: ['clima', key],
    enabled: on,
    staleTime: 10 * 60_000,
    refetchInterval: 15 * 60_000,
    retry: 1,
    initialData: () => (on ? kept(key)?.data : undefined),
    initialDataUpdatedAt: () => (on ? kept(key)?.at : undefined),
    queryFn: async ({ signal }) => {
      const p = new URLSearchParams({
        latitude: city.lat!.toFixed(2),
        longitude: city.lon!.toFixed(2),
        timezone: 'America/Sao_Paulo',
        past_days: '14',
        forecast_days: '16',
        current: 'temperature_2m,weather_code,is_day,cloud_cover,precipitation',
        hourly: 'temperature_2m,precipitation_probability,weather_code',
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max',
      })
      const ask = async (q: URLSearchParams): Promise<unknown> => {
        const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
        if (!r.ok) throw new Error(`clima ${r.status}`)
        return r.json()
      }
      const others = MODELS.map((m) => ask(new URLSearchParams({ latitude: p.get('latitude')!, longitude: p.get('longitude')!, timezone: 'America/Sao_Paulo', current: 'weather_code,cloud_cover,precipitation', forecast_days: '1', models: m })).then(parseNow, () => null))
      const raw = await ask(p)
      const w = parseWeather(raw)
      if (!w) throw new Error('clima vazio')
      const main = parseNow(raw)
      const seen = (await Promise.all(others)).flatMap((x) => x ?? [])
      w.code = agreeNow(seen.length ? seen : main ? [main] : []) ?? w.code
      try {
        localStorage.setItem(KEEP, JSON.stringify({ key, at: Date.now(), data: w }))
      } catch {
        /* sem espaço no aparelho: segue sem guardar */
      }
      return w
    },
  })
  // “Agora está assim”: a correção dela vale por 3 horas, em todos os aparelhos
  const fix = usePreference<SkyFix>('clima-agora', NO_FIX)
  const [now] = useState(() => Date.now())
  const fixed = fixedCode(fix.value, Math.max(now, q.dataUpdatedAt, fix.value.at))
  const base = on ? q.data : undefined
  const weather = useMemo(() => (base && fixed != null ? { ...base, code: fixed } : base), [base, fixed])
  const correct = (kind: SkyKind | null) => fix.save({ kind, at: kind ? Date.now() : 0 })
  return { weather, corrected: fixed != null, correct, updatedAt: q.dataUpdatedAt, city, hasCity: on, loading: loading || q.isLoading, failed: q.isError && !q.data, retry: () => void q.refetch(), day: (iso: string): DayWeather | undefined => weather?.days.find((d) => d.date === iso) }
}

export interface CityHit { id: number; name: string; region: string; lat: number; lon: number }
/** Procura uma cidade ou bairro pelo nome. */
export async function findCities(name: string): Promise<CityHit[]> {
  const p = new URLSearchParams({ name, count: '8', language: 'pt', format: 'json' })
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${p}`, { credentials: 'omit', referrerPolicy: 'no-referrer' })
  if (!r.ok) throw new Error(`cidades ${r.status}`)
  const list = ((await r.json()) as { results?: Record<string, unknown>[] }).results ?? []
  return list.flatMap((x) =>
    typeof x.latitude === 'number' && typeof x.longitude === 'number' && typeof x.name === 'string'
      ? [{ id: Number(x.id), name: x.name, region: [...new Set([x.admin2, x.admin1, x.country])].filter((v) => typeof v === 'string' && v !== x.name).join(', '), lat: x.latitude, lon: x.longitude }]
      : [],
  )
}
