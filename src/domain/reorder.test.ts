import { describe, expect, it } from 'vitest'
import { moveItem } from './reorder'

const apply = <T extends { id: string; position: number }>(list: T[], changes: { id: string; position: number }[]) =>
  list.map((x) => ({ ...x, position: changes.find((c) => c.id === x.id)?.position ?? x.position })).sort((a, b) => a.position - b.position).map((x) => x.id)

describe('mudar a ordem', () => {
  const list = [
    { id: 'a', position: 0 },
    { id: 'b', position: 1 },
    { id: 'c', position: 2 },
  ]
  it('mexe só no item movido quando há espaço', () => {
    const ch = moveItem(list, 'c', 0)
    expect(ch).toEqual([{ id: 'c', position: -1 }])
    expect(apply(list, ch)).toEqual(['c', 'a', 'b'])
    expect(apply(list, moveItem(list, 'a', 1))).toEqual(['b', 'a', 'c'])
    expect(apply(list, moveItem(list, 'a', 2))).toEqual(['b', 'c', 'a'])
  })
  it('renumera quando todos têm a mesma posição', () => {
    const same = list.map((x) => ({ ...x, position: 0 }))
    expect(apply(same, moveItem(same, 'c', 1))).toEqual(['a', 'c', 'b'])
  })
  it('não muda nada ao soltar no mesmo lugar', () => {
    expect(moveItem(list, 'b', 1)).toEqual([])
  })
})
