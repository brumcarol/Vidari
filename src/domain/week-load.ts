/** O peso de cada dia no Montar a rotina geral (29/12, prévia aprovada): soma dos minutos; o que não tem tempo anotado conta 15. */
export const NO_TIME_MIN = 15
export type LoadItem = { minutes?: number | null }
export const loadOf = (list: LoadItem[]) => list.reduce((n, x) => n + (x.minutes || NO_TIME_MIN), 0)
export type Level = 'leve' | 'médio' | 'pesado'
export const levelOf = (min: number): Level => (min <= 60 ? 'leve' : min <= 120 ? 'médio' : 'pesado')
/** 45 min, 1h, 2h05 */
export const loadLabel = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`)

export type ToPlace = LoadItem & { key: string; days: number[]; times: number }
/** Sugerir: cada coisa que falta vai para o dia mais leve em que ela ainda não está; no empate, o mais longe dos outros dias dela. */
export function suggestDays(items: ToPlace[], loads: number[]): Map<string, number[]> {
  const load = [...loads]
  const out = new Map<string, number[]>()
  const gap = (d: number, days: number[]) => (days.length ? Math.min(...days.map((x) => Math.min(Math.abs(x - d), 7 - Math.abs(x - d)))) : 0)
  for (const it of [...items].sort((a, b) => loadOf([b]) - loadOf([a]))) {
    const days = [...it.days]
    while (days.length < Math.min(7, it.times)) {
      const d = [0, 1, 2, 3, 4, 5, 6].filter((x) => !days.includes(x)).sort((a, b) => load[a]! - load[b]! || gap(b, days) - gap(a, days) || a - b)[0]!
      days.push(d)
      load[d]! += loadOf([it])
    }
    if (days.length > it.days.length) out.set(it.key, days.sort((a, b) => a - b))
  }
  return out
}
