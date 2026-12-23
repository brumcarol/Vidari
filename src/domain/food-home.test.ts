import { expect, test } from 'vitest'
import { homeCatOf } from './food'

test('limpeza e higiene vão para o geral da casa; comida não', () => {
  expect(homeCatOf('Detergente')).toBe('limpeza')
  expect(homeCatOf('Água sanitária')).toBe('limpeza')
  expect(homeCatOf('Papel higiênico')).toBe('banheiro')
  expect(homeCatOf('Sabão em pó')).toBe('lavanderia')
  for (const x of ['Arroz', 'Pão', 'Leite', 'Água de coco', 'Tomate', 'Panqueca']) expect(homeCatOf(x)).toBeNull()
})
