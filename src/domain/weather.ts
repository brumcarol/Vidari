import { fold } from '@/lib/search'

/** O tempo (Open-Meteo, grátis e sem conta): só a cidade escolhida vai na pergunta. O app avisa e sugere; nada muda sozinho. */
export type SkyKind = 'sol' | 'nuvens' | 'nublado' | 'neblina' | 'chuva' | 'temporal' | 'neve'
export interface HourWeather { time: string; temp: number; rain: number; code: number }
export interface DayWeather { date: string; code: number; max: number; min: number; rain: number; uv: number | null; hours: HourWeather[]; /** quando chove num dia que não é de chuva: “chuva à noite” */ note?: string | null; sunrise?: string | null; sunset?: string | null }
export interface Weather { temp: number; code: number; isDay: boolean; days: DayWeather[]; /** a que horas o serviço mediu (AAAA-MM-DDTHH:MM) */ at?: string; /** a estação que viu o céu de agora: a quantos km e a que horas (AAAA-MM-DDTHH:MM ou carimbo) */ seen?: { km: number; at: number } | null }
export interface City extends Record<string, unknown> { name: string | null; region: string | null; lat: number | null; lon: number | null }

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])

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

/* ---------- O tempo contado hora por hora (28/12) ---------- */

/** Quanto do céu parece coberto: nuvem baixa fecha o céu; a alta e fina quase não tira o sol. */
export function shownCloud(low: number | null, mid: number | null, high: number | null, total: number | null): number | null {
  if (low == null && mid == null && high == null) return total
  const f = (v: number | null, w: number) => 1 - (Math.max(0, Math.min(100, v ?? 0)) / 100) * w
  return Math.round((1 - f(low, 1) * f(mid, 0.8) * f(high, 0.25)) * 100)
}

/** As leituras de cada hora, de cada serviço: "AAAA-MM-DDTHH:MM" → leituras. */
export function parseReadings(raw: unknown, models: string[]): Map<string, NowReading[]> {
  const h = (raw as { hourly?: Record<string, unknown> } | null)?.hourly
  const out = new Map<string, NowReading[]>()
  const col = (k: string, m: string) => list(h?.[m ? `${k}_${m}` : k])
  for (const m of models) {
    const [code, total, low, mid, high, rain] = ['weather_code', 'cloud_cover', 'cloud_cover_low', 'cloud_cover_mid', 'cloud_cover_high', 'precipitation'].map((k) => col(k, m))
    list(h?.time).forEach((t, i) => {
      const c = num(code![i])
      if (typeof t !== 'string' || c == null) return
      out.set(t, [...(out.get(t) ?? []), { code: c, cloud: shownCloud(num(low![i]), num(mid![i]), num(high![i]), num(total![i])), rain: num(rain![i]) }])
    })
  }
  return out
}

const isRainCode = (c: number) => ['chuva', 'temporal', 'neve'].includes(skyKind(c))
const partOf = (h: number) => (h < 12 ? 'de manhã' : h < 18 ? 'à tarde' : 'à noite')

/**
 * O símbolo do dia: o que acontece na maior parte dele, das 6h às 22h. (O serviço manda o pior momento:
 * uma pancada de madrugada marcava o dia inteiro.) Chove em 5 horas ou mais = dia de chuva; menos que isso vira só o aviso.
 */
export function dayFromHours(hours: Pick<HourWeather, 'time' | 'code'>[], clouds: number[] = []): { code: number; note: string | null } | null {
  const at = (h: { time: string }) => Number(h.time.slice(0, 2))
  const day = hours.filter((h) => at(h) >= 6 && at(h) <= 22)
  if (day.length < 8) return null
  const wet = day.filter((h) => isRainCode(h.code))
  if (wet.length >= 5) {
    const storms = wet.filter((h) => skyKind(h.code) === 'temporal')
    const snow = wet.filter((h) => skyKind(h.code) === 'neve')
    return { code: storms.length >= 2 ? 95 : snow.length > wet.length / 2 ? 73 : 61, note: null }
  }
  const light = day.filter((h) => at(h) <= 18 && !isRainCode(h.code))
  const fog = light.filter((h) => skyKind(h.code) === 'neblina')
  const pct = (clouds.length ? clouds : light.map((h) => ({ sol: 10, nuvens: 50 })[skyKind(h.code) as 'sol'] ?? 95)).slice().sort((a, b) => a - b)
  const code = light.length && fog.length > light.length / 2 ? 45 : cloudCode(pct.length ? pct[Math.floor(pct.length / 2)]! : 50)
  const parts = [...new Set(wet.map((h) => partOf(at(h))))]
  return { code, note: parts.length ? `chuva ${parts.join(' e ')}` : null }
}

/** Junta tudo: cada hora com o que a maioria dos serviços diz, e cada dia contado pelas suas horas. */
export function settleHours(w: Weather, readings: Map<string, NowReading[]>): Weather {
  if (!readings.size) return w
  return {
    ...w,
    days: w.days.map((d) => {
      const clouds: number[] = []
      const hours = d.hours.map((h) => {
        const seen = readings.get(`${d.date}T${h.time}`)
        const code = seen?.length ? agreeNow(seen) : null
        const n = Number(h.time.slice(0, 2))
        const c = (seen ?? []).flatMap((r) => r.cloud ?? []).sort((a, b) => a - b)
        if (c.length && n >= 7 && n <= 18) clouds.push(c[Math.floor(c.length / 2)]!)
        return code == null ? h : { ...h, code }
      })
      const day = dayFromHours(hours, clouds)
      return day ? { ...d, hours, ...day } : { ...d, hours }
    }),
  }
}

