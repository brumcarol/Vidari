import { describe, expect, it } from 'vitest'
import { applyMark, blocksToPlain, clearMarks, hasContent, joinMarks, markRuns, shiftMarks, splitMarks, styleAt } from './studies'

describe('estilos de pedaços do texto', () => {
  it('põe e tira cor num trecho', () => {
    const m = applyMark(undefined, 10, 2, 5, { c: '#f00' })
    expect(m).toEqual([{ s: 2, e: 5, c: '#f00' }])
    expect(applyMark(m, 10, 3, 4, { b: true })).toEqual([{ s: 2, e: 3, c: '#f00' }, { s: 3, e: 4, c: '#f00', b: true }, { s: 4, e: 5, c: '#f00' }])
    expect(clearMarks(m, 10, 0, 10)).toBeUndefined()
    expect(styleAt(m, 10, 2, 5)).toEqual({ c: '#f00' })
    expect(styleAt(m, 10, 1, 5)).toEqual({})
  })
  it('anda junto quando digita antes e apaga junto', () => {
    const m = [{ s: 4, e: 9, c: '#f00' }]
    expect(shiftMarks(m, 'Uma frase azul', 'XUma frase azul')).toEqual([{ s: 5, e: 10, c: '#f00' }])
    expect(shiftMarks(m, 'Uma frase azul', 'Uma azul')).toBeUndefined()
    expect(shiftMarks(m, 'Uma frase azul', 'Uma fraaase azul')).toEqual([{ s: 4, e: 11, c: '#f00' }])
  })
  it('separa e junta no Enter e no Backspace', () => {
    const [a, b] = splitMarks([{ s: 2, e: 6, h: '#ff0' }], 8, 4)
    expect(a).toEqual([{ s: 2, e: 4, h: '#ff0' }])
    expect(b).toEqual([{ s: 0, e: 2, h: '#ff0' }])
    expect(joinMarks(a, 4, b, 4)).toEqual([{ s: 2, e: 6, h: '#ff0' }])
  })
  it('pedaços para desenhar', () => {
    expect(markRuns('abcdef', [{ s: 1, e: 3, u: true }]).map((r) => r.t)).toEqual(['a', 'bc', 'def'])
  })
  it('colunas contam como conteúdo', () => {
    const cols = [{ id: '1', type: 'columns' as const, text: '', kids: [[{ id: 'a', type: 'p' as const, text: 'oi' }], [{ id: 'b', type: 'p' as const, text: 'tchau' }]] }]
    expect(hasContent(cols)).toBe(true)
    expect(blocksToPlain(cols)).toContain('tchau')
  })
})
