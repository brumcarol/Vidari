import type { SpiritNode } from './entities'
import { inDeckBook } from './spirit'
import type { MoonPhaseName } from '@/lib/moon'

const WEEKDAY = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
/** As folhas que ela pode escolher ao acender a vela: práticas, rituais e folhas dos Livros das Sombras. */
export const candleLeaves = (nodes: SpiritNode[]) => nodes.filter((n) => (n.kind === 'pratica' || n.kind === 'pagina' || n.kind === 'ficha') && n.status !== 'arquivado' && (n.book.endsWith('-sombras') || inDeckBook(n)))
/** As quatro Luas: a gibosa e o quarto entram na crescente ou na minguante. */
export const moonFamily = (name: string) => (name === 'Lua nova' || name === 'Lua cheia' ? name : /crescente/i.test(name) ? 'Lua crescente' : 'Lua minguante')

/** Por que esta folha é boa para hoje: a Lua e o dia da semana que ela marcou nas propriedades da folha. */
export function goodToday(n: SpiritNode, moon: MoonPhaseName, weekday: number): string[] {
  const phases = Array.isArray(n.meta.phases) ? (n.meta.phases as string[]) : []
  const days = Array.isArray(n.meta.weekdays) ? (n.meta.weekdays as number[]) : []
  return [phases.some((p) => p === moon || moonFamily(p) === p && p === moonFamily(moon)) ? moonFamily(moon) : '', days.includes(weekday) ? WEEKDAY[weekday]! : ''].filter(Boolean)
}
export const weekdayName = (n: number) => WEEKDAY[n]!
