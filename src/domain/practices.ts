import { addDaysISO } from '@/lib/format'
import { routineAppliesOn } from './day'
import type { DayPeriod, RoutineBlock } from './entities'
import { MOON4, moon4, type Moon4 } from './dreams'
import type { MoonPhaseName } from '@/lib/moon'
import { MOON_PHASE_NAMES } from '@/lib/moon'
import { routineFrequencyOf } from './routine'

/** As práticas da Espiritualidade (28/12) são atividades da rotina: o que muda aqui muda em todos os calendários. */
export type SpiritArea = 'bruxaria' | 'pombagira'
export const AREA_COLOR: Record<SpiritArea, string> = { bruxaria: '#6b4c9a', pombagira: '#8d2341' }
export const isPractice = (b: RoutineBlock, area?: SpiritArea) => !b.deletedAt && !b.onlyDate && (area ? b.spiritArea === area : !!b.spiritArea || b.spiritual || b.pillar === 'espiritualidade')

/** As quatro Luas do jeito que ela escolhe e os oito nomes guardados na atividade. */
export const namesOf4 = (l: Moon4): MoonPhaseName[] => MOON_PHASE_NAMES.filter((n) => moon4(n) === l)
export const moonsOf = (b: Pick<RoutineBlock, 'moonPhases'>): Moon4[] => MOON4.filter((l) => b.moonPhases?.some((n) => moon4(n) === l))
export const flipMoon = (names: string[], l: Moon4): string[] => (names.some((n) => moon4(n) === l) ? names.filter((n) => moon4(n) !== l) : [...names, ...namesOf4(l)])

const DAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const list = (xs: string[], word: string) => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} ${word} ${xs.at(-1)}`)
/** “todo sábado, na Lua minguante”, “todo dia”, “2 vezes na semana”. */
export function whenOf(b: Pick<RoutineBlock, 'frequency' | 'weekdays' | 'monthDays' | 'moonPhases' | 'target'>): string {
  const moons = moonsOf(b)
  const f = routineFrequencyOf(b)
  const days = [...b.weekdays].sort()
  const moon = moons.length && moons.length < 4 ? `na Lua ${list(moons.map((m) => m.toLowerCase()), 'ou')}` : ''
  const some = days.length > 0 && days.length < 7
  const day = some ? `${days.length === 1 && [0, 6].includes(days[0]!) ? 'todo' : 'toda'} ${list(days.map((d) => DAYS[d]!), 'e')}` : ''
  if (day || moon) return [day, moon].filter(Boolean).join(', ')
  if (f === 'diario' || days.length === 7) return 'todo dia'
  if (f === 'semanal') return moons.length ? 'todo dia' : `${b.target || 1} ${(b.target || 1) === 1 ? 'vez' : 'vezes'} na semana`
  const md = [...(b.monthDays ?? [])].sort((a, c) => a - c)
  return md.length ? `${md.length === 1 ? 'dia' : 'dias'} ${list(md.map(String), 'e')} do mês` : `${b.target || 1} ${(b.target || 1) === 1 ? 'vez' : 'vezes'} no mês`
}

/** Entram sozinhas no calendário: têm dia da semana ou fase da Lua. */
export const isAutomatic = (b: RoutineBlock) => !!b.moonPhases?.length || (b.weekdays.length > 0 && b.weekdays.length < 7)

/** Os próximos dias em que acontece mesmo (dia e Lua juntos). */
export function nextDates(b: RoutineBlock, n: number, from: string, days = 400): string[] {
  const out: string[] = []
  for (let i = 0, d = from; i < days && out.length < n; i++, d = addDaysISO(d, 1)) if (routineAppliesOn(b, d)) out.push(d)
  return out
}

/* ---------- O turno de cada coisa ---------- */

export type Slot = DayPeriod | 'sem'
export const slotOfTime = (t: string): DayPeriod => (Number(t.slice(0, 2)) < 12 ? 'manha' : Number(t.slice(0, 2)) < 18 ? 'tarde' : 'noite')
/** A chave do turno num dia da semana (ou do mês, com `m` na frente); sem o dia, vale para todos. */
export const slotKey = (key: string, day?: number, month = false) => (day === undefined ? key : `${key}@${month ? 'm' : ''}${day}`)
/** Os nomes com que uma atividade pode ter sido guardada: ela mesma, a tarefa da casa, o cuidado de beleza ou a mini rotina. */
export const slotKeysOf = (b: Pick<RoutineBlock, 'id' | 'houseTaskId' | 'beautyTaskId' | 'steps' | 'startTime' | 'frequency'>): string[] => {
  const mini = b.steps?.length === 1 ? b.steps[0]!.miniId : null
  return [`r:${b.id}`, ...(b.houseTaskId ? [`tarefa:${b.houseTaskId}`] : []), ...(b.beautyTaskId ? [`tarefa:${b.beautyTaskId}`] : []), ...(mini ? [`mini:${mini}`] : [])]
}
/** O que vale numa data: a escolha daquele dia passa na frente da escolha para todos os dias. */
export function periodsOn(items: Record<string, DayPeriod>, iso: string, routine: RoutineBlock[]): Record<string, DayPeriod> {
  const wd = new Date(`${iso}T12:00:00`).getDay()
  const md = Number(iso.slice(8))
  const out = { ...items }
  const pick = (keys: string[]) => {
    for (const k of keys) {
      const v = items[slotKey(k, md, true)] ?? items[slotKey(k, wd)] ?? items[k]
      if (v) return v
    }
  }
  for (const b of routine) {
    const v = pick(slotKeysOf(b))
    if (v) out[`r:${b.id}`] = v
  }
  for (const k of Object.keys(items)) {
    const [base, day] = k.split('@')
    if (day === String(wd) && base!.startsWith('w:')) out[base!] = items[k]!
  }
  return out
}
