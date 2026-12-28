import { fold } from '@/lib/search'

/** O tempo (Open-Meteo, grátis e sem conta): só a cidade escolhida vai na pergunta. O app avisa e sugere; nada muda sozinho. */
export type SkyKind = 'sol' | 'nuvens' | 'nublado' | 'neblina' | 'chuva' | 'temporal' | 'neve'
export interface HourWeather { time: string; temp: number; rain: number; code: number }
export interface DayWeather { date: string; code: number; max: number; min: number; rain: number; uv: number | null; hours: HourWeather[] }
export interface Weather { temp: number; code: number; isDay: boolean; days: DayWeather[]; /** a que horas o serviço mediu (AAAA-MM-DDTHH:MM) */ at?: string }
export interface City extends Record<string, unknown> { name: string | null; region: string | null; lat: number | null; lon: number | null }

export const skyKind = (code: number): SkyKind =>
  code <= 1 ? 'sol' : code === 2 ? 'nuvens' : code === 3 ? 'nublado' : code === 45 || code === 48 ? 'neblina' : (code >= 71 && code <= 77) || code === 85 || code === 86 ? 'neve' : code >= 95 ? 'temporal' : 'chuva'
/** O que cada serviço de previsão diz de agora: nuvens (%) e chuva (mm). */
export interface NowReading { code: number; cloud: number | null; rain: number | null }
/** O código do céu a partir das nuvens. */
const cloudCode = (pct: number) => (pct < 30 ? 0 : pct < 75 ? 2 : 3)
/**
 * O céu de agora (28/12: um serviço só errava). Junta as leituras: só é chuva se a maioria vê chuva de verdade caindo;
 * temporal, neve e neblina também pedem maioria; no resto vale a cobertura de nuvens do meio.
 */
export function agreeNow(list: NowReading[]): number | null {
  if (!list.length) return null
  const half = list.length / 2
  const kinds = list.map((r) => ({ ...r, kind: skyKind(r.code) }))
  const wet = kinds.filter((r) => ['chuva', 'temporal', 'neve'].includes(r.kind) && (r.rain == null || r.rain >= 0.1))
  if (wet.length > half) {
    const by = (k: SkyKind) => wet.filter((r) => r.kind === k)
    const top = by('temporal').length > half ? by('temporal') : by('neve').length > half ? by('neve') : by('chuva')
    return top[0]?.code ?? 61
  }
  const fog = kinds.filter((r) => r.kind === 'neblina')
  if (fog.length > half) return fog[0]!.code
  const clouds = kinds.map((r) => r.cloud ?? (r.kind === 'sol' ? 10 : r.kind === 'nuvens' ? 50 : 95)).sort((a, b) => a - b)
  return cloudCode(clouds.length % 2 ? clouds[(clouds.length - 1) / 2]! : (clouds[clouds.length / 2 - 1]! + clouds[clouds.length / 2]!) / 2)
}
export function parseNow(raw: unknown): NowReading | null {
  const c = (raw as { current?: Record<string, unknown> } | null)?.current
  const code = num(c?.weather_code)
  return code == null ? null : { code, cloud: num(c?.cloud_cover), rain: num(c?.precipitation) }
}

/** A correção dela: “agora está assim”. Vale por 3 horas. */
export interface SkyFix extends Record<string, unknown> { kind: SkyKind | null; at: number }
export const KIND_CODE: Record<SkyKind, number> = { sol: 0, nuvens: 2, nublado: 3, neblina: 45, chuva: 61, temporal: 95, neve: 73 }
export const FIX_HOURS = 3
export const fixedCode = (fix: SkyFix, now: number) => (fix.kind && now - fix.at < FIX_HOURS * 3600_000 && now >= fix.at - 60_000 ? KIND_CODE[fix.kind] : null)

export const SKY_LABELS: Record<SkyKind, string> = { sol: 'sol', nuvens: 'sol com nuvens', nublado: 'nublado', neblina: 'neblina', chuva: 'chuva', temporal: 'temporal', neve: 'neve' }

/** A partir de quanto (chance em %) uma hora conta como de chuva. */
export const RAIN_AT = 55
/** O dia “de chuva”: o tempo do dia é de chuva e a chance é boa. */
export const isRainy = (d: Pick<DayWeather, 'code' | 'rain'>) => ['chuva', 'temporal'].includes(skyKind(d.code)) && d.rain >= RAIN_AT
export const isDry = (d: Pick<DayWeather, 'rain'>) => d.rain < 35
export const HOT = 28
export const COLD = 18
export const STRONG_UV = 6

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])

