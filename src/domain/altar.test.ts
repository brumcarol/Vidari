import { expect, it } from 'vitest'
import { candleLeaves, goodToday, leavesOfDate, moonFamily } from './altar'
import type { SpiritNode } from './entities'

const node = (p: Partial<SpiritNode>) => ({ kind: 'pratica', book: 'bruxaria-sombras', meta: {}, status: null, ...p }) as SpiritNode
it('boas para hoje: a Lua e o dia marcados na folha, juntos', () => {
  const n = node({ meta: { phases: ['Lua minguante'], weekdays: [2, 5] } })
  expect(goodToday(n, 'Minguante gibosa', 2)).toEqual(['Lua minguante', 'Terça'])
  expect(goodToday(n, 'Lua cheia', 5)).toEqual(['Sexta'])
  expect(goodToday(n, 'Lua cheia', 1)).toEqual([])
  // quem marcou só o quarto crescente não vale para a crescente toda
  expect(goodToday(node({ meta: { phases: ['Quarto crescente'] } }), 'Lua crescente', 1)).toEqual([])
  expect(goodToday(node({ meta: { phases: ['Quarto crescente'] } }), 'Quarto crescente', 1)).toEqual(['Lua crescente'])
})
it('as Luas viram quatro famílias', () => {
  expect(['Lua nova', 'Crescente gibosa', 'Lua cheia', 'Quarto minguante'].map(moonFamily)).toEqual(['Lua nova', 'Lua crescente', 'Lua cheia', 'Lua minguante'])
})
it('só as folhas dos Livros das Sombras acendem a vela', () => {
  const list = [node({}), node({ kind: 'capitulo' }), node({ book: 'bruxaria-grimorio', kind: 'pagina' }), node({ book: 'taro', kind: 'pagina' }), node({ book: 'taro', kind: 'carta' }), node({ status: 'arquivado' })]
  expect(candleLeaves(list)).toEqual([list[0], list[3]])
})
it('boas para hoje: o nome da folha e o que ela ligou também contam', () => {
  expect(goodToday(node({ title: 'Ritual de terça-feira' }), 'Lua cheia', 2)).toEqual(['Terça'])
  expect(goodToday(node({ title: 'Banho' }), 'Quarto minguante', 1, ['Lua minguante'])).toEqual(['Lua minguante'])
  expect(goodToday(node({ title: 'A terça parte' }), 'Lua cheia', 2)).toEqual([])
})
it('as folhas da data: as que moram dentro dela, as do plano do ano e as com o nome dela', () => {
  const c = node({ id: 'c', kind: 'celebracao', title: 'Yule' })
  const list = [c, node({ id: 'cap', kind: 'capitulo', meta: { of: 'c' } }), node({ id: 'a', title: 'A', parentId: 'cap' }), node({ id: 'b', title: 'B' }), node({ id: 'd', title: 'Pão de Yule' }), node({ id: 'e', title: 'Outra' })]
  const recs = [{ kind: 'ano', nodeId: 'c', year: 2026, nodeIds: ['b'] }] as never
  expect(leavesOfDate(c, list, recs, 2026).map((n) => n.id)).toEqual(['a', 'b', 'd'])
})
