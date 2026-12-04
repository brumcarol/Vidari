import { describe, expect, it } from 'vitest'
import type { Franchise, Genre, Review, Season, Title } from './entities'
import { countLine, genreCount, genrePair, topGenresOf } from './genres'
import { answeredCount, answeredList, stepsFor } from './review-questions'
import { findReview, nextEpisode, reviewLabel, statusPatch, titleCounts, toggleEpisode, toWrite, watchNext, yearStats } from './watch'

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const base = { createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }
const seasons = (...eps: number[]): Season[] => eps.map((n, i) => ({ id: `s${i + 1}`, number: i + 1, episodes: Array.from({ length: n }, (_, j) => ({ id: `s${i + 1}e${j + 1}`, number: j + 1, watched: false })) }))
const title = (n: number, p: Partial<Title> = {}): Title => ({ ...base, id: ID(n), kind: 'filme', title: `T${n}`, status: 'quero', genreIds: [], seasons: [], characters: [], soundtrack: [], favorites: [], position: n, ...p })
const review = (p: Partial<Review>): Review => ({ ...base, id: ID(900 + Math.floor(Math.random() * 99)), targetType: 'filme', targetId: ID(1), status: 'feita', feelings: [], answers: {}, aspects: {}, links: [], ...p })
const genre = (n: number, name: string, parentId: string | null = null): Genre => ({ ...base, id: ID(500 + n), name, parentId, appliesTo: ['filme', 'serie', 'livro'], vibe: [], refs: [], answers: {}, music: [], favorite: false, position: n })

describe('Assistir: status e episódios', () => {
  it('conta os status', () => {
    expect(titleCounts([title(1), title(2, { status: 'assistindo' }), title(3, { status: 'finalizado' })])).toMatchObject({ todos: 3, quero: 1, assistindo: 1, finalizado: 1 })
  })
  it('a troca de status põe as datas sem apagar as que já existem', () => {
    expect(statusPatch({ startedOn: null, finishedOn: null }, 'finalizado', '2026-12-04')).toEqual({ status: 'finalizado', startedOn: '2026-12-04', finishedOn: '2026-12-04' })
    expect(statusPatch({ startedOn: '2026-11-01', finishedOn: null }, 'assistindo', '2026-12-04')).toEqual({ status: 'assistindo', startedOn: '2026-11-01' })
  })
  it('primeiro episódio → Assistindo; último → Finalizada; desmarcar volta para Assistindo', () => {
    let t = title(1, { kind: 'serie', seasons: seasons(2, 1) })
    t = { ...t, ...toggleEpisode(t, 's1', 's1e1', '2026-12-01') }
    expect(t.status).toBe('assistindo')
    expect(t.startedOn).toBe('2026-12-01')
    expect(nextEpisode(t.seasons)?.episode.id).toBe('s1e2')
    t = { ...t, ...watchNext(t, '2026-12-02')! }
    t = { ...t, ...watchNext(t, '2026-12-03')! }
    expect(t.status).toBe('finalizado')
    expect(t.finishedOn).toBe('2026-12-03')
    expect(watchNext(t, '2026-12-04')).toBeNull()
    t = { ...t, ...toggleEpisode(t, 's2', 's2e1', '2026-12-04') }
    expect(t.status).toBe('assistindo')
    expect(t.seasons[1]!.episodes[0]!.watchedOn).toBeNull()
  })
})

