import { expect, it } from 'vitest'
import { candleLeaves, goodToday, moonFamily } from './altar'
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
