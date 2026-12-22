import { describe, expect, it } from 'vitest'
import { filterTrash, purgeNote, toTrashItems, TRASHABLE } from './trash'

const kind = (c: string) => TRASHABLE.find((k) => k.c === c)!
const row = (id: string, deletedAt: string, extra: Record<string, unknown>) => ({ id, deletedAt, ...extra })

describe('Lixeira geral', () => {
  const items = toTrashItems(
    [
      { kind: kind('tasks'), records: [row('t1', '2026-12-10T10:00:00Z', { title: 'Trocar a lâmpada', area: 'casa' })] },
      { kind: kind('books'), records: [row('b1', '2026-12-12T10:00:00Z', { title: 'Duna' })] },
      { kind: kind('reviews'), records: [row('r1', '2026-12-11T10:00:00Z', { targetType: 'livro', targetId: 'b1' })] },
      { kind: kind('titles'), records: [row('s1', '2026-12-09T10:00:00Z', { title: 'Dark', kind: 'serie' })] },
    ],
    new Map([['b1', 'Duna']]),
  )

  it('nome, tipo, página de origem e a mais recente primeiro', () => {
    expect(items.map((i) => i.name)).toEqual(['Duna', 'Avaliação de livro: Duna', 'Trocar a lâmpada', 'Dark'])
    expect(items[2]).toMatchObject({ type: 'Tarefa', module: 'Casa' })
    expect(items[1]).toMatchObject({ module: 'Diário de leitura', page: 'biblioteca-avaliacoes' })
    expect(items[3]).toMatchObject({ type: 'Filme ou série', module: 'Séries' })
  })

  it('busca sem acento, filtro de página e de tipo', () => {
    expect(filterTrash(items, 'lampada', '', '').map((i) => i.record.id)).toEqual(['t1'])
    expect(filterTrash(items, '', 'Casa', '').length).toBe(1)
    expect(filterTrash(items, '', '', 'Livro').map((i) => i.record.id)).toEqual(['b1'])
    expect(filterTrash(items, 'duna', '', 'Avaliação').map((i) => i.record.id)).toEqual(['r1'])
  })

  it('avisa o que vai junto ao apagar para sempre', () => {
    expect(purgeNote('genres')).toMatch(/subgêneros/)
    expect(purgeNote('books')).toBe('')
  })
})
