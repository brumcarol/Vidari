import { describe, expect, it } from 'vitest'
import type { Poem } from './entities'
import { analyzePoem, collectionPoems, diffLines, duplicateOf, matchesPoem, nextVersionNumber, perMonth, poemName, repeatedWords, rhymeKey, rhymeScheme, sortPoems, stanzas, topWords, verseSyllables, wordSyllables } from './poems'

const poem = (o: Partial<Poem>): Poem => ({ id: 'p', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', editedAt: '2026-01-01T00:00:00Z', title: null, body: '', status: 'rascunho', category: null, tags: [], favorite: false, archived: false, style: {}, cover: null, refs: [], favLines: [], reading: {}, caret: null, position: 0, ...o })

describe('Caderno de Poemas', () => {
  it('o nome é o título, senão o primeiro verso', () => {
    expect(poemName({ title: 'Maré', body: 'x' })).toBe('Maré')
    expect(poemName({ title: '  ', body: '\n\n  o vento sabe\nmais' })).toBe('o vento sabe')
    expect(poemName({ title: null, body: '' })).toBe('Sem título')
  })

  it('estrofes respeitam as linhas em branco e guardam os espaços dos versos', () => {
    const body = 'um\n   dois\n\n\ntrês\n'
    expect(stanzas(body)).toEqual([['um', '   dois'], ['três']])
  })

  it('conta sílabas das palavras', () => {
    expect(wordSyllables('casa')).toBe(2)
    expect(wordSyllables('poesia')).toBe(4)
    expect(wordSyllables('coração')).toBe(3)
    expect(wordSyllables('pai')).toBe(1)
    expect(wordSyllables('saída')).toBe(3)
    expect(wordSyllables('quero')).toBe(2)
    expect(wordSyllables('ideia')).toBe(3)
  })

  it('conta sílabas poéticas: elisão e até a última tônica', () => {
    // mi-nha-ter-ra-tem-pal-mei-(ras) = 7
    expect(verseSyllables('Minha terra tem palmeiras')).toBe(7)
    // o vento sabe: o-ven-to-sa-(be) = 4
    expect(verseSyllables('o vento sabe')).toBe(4)
    // de amor: d'a-mor = 2
    expect(verseSyllables('de amor')).toBe(2)
  })

  it('acha repetições sem contar palavras de ligação', () => {
    const r = repeatedWords('o mar e o MAR\nde novo o mar, e a casa')
    expect(r).toEqual([{ word: 'mar', count: 3 }])
    const a = analyzePoem('noite clara\nnoite fria\n\nsó eu')
    expect(a.stanzas).toEqual([2, 1])
    expect(a.sameStart[0]).toEqual({ word: 'noite', count: 2 })
  })

  it('compara versões verso a verso', () => {
    expect(diffLines('a\nb\nc', 'a\nx\nc')).toEqual([
      { op: 'same', text: 'a' },
      { op: 'del', text: 'b' },
      { op: 'add', text: 'x' },
      { op: 'same', text: 'c' },
    ])
  })

  it('versões numeradas por poema', () => {
    expect(nextVersionNumber([{ poemId: 'p', number: 2 }, { poemId: 'q', number: 9 }], 'p')).toBe(3)
    expect(nextVersionNumber([], 'p')).toBe(1)
  })

  it('busca no título, no texto e nas etiquetas, sem acento', () => {
    const p = poem({ title: 'Maré', body: 'a água vai embora', tags: ['saudade'] })
    expect(matchesPoem(p, 'agua')).toBe(true)
    expect(matchesPoem(p, 'mare saudade')).toBe(true)
    expect(matchesPoem(p, 'fogo')).toBe(false)
  })

  it('ordena por edição, criação ou título', () => {
    const a = poem({ id: 'a', title: 'Beta', createdAt: '2026-01-02T00:00:00Z', editedAt: '2026-03-01T00:00:00Z' })
    const b = poem({ id: 'b', title: 'Alfa', createdAt: '2026-01-03T00:00:00Z', editedAt: '2026-02-01T00:00:00Z' })
    expect(sortPoems([b, a], 'editado').map((x) => x.id)).toEqual(['a', 'b'])
    expect(sortPoems([a, b], 'criado').map((x) => x.id)).toEqual(['b', 'a'])
    expect(sortPoems([a, b], 'titulo').map((x) => x.id)).toEqual(['b', 'a'])
  })

  it('duplicar copia o texto sem a Minha leitura e sem favoritar', () => {
    const d = duplicateOf(poem({ title: 'Maré', body: 'x\n\n  y', favorite: true, reading: { porque: 'praia' } }), '2026-12-14T00:00:00Z')
    expect(d.title).toBe('Maré (cópia)')
    expect(d.body).toBe('x\n\n  y')
    expect(d.favorite).toBe(false)
    expect(d.reading).toEqual({})
  })

  it('coleção mostra os poemas na ordem dela, sem os da Lixeira', () => {
    const ps = [poem({ id: 'a' }), poem({ id: 'b', deletedAt: 'x' }), poem({ id: 'c' })]
    expect(collectionPoems({ poemIds: ['c', 'b', 'a'] }, ps).map((p) => p.id)).toEqual(['c', 'a'])
  })

  it('palavras que mais aparecem e poemas por mês', () => {
    expect(topWords(['mar e sol', 'o mar azul', 'sol'])).toEqual([
      { word: 'mar', count: 2 },
      { word: 'sol', count: 2 },
    ])
    const m = perMonth(['2026-12-01T12:00:00Z', '2026-11-15T12:00:00Z', '2026-12-10T12:00:00Z'], 3, new Date(2026, 11, 14))
    expect(m.map((x) => x.count)).toEqual([0, 1, 2])
  })
})

describe('Oficina: rimas no fim do verso', () => {
  it('acha o som da rima a partir da sílaba forte', () => {
    expect(rhymeKey('embora')).toBe('ora')
    expect(rhymeKey('agora')).toBe('ora')
    expect(rhymeKey('coração')).toBe(rhymeKey('mão'))
    expect(rhymeKey('amor')).toBe('or')
    expect(rhymeKey('flor')).toBe('or')
    expect(rhymeKey('areia')).toBe(rhymeKey('veia'))
    expect(rhymeKey('lâmpada')).toBe('ampada')
    expect(rhymeKey('quero')).toBe('ero')
  })
  it('monta o esquema (A, B…) só com os versos que rimam', () => {
    expect(rhymeScheme(['o mar vai embora', 'e volta agora', 'ninguém sabe', 'o meu amor', 'é uma flor'])).toEqual(['A', 'A', null, 'B', 'B'])
    expect(rhymeScheme(['', 'sol'])).toEqual([null, null])
  })
})
