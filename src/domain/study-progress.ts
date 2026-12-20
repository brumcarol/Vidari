/**
 * Acompanhamento dos estudos (horas por semana, meta e sequência), calculado das sessões feitas:
 * cada sessão é um compromisso do Calendário; “feita” é o registro do dia marcado.
 */
type Session = { id: string; startTime?: string | null; endTime?: string | null }
type Log = { eventId: string; date: string; done: boolean; deletedAt?: string | null }

const DAY = 864e5
const iso = (d: Date) => d.toISOString().slice(0, 10)
const parse = (s: string) => new Date(`${s}T12:00:00Z`)

export function sessionMinutes(s: Session): number {
  if (!s.startTime || !s.endTime) return 60
  const [ah, am] = s.startTime.split(':').map(Number) as [number, number]
  const [bh, bm] = s.endTime.split(':').map(Number) as [number, number]
  const m = bh * 60 + bm - (ah * 60 + am)
  return m > 0 ? m : 60
}

/** Minutos estudados em cada dia (só sessões marcadas como feitas). */
export function minutesByDay(sessions: Session[], logs: Log[]): Map<string, number> {
  const byId = new Map(sessions.map((s) => [s.id, s]))
  const out = new Map<string, number>()
  for (const l of logs) {
    if (!l.done || l.deletedAt) continue
    const s = byId.get(l.eventId)
    if (!s) continue
    out.set(l.date, (out.get(l.date) ?? 0) + sessionMinutes(s))
  }
  return out
}

/** Domingo da semana do dia. */
export function weekStart(day: string): string {
  const d = parse(day)
  return iso(new Date(d.getTime() - d.getUTCDay() * DAY))
}

/** As últimas `n` semanas (domingo a sábado), da mais antiga até a atual, com os minutos de cada uma. */
export function weeklyMinutes(byDay: Map<string, number>, today: string, n = 8): { start: string; minutes: number }[] {
  const cur = parse(weekStart(today)).getTime()
  const weeks = Array.from({ length: n }, (_, i) => ({ start: iso(new Date(cur - (n - 1 - i) * 7 * DAY)), minutes: 0 }))
  for (const [day, m] of byDay) {
    const w = weeks.find((x) => x.start === weekStart(day))
    if (w) w.minutes += m
  }
  return weeks
}

/** Dias seguidos com estudo, terminando hoje (ou ontem, se hoje ainda não teve). */
export function studyStreak(byDay: Map<string, number>, today: string): number {
  let d = parse(today).getTime()
  if (!byDay.get(iso(new Date(d)))) d -= DAY
  let n = 0
  while (byDay.get(iso(new Date(d)))) {
    n++
    d -= DAY
  }
  return n
}

export const hoursLabel = (min: number) => {
  if (!min) return '0 h'
  const h = Math.floor(min / 60)
  const m = min % 60
  return h ? (m ? `${h} h ${m}` : `${h} h`) : `${m} min`
}
