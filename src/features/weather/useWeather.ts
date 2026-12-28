import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { agreeNow, fixedCode, parseReadings, parseStation, parseWeather, settleHours, type City, type DayWeather, type SkyFix, type SkyKind, type Weather } from '@/domain/weather'
import { usePreference } from '../prefs/usePreference'

export const NO_CITY: City = { name: null, region: null, lat: null, lon: null }
/** A cidade do clima, escolhida por ela (preferência `clima`). */
export const useCity = () => usePreference<City>('clima', NO_CITY)

/** Os serviços ouvidos em cada hora: o que já junta os melhores, o europeu, o americano e o alemão. */
const MODELS = ['best_match', 'ecmwf_ifs025', 'gfs_seamless', 'icon_seamless']
const NO_FIX: SkyFix = { kind: null, at: 0 }

const KEEP = 'vidari-clima-2'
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
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset',
      })
      const ask = async (q: URLSearchParams): Promise<unknown> => {
        const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
        if (!r.ok) throw new Error(`clima ${r.status}`)
        return r.json()
      }
      // cada hora é decidida pela maioria dos serviços, e o dia é contado pelas horas dele
      const many = ask(
        new URLSearchParams({ latitude: p.get('latitude')!, longitude: p.get('longitude')!, timezone: 'America/Sao_Paulo', past_days: '14', forecast_days: '10', models: MODELS.join(','), hourly: 'weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,precipitation' }),
      ).then((x) => parseReadings(x, MODELS), () => new Map<string, never>())
      // o céu de agora é o que a estação do aeroporto está vendo; sem estação perto, valem os serviços
      const station = fetch(`/api/ceu?lat=${p.get('latitude')}&lon=${p.get('longitude')}`, { signal, credentials: 'omit' }).then((r) => (r.ok ? r.json() : null), () => null).catch(() => null) as Promise<unknown>
      const first = parseWeather(await ask(p))
      if (!first) throw new Error('clima vazio')
      const seen = await many
      const w = settleHours(first, seen)
      const nowCode = first.at ? agreeNow(seen.get(`${first.at.slice(0, 13)}:00`) ?? []) : null
      if (nowCode != null) w.code = nowCode
      const eye = parseStation(await station, city.lat!, city.lon!, Date.now(), nowCode)
      if (eye) {
        w.code = eye.code
        w.seen = { km: eye.km, at: eye.at }
      }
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
