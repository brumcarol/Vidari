import { describe, expect, it } from 'vitest'
import { agreeNow, climateKeyOf, dayFromHours, fixedCode, isOutdoor, isRainy, isWater, moodSky, nowLabel, parseReadings, parseStation, parseWeather, rainBetween, settleHours, shownCloud } from './weather'

const hours = Array.from({ length: 24 }, (_, i) => `2026-12-22T${String(i).padStart(2, '0')}:00`)
const raw = (code: number, wet: (h: number) => boolean) => ({
  current: { temperature_2m: 21.4, weather_code: code, is_day: 1 },
  hourly: { time: hours, temperature_2m: hours.map(() => 21), precipitation_probability: hours.map((_, i) => (wet(i) ? 80 : 5)), weather_code: hours.map(() => code) },
  daily: { time: ['2026-12-22'], weather_code: [code], temperature_2m_max: [24.6], temperature_2m_min: [18.2], precipitation_probability_max: [80], uv_index_max: [7] },
})

describe('clima', () => {
  it('lê a resposta e descarta o que não serve', () => {
    const w = parseWeather(raw(61, () => true))!
    expect(w.temp).toBe(21)
    expect(w.days[0]).toMatchObject({ max: 25, min: 18, rain: 80, uv: 7 })
    expect(w.days[0]!.hours).toHaveLength(24)
    expect(parseWeather(null)).toBeNull()
    expect(parseWeather({ error: true })).toBeNull()
  })
  it('diz até quando ou a partir de quando chove', () => {
    expect(nowLabel(parseWeather(raw(61, (h) => h < 22))!, '2026-12-22', '18:30')).toBe('chuva até as 22h')
    expect(nowLabel(parseWeather(raw(61, () => true))!, '2026-12-22', '18:30')).toBe('chuva pelo resto do dia')
    expect(nowLabel(parseWeather(raw(0, (h) => h >= 15))!, '2026-12-22', '10:00')).toBe('sol · chuva às 15h')
    expect(nowLabel(parseWeather(raw(0, () => false))!, '2026-12-22', '10:00')).toBe('sol')
  })
  it('acha a chuva dentro do horário do compromisso', () => {
    const d = parseWeather(raw(61, (h) => h >= 15))!.days[0]
    expect(rainBetween(d, '14:00', '16:00')).toBe('15h')
    expect(rainBetween(d, '08:00', '10:00')).toBeNull()
    expect(rainBetween(undefined)).toBeNull()
  })
  it('reconhece o que é ao ar livre e o que é água', () => {
    expect(isOutdoor('Caminhada no parque')).toBe(true)
    expect(isOutdoor('Reunião')).toBe(false)
    expect(isWater('Beber água')).toBe(true)
  })
  it('agrupa o dia para o humor e para as roupas', () => {
    expect(moodSky([0, 30, 22])).toBe('sol')
    expect(moodSky([63, 30, 22])).toBe('chuva')
    expect(moodSky([3, 17, 10])).toBe('frio')
    expect(climateKeyOf({ max: 31, code: 0, rain: 0 })).toBe('calor')
    expect(isRainy({ code: 61, rain: 20 })).toBe(false)
  })
})

describe('o céu de agora (várias previsões)', () => {
  const r = (code: number, cloud: number | null, rain: number | null) => ({ code, cloud, rain })
  it('só é chuva se a maioria vê chuva caindo', () => {
    expect(agreeNow([r(61, 90, 0.8), r(1, 20, 0), r(0, 10, 0)])).toBe(0)
    expect(agreeNow([r(61, 90, 0.8), r(80, 95, 1), r(0, 10, 0)])).toBe(61)
    expect(agreeNow([r(51, 40, 0), r(51, 45, 0), r(51, 50, 0)])).toBe(2)
    expect(agreeNow([r(95, 90, 3), r(61, 90, 1), r(3, 90, 0)])).toBe(61)
  })
  it('sem chuva, vale a nuvem do meio', () => {
    expect(agreeNow([r(3, 100, 0), r(3, 95, 0), r(0, 0, 0)])).toBe(3)
    expect(agreeNow([r(0, 0, 0), r(2, 50, 0)])).toBe(0)
    expect(agreeNow([])).toBeNull()
  })
  it('a correção dela vale por 3 horas', () => {
    expect(fixedCode({ kind: 'chuva', at: 1000 }, 1000 + 2 * 3600_000)).toBe(61)
    expect(fixedCode({ kind: 'chuva', at: 1000 }, 1000 + 4 * 3600_000)).toBeNull()
    expect(fixedCode({ kind: null, at: 0 }, 5)).toBeNull()
  })
})

