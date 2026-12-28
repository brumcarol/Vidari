import type { Person } from './entities'
import type { QuickParse } from './quick-write'
import { fold } from '@/lib/search'
import { dateShort } from '@/lib/format'

/** Caixa de entrada (28/12): para onde cada anotação parece querer ir. Sem certeza, não sugere nada. */
export type SuggestTo = 'calendario' | 'compras' | 'financas' | 'assistir' | 'poemas' | 'pessoas' | 'pendencias'
export interface Suggestion { to: SuggestTo; place: string; detail: string; title: string; personId?: string }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const INFINITIVE = /^(ligar|pagar|marcar|mandar|enviar|resolver|consertar|trocar|lavar|limpar|arrumar|organizar|buscar|levar|devolver|responder|escrever|imprimir|cancelar|renovar|agendar|pesquisar|falar|pedir|separar|guardar|costurar|regar|terminar|fazer|ver se|verificar|conferir|lembrar)\b/

export function suggestFor(title: string, p: QuickParse, people: Pick<Person, 'id' | 'name'>[], today: string): Suggestion | null {
  const raw = title.replace(/\s+/g, ' ').trim()
  const f = fold(raw)
  if (p.kind === 'compromisso') return { to: 'calendario', place: 'Calendário', title: p.event.title, detail: `Compromisso, ${p.event.date === today ? 'hoje' : dateShort(p.event.date, today)}${p.event.time ? ` às ${p.event.time}` : ''}` }
  if (p.kind === 'gasto' && p.expense.amount) return { to: 'financas', place: 'Finanças', title: p.expense.what ?? p.expense.where ?? 'Gasto', detail: `Gasto de ${p.expense.amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}` }
  if (p.kind === 'compra' && p.buy.length) return { to: 'compras', place: 'Compras', title: p.buy.join(', '), detail: 'Na lista de compras' }
  const film = raw.match(/^(?:quero |preciso )?(?:ver|assistir)(?: a| o| ao| à)? (?:aquel[ea] |ess[ea] |um |uma )?((?:filme|s[ée]rie)\b.*|.+\b(?:filme|s[ée]rie)\b.*)$/i)
  if (film) return { to: 'assistir', place: 'Assistir', title: cap(film[1]!.replace(/^(?:filme|s[ée]rie)\s+(?:d[aeo]s?\s+)?(?=\S)/i, '')), detail: /s[ée]rie/i.test(raw) ? 'Série, quero ver' : 'Filme, quero ver' }
  // o nome de uma pessoa dela no começo da frase, contando algo
  const who = people.filter((x) => { const n = fold(x.name); return n.length > 1 && (f === n || f.startsWith(`${n} `)) }).sort((a, b) => b.name.length - a.name.length)[0]
  if (who && f !== fold(who.name)) return { to: 'pessoas', place: 'Pessoas', title: raw, detail: `O que ${who.name} me contou`, personId: who.id }
  if (INFINITIVE.test(f)) return { to: 'pendencias', place: 'Pendências', title: cap(raw), detail: 'Tarefa sem prazo' }
  if (/\b(verso|poema)\b/.test(f) || (/\b(parece|como se|feito um|feito uma)\b/.test(f) && raw.length < 160)) return { to: 'poemas', place: 'Poemas', title: raw, detail: 'Fragmento' }
  return null
}