describe('Avaliações: o que falta escrever', () => {
  const s = title(1, { kind: 'serie', status: 'assistindo', seasons: seasons(2, 2) })
  s.seasons[0]!.episodes.forEach((e) => ((e.watched = true), (e.watchedOn = '2026-12-02')))
  const f1 = title(2, { status: 'finalizado', franchiseId: ID(50), franchiseOrder: 2, finishedOn: '2026-12-01' })
  const f2 = title(3, { status: 'finalizado', franchiseId: ID(50), franchiseOrder: 1, finishedOn: '2026-11-20' })
  const fr: Franchise = { ...base, id: ID(50), name: 'Saga', position: 0 }

  it('temporada vista inteira, filmes finalizados e a franquia inteira', () => {
    const list = toWrite([s, f1, f2], [fr], [])
    expect(list.map((x) => x.label)).toEqual(expect.arrayContaining(['T1 · Temporada 1', 'T2', 'T3', 'Saga']))
    expect(list).toHaveLength(4)
  })
  it('avaliação feita sai da lista; rascunho continua, marcado como começado e primeiro', () => {
    const list = toWrite([s, f1, f2], [fr], [review({ targetId: f1.id }), review({ targetId: f2.id, status: 'rascunho' })])
    expect(list.map((x) => x.label)).not.toContain('T2')
    expect(list[0]).toMatchObject({ label: 'T3', draft: true })
  })
  it('filtra por tipo', () => {
    expect(toWrite([s, f1, f2], [fr], [], 'serie').map((x) => x.label)).toEqual(['T1 · Temporada 1'])
  })
  it('acha a avaliação pela temporada e pelo episódio', () => {
    const rs = [review({ targetType: 'temporada', targetId: s.id, season: 1 }), review({ targetType: 'episodio', targetId: s.id, season: 1, episode: 2 })]
    expect(findReview(rs, { targetType: 'temporada', targetId: s.id, season: 1 })).toBe(rs[0])
    expect(findReview(rs, { targetType: 'episodio', targetId: s.id, season: 1, episode: 2 })).toBe(rs[1])
    expect(findReview(rs, { targetType: 'episodio', targetId: s.id, season: 1, episode: 1 })).toBeNull()
  })
  it('rótulo diz a posição na franquia', () => {
    expect(reviewLabel(review({ targetId: f1.id }), [s, f1, f2], [fr]).kind).toBe('filme 2 de 2 da franquia')
    expect(reviewLabel(review({ targetType: 'episodio', targetId: s.id, season: 1, episode: 2 }), [s], []).label).toBe('T1 · T1 E2')
  })
  it('o seu ano: vistos e nota média', () => {
    const y = yearStats([{ ...f1, rating: 4 }, { ...f2, rating: 3 }, title(9, { status: 'finalizado', finishedOn: '2025-05-01' })], '2026')
    expect(y).toMatchObject({ filmes: 2, series: 0, media: 3.5 })
  })
})

describe('Gêneros', () => {
  const sus = genre(1, 'Suspense')
  const psi = genre(2, 'Psicológico', sus.id)
  const rom = genre(3, 'Romance')
  const all = [sus, psi, rom]
  const ts = [title(1, { genreIds: [sus.id, psi.id], status: 'finalizado', rating: 5 }), title(2, { kind: 'serie', genreIds: [sus.id] }), title(3, { genreIds: [rom.id] })]

  it('o gênero conta os subgêneros; o subgênero só ele', () => {
    expect(genreCount(all, sus.id, ts, [])).toMatchObject({ filmes: 1, series: 1, vistos: { filmes: 1, series: 0, livros: 0 }, media: 5 })
    expect(genreCount(all, psi.id, ts, []).titles).toHaveLength(1)
  })
  it('gênero e subgênero do cartão', () => {
    expect(genrePair(all, [psi.id])).toEqual({ genre: sus, sub: psi })
    expect(genrePair(all, [rom.id])).toEqual({ genre: rom, sub: null })
  })
  it('os mais vistos e a linha de contagem', () => {
    expect(topGenresOf(all, ts).map((g) => [g.genre.name, g.count])).toEqual([
      ['Suspense', 2],
      ['Romance', 1],
    ])
    expect(countLine({ filmes: 1, series: 2, livros: 0 }, ['filme', 'serie'])).toBe('1 filme · 2 séries')
  })
})

describe('Escrita guiada', () => {
  it('12 etapas; episódio tem a versão curta; lugar tem as suas; livro pergunta da escrita', () => {
    expect(stepsFor('filme')).toHaveLength(12)
    expect(stepsFor('lugar')).toHaveLength(12)
    expect(stepsFor('episodio')).toHaveLength(4)
    expect(stepsFor('lugar').flatMap((s) => s.questions.map((q) => q.id))).toContain('atendimento')
    // os ids antigos continuam (avaliações já escritas não perdem respostas)
    const ids = stepsFor('filme').flatMap((s) => s.questions.map((q) => q.id))
    for (const id of ['frase', 'sobre', 'gostou', 'nao_gostou', 'personagens', 'cena', 'nota', 'recomendaria']) expect(ids).toContain(id)
    expect(stepsFor('livro').flatMap((s) => s.questions.map((q) => q.id))).toContain('escrita')
    expect(stepsFor('franquia').flatMap((s) => s.questions.map((q) => q.id))).toContain('melhor')
  })
  it('conta e lista as respostas, com as perguntas dela no fim', () => {
    const r = { answers: { frase: 'Ótimo', 'q:Melhor cena?': 'O jantar', gostou: '' }, feelings: ['feliz'], rating: 4, aspects: {} }
    expect(answeredCount('filme', r)).toBe(4)
    expect(answeredList('filme', r.answers)).toEqual([
      { q: 'Em uma frase: o que achou?', a: 'Ótimo' },
      { q: 'Melhor cena?', a: 'O jantar' },
    ])
  })
})