describe('o dia contado hora por hora', () => {
  const hs = (f: (h: number) => number) => Array.from({ length: 24 }, (_, i) => ({ time: `${String(i).padStart(2, '0')}:00`, code: f(i) }))
  it('uma pancada de madrugada não marca o dia', () => {
    expect(dayFromHours(hs((h) => (h < 5 ? 95 : 0)))).toEqual({ code: 0, note: null })
    expect(dayFromHours(hs((h) => (h >= 19 ? 61 : 2)))).toEqual({ code: 2, note: 'chuva à noite' })
    expect(dayFromHours(hs((h) => (h >= 13 && h < 20 ? 61 : 3)))).toEqual({ code: 61, note: null })
    expect(dayFromHours(hs((h) => (h >= 13 ? 95 : 3)))!.code).toBe(95)
    expect(dayFromHours([])).toBeNull()
  })
  it('nuvem alta e fina não fecha o céu', () => {
    expect(shownCloud(0, 0, 100, 100)).toBe(25)
    expect(shownCloud(90, 0, 0, 90)).toBe(90)
    expect(shownCloud(null, null, null, 40)).toBe(40)
  })
  it('junta os serviços em cada hora', () => {
    const one = (code: number, cloud: number, rain: number) => ({ code: hours.map(() => code), cloud: hours.map(() => cloud), rain: hours.map(() => rain) })
    const [a, b, c] = [one(61, 95, 0.8), one(1, 20, 0), one(0, 10, 0)]
    const multi = { hourly: { time: hours, weather_code_a: a.code, cloud_cover_a: a.cloud, precipitation_a: a.rain, weather_code_b: b.code, cloud_cover_b: b.cloud, precipitation_b: b.rain, weather_code_c: c.code, cloud_cover_c: c.cloud, precipitation_c: c.rain } }
    const w = settleHours(parseWeather(raw(61, () => false))!, parseReadings(multi, ['a', 'b', 'c']))
    expect(w.days[0]).toMatchObject({ code: 0, note: null })
    expect(settleHours(w, new Map())).toBe(w)
  })
})

describe('a estação do aeroporto', () => {
  const now = Date.parse('2026-12-28T17:00:00Z')
  const st = (over: object) => [{ lat: 10.1, lon: 20.1, at: now / 1000 - 600, wx: null, cover: null, clouds: [], ...over }]
  it('lê chuva, nuvens e céu limpo', () => {
    expect(parseStation(st({ wx: '-SHRA' }), 10, 20, now, 0)!.code).toBe(61)
    expect(parseStation(st({ wx: 'VCTS', clouds: [{ cover: 'SCT' }] }), 10, 20, now, 0)!.code).toBe(2)
    expect(parseStation(st({ cover: 'CAVOK' }), 10, 20, now, 3)).toMatchObject({ code: 0, km: 16 })
    expect(parseStation(st({ clouds: [{ cover: 'BKN' }] }), 10, 20, now, 2)!.code).toBe(2)
    expect(parseStation(st({ clouds: [{ cover: 'OVC' }] }), 10, 20, now, 0)!.code).toBe(3)
  })
  it('não usa leitura velha, longe ou estranha', () => {
    expect(parseStation(st({ at: now / 1000 - 3 * 3600, cover: 'OVC' }), 10, 20, now, 0)).toBeNull()
    expect(parseStation(st({ lat: 11.5, cover: 'OVC' }), 10, 20, now, 0)).toBeNull()
    expect(parseStation({ error: 'x' }, 10, 20, now, 0)).toBeNull()
  })
})