/** Lê a resposta do serviço; qualquer coisa fora do esperado vira “sem clima”. */
export function parseWeather(raw: unknown): Weather | null {
  const r = raw as { current?: Record<string, unknown>; hourly?: Record<string, unknown>; daily?: Record<string, unknown> } | null
  const temp = num(r?.current?.temperature_2m)
  const code = num(r?.current?.weather_code)
  const dates = list(r?.daily?.time)
  if (temp == null || code == null || !dates.length) return null
  const at = (k: string, i: number) => num(list(r?.daily?.[k])[i])
  const hours = new Map<string, HourWeather[]>()
  list(r?.hourly?.time).forEach((t, i) => {
    if (typeof t !== 'string') return
    const h = { time: t.slice(11, 16), temp: num(list(r?.hourly?.temperature_2m)[i]) ?? 0, rain: num(list(r?.hourly?.precipitation_probability)[i]) ?? 0, code: num(list(r?.hourly?.weather_code)[i]) ?? 0 }
    hours.set(t.slice(0, 10), [...(hours.get(t.slice(0, 10)) ?? []), h])
  })
  const days = dates.flatMap((d, i): DayWeather[] => {
    const max = at('temperature_2m_max', i)
    const min = at('temperature_2m_min', i)
    if (typeof d !== 'string' || max == null || min == null) return []
    return [{ date: d, code: at('weather_code', i) ?? 0, max: Math.round(max), min: Math.round(min), rain: at('precipitation_probability_max', i) ?? 0, uv: at('uv_index_max', i), hours: hours.get(d) ?? [] }]
  })
  return days.length ? { temp: Math.round(temp), code, isDay: r?.current?.is_day !== 0, days, at: typeof r?.current?.time === 'string' ? r.current.time : undefined } : null
}

const isWet = (h: HourWeather) => h.rain >= RAIN_AT
const hour = (t: string) => `${Number(t.slice(0, 2))}h`

/** “chuva até as 22h”, “chuva a partir das 15h” ou o céu de agora. */
export function nowLabel(w: Weather, today: string, now: string): string {
  const rest = (w.days.find((d) => d.date === today)?.hours ?? []).filter((h) => h.time.slice(0, 2) >= now.slice(0, 2))
  const raining = ['chuva', 'temporal'].includes(skyKind(w.code))
  if (raining) {
    const stop = rest.slice(1).find((h) => !isWet(h))
    if (stop && rest[1] === stop) return SKY_LABELS[skyKind(w.code)]
    return stop ? `chuva até as ${hour(stop.time)}` : 'chuva pelo resto do dia'
  }
  const start = rest.slice(1).find(isWet)
  return start ? `${SKY_LABELS[skyKind(w.code)]} · chuva às ${hour(start.time)}` : SKY_LABELS[skyKind(w.code)]
}

/** A primeira hora de chuva entre dois horários do dia (sem horário: das 7h às 22h). */
export function rainBetween(d: DayWeather | undefined, from = '07:00', to = '22:00'): string | null {
  const h = d?.hours.find((x) => x.time >= `${from.slice(0, 2)}:00` && x.time <= to && isWet(x))
  return h ? hour(h.time) : null
}

/** É uma coisa de fazer ao ar livre? (pelo nome) */
export const isOutdoor = (text: string) => /\b(caminha\w*|corrida|correr|praia|parque|trilha|piquenique|ar livre|bike|biciclet\w*|pedal\w*|passeio|passear|feira|piscina|quadra|jardim|cooper|surf\w*|patins|skate)\b/.test(fold(text))
export const isWater = (text: string) => /\b(agua|hidrat\w*)\b/.test(fold(text))

/** O clima do Guarda-roupa (as chaves das opções dela) que combina com o dia. */
export const climateKeyOf = (d: Pick<DayWeather, 'max' | 'code' | 'rain'>): 'calor' | 'ameno' | 'frio' | 'chuva' => (isRainy(d) ? 'chuva' : d.max >= HOT ? 'calor' : d.max <= COLD + 2 ? 'frio' : 'ameno')

/** Humor × clima: em qual grupo entra um dia guardado. */
export type MoodSky = 'sol' | 'chuva' | 'frio' | 'nublado'
export const MOOD_SKY_LABELS: Record<MoodSky, string> = { sol: 'Dias de sol', nublado: 'Dias nublados', chuva: 'Dias de chuva', frio: 'Dias frios' }
/** O clima guardado de um dia: [código, máxima, mínima]. */
export type SavedDay = [number, number, number]
export const moodSky = ([code, max]: SavedDay): MoodSky => (['chuva', 'temporal'].includes(skyKind(code)) ? 'chuva' : max <= COLD + 2 ? 'frio' : skyKind(code) === 'sol' || skyKind(code) === 'nuvens' ? 'sol' : 'nublado')