/** O que a estação do aeroporto está vendo. */
export interface StationSky { code: number; km: number; at: number }
const COVER: Record<string, number> = { SKC: 0, CLR: 0, CAVOK: 0, NSC: 0, NCD: 0, FEW: 1, SCT: 2, BKN: 3, OVC: 4, OVX: 4, VV: 4 }
/** Até onde (km) a estação ainda fala do céu dela, e por quanto tempo a leitura vale. */
export const STATION_KM = 45
export function parseStation(raw: unknown, lat: number, lon: number, now: number, models: number | null): StationSky | null {
  const all = list(raw).flatMap((x) => {
    const r = x as Record<string, unknown>
    const [a, b, t] = [num(r.lat), num(r.lon), num(r.at)]
    if (a == null || b == null || t == null) return []
    const at = t < 1e12 ? t * 1000 : t
    const km = Math.hypot((a - lat) * 111, (b - lon) * 111 * Math.cos((lat * Math.PI) / 180))
    return km <= STATION_KM && now - at <= 100 * 60_000 && now - at > -15 * 60_000 ? [{ r, km, at }] : []
  })
  // da estação mais perto, a leitura mais nova
  const best = all.sort((p, q) => Math.round(p.km - q.km) || q.at - p.at)[0]
  if (!best) return null
  const wx = (typeof best.r.wx === 'string' ? best.r.wx : '').split(/\s+/).filter((t) => t && !t.includes('VC'))
  const covers = [...list(best.r.clouds).flatMap((c) => String((c as { cover?: unknown })?.cover ?? '')), String(best.r.cover ?? '')].flatMap((c) => COVER[c] ?? [])
  const at = { km: Math.round(best.km), at: best.at }
  if (wx.some((t) => /TS/.test(t))) return { code: 95, ...at }
  if (wx.some((t) => /SN|SG/.test(t))) return { code: 73, ...at }
  if (wx.some((t) => /RA|DZ|SH/.test(t))) return { code: 61, ...at }
  if (wx.some((t) => /FG/.test(t) && !/MI|BC|PR/.test(t))) return { code: 45, ...at }
  if (!covers.length) return null
  const top = Math.max(...covers)
  // “quase coberto” (5 a 7 partes de 8) só é nublado se os serviços também veem céu fechado
  return { code: top === 4 ? 3 : top === 3 ? (models === 3 || models == null ? 3 : 2) : top === 2 ? 2 : 0, ...at }
}

/** A correção dela: “agora está assim”. Vale por 3 horas. */
export interface SkyFix extends Record<string, unknown> { kind: SkyKind | null; at: number }
export const KIND_CODE: Record<SkyKind, number> = { sol: 0, nuvens: 2, nublado: 3, neblina: 45, chuva: 61, temporal: 95, neve: 73 }
export const FIX_HOURS = 3
export const fixedCode = (fix: SkyFix, now: number) => (fix.kind && now - fix.at < FIX_HOURS * 3600_000 && now >= fix.at - 60_000 ? KIND_CODE[fix.kind] : null)

/** De noite não se diz “sol”. */
const NIGHT_LABELS: Partial<Record<SkyKind, string>> = { sol: 'céu limpo', nuvens: 'algumas nuvens' }
export const skyLabel = (code: number, night = false) => (night && NIGHT_LABELS[skyKind(code)]) || SKY_LABELS[skyKind(code)]

export const SKY_LABELS: Record<SkyKind, string> = { sol: 'sol', nuvens: 'sol com nuvens', nublado: 'nublado', neblina: 'neblina', chuva: 'chuva', temporal: 'temporal', neve: 'neve' }

/** A partir de quanto (chance em %) uma hora conta como de chuva. */
export const RAIN_AT = 55
/** O dia “de chuva”: o tempo do dia é de chuva e a chance é boa. */
export const isRainy = (d: Pick<DayWeather, 'code' | 'rain'>) => ['chuva', 'temporal'].includes(skyKind(d.code)) && d.rain >= RAIN_AT
export const isDry = (d: Pick<DayWeather, 'rain'>) => d.rain < 35
export const HOT = 28
export const COLD = 18
export const STRONG_UV = 6

/** Lê a resposta do serviço; qualquer coisa fora do esperado vira “sem clima”. */
export function parseWeather(raw: unknown): Weather | null {
  const r = raw as { current?: Record<string, unknown>; hourly?: Record<string, unknown>; daily?: Record<string, unknown> } | null
  const temp = num(r?.current?.temperature_2m)
  const code = num(r?.current?.weather_code)
  const dates = list(r?.daily?.time)
  if (temp == null || code == null || !dates.length) return null
  const at = (k: string, i: number) => num(list(r?.daily?.[k])[i])
  const text = (k: string, i: number) => { const v = list(r?.daily?.[k])[i]; return typeof v === 'string' ? v : null }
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
    return [{ date: d, code: at('weather_code', i) ?? 0, max: Math.round(max), min: Math.round(min), rain: at('precipitation_probability_max', i) ?? 0, uv: at('uv_index_max', i), hours: hours.get(d) ?? [], sunrise: text('sunrise', i), sunset: text('sunset', i) }]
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
  return start ? `${skyLabel(w.code, !w.isDay)} · chuva às ${hour(start.time)}` : skyLabel(w.code, !w.isDay)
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
