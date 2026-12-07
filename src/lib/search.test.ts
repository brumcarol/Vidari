import { describe, expect, it } from 'vitest'
import { deepText, matchesItem, matchesQuery } from './search'

describe('busca em tudo', () => {
  const film = { id: 'x1', title: 'A Origem', notes: null, cast: ['Leonardo DiCaprio'], tags: { direcao: ['Christopher Nolan'] }, characters: [{ name: 'Cobb' }], genreIds: ['g-acao'], poster: 'data:image/png;base64,AAAA', year: 2010 }

  it('acha diretor, personagem, elenco e ano, sem acento e em qualquer ordem', () => {
    expect(matchesItem(film, 'nolan')).toBe(true)
    expect(matchesItem(film, 'cobb')).toBe(true)
    expect(matchesItem(film, 'dicaprio 2010')).toBe(true)
    expect(matchesItem(film, 'origem')).toBe(true)
    expect(matchesItem(film, 'tarantino')).toBe(false)
  })

  it('não procura em ids nem em fotos', () => {
    expect(matchesItem(film, 'g-acao')).toBe(false)
    expect(deepText(film)).not.toContain('base64')
  })

  it('aceita textos extras, como o nome do gênero', () => {
    expect(matchesItem(film, 'ação', 'Ação')).toBe(true)
    expect(matchesQuery('Rua das Flores, 120', 'flores 120')).toBe(true)
  })

  it('busca vazia acha tudo', () => expect(matchesItem(film, '  ')).toBe(true))
})
