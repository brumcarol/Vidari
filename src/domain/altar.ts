import type { SpiritNode, SpiritRecord } from './entities'
import { inDeckBook } from './spirit'
import type { MoonPhaseName } from '@/lib/moon'

const fold = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const has = (text: string, word: string) => new RegExp(`(^|[^a-z])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z])`).test(text)

const WEEKDAY = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
/** As folhas que ela pode escolher ao acender a vela: práticas, rituais e folhas dos Livros das Sombras. */
export const candleLeaves = (nodes: SpiritNode[]) => nodes.filter((n) => (n.kind === 'pratica' || n.kind === 'pagina' || n.kind === 'ficha') && n.status !== 'arquivado' && (n.book.endsWith('-sombras') || inDeckBook(n)))
/** As quatro Luas: a gibosa e o quarto entram na crescente ou na minguante. */
export const moonFamily = (name: string) => (name === 'Lua nova' || name === 'Lua cheia' ? name : /crescente/i.test(name) ? 'Lua crescente' : 'Lua minguante')

/** Por que esta folha é boa para hoje: a Lua e o dia da semana que ela marcou na folha, escreveu no nome ou ligou como propriedade. */
export function goodToday(n: SpiritNode, moon: MoonPhaseName, weekday: number, linked: string[] = []): string[] {
  const phases = Array.isArray(n.meta.phases) ? (n.meta.phases as string[]) : []
  const days = Array.isArray(n.meta.weekdays) ? (n.meta.weekdays as number[]) : []
  const family = moonFamily(moon)
  const names = [n.title ?? '', ...linked].map(fold)
  const day = fold(WEEKDAY[weekday]!)
  const byMoon = phases.some((p) => p === moon || (moonFamily(p) === p && p === family)) || names.some((t) => has(t, fold(family)) || has(t, fold(moon)))
  const byDay = days.includes(weekday) || names.some((t) => t === day || has(t, weekday === 0 || weekday === 6 ? day : `${day}-feira`) || has(t, `${day} feira`))
  return [byMoon ? family : '', byDay ? WEEKDAY[weekday]! : ''].filter(Boolean)
}

/** As folhas de um Sabá ou Esbá: as dele nos livros e as que moram dentro delas, as que ela pôs no plano do ano e as que levam o nome dele. */
export function leavesOfDate(c: SpiritNode, nodes: SpiritNode[], records: SpiritRecord[], year: number): SpiritNode[] {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const planned = new Set(records.filter((r) => r.kind === 'ano' && r.nodeId === c.id && r.year === year).flatMap((r) => r.nodeIds))
  const name = fold(c.title)
  const inside = (n: SpiritNode) => {
    const seen = new Set<string>()
    for (let x: SpiritNode | undefined = n; x && !seen.has(x.id); x = byId.get(x.parentId ?? '')) {
      if (x.meta.of === c.id) return true
      seen.add(x.id)
    }
    return false
  }
  return nodes.filter((n) => (n.kind === 'pratica' || n.kind === 'pagina' || n.kind === 'ficha') && n.status !== 'arquivado' && (planned.has(n.id) || inside(n) || (name.length > 3 && has(fold(n.title), name))))
}
export const weekdayName = (n: number) => WEEKDAY[n]!
