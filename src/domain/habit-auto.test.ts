import { expect, it } from 'vitest'
import { autoDone, autoStep, suggestLink, type AutoSources } from './habit-auto'

const none = { readings: [], books: [], events: [], eventLogs: [], journalDays: [], journalPages: [], connections: [], spirit: [], blocks: [], routineLogs: [], uses: [], hobbies: [], fitLogs: [], sessions: [], topics: [], groups: [], therapyEntries: [], therapySessions: [], poems: [], fragments: [], meals: [], meds: [], medLogs: [], houseTasks: [], modality: (n: string) => n }
const at = (x: object) => [...autoDone({ ...none, ...x } as unknown as AutoSources, '2026-12-28')]

it('reconhece o que ela fez no dia', () => {
  expect(at({})).toEqual([])
  expect(at({ readings: [{ date: '2026-12-28' }] })).toEqual(['leitura'])
  expect(at({ readings: [{ date: '2026-12-28', deletedAt: 'x' }, { date: '2026-12-27' }] })).toEqual([])
  expect(at({ events: [{ id: 'e', kind: 'estudo' }], eventLogs: [{ eventId: 'e', date: '2026-12-28', done: true }] })).toEqual(['estudo'])
  expect(at({ journalPages: [{ day: '2026-12-28', plain: 'oi' }], hobbies: [{ id: 'h', journal: [{ date: '2026-12-28' }] }] })).toEqual(['diario', 'hobby', 'hobby:h'])
  expect(at({ blocks: [{ id: 'b', pillar: 'beleza' }, { id: 'c', spiritual: true }], routineLogs: [{ routineBlockId: 'b', date: '2026-12-28', done: true }, { routineBlockId: 'c', date: '2026-12-28', done: true }] })).toEqual(['rotina:b', 'rotina:c', 'espiritual', 'beleza'])
})
it('não desfaz o que ela marcou ou desmarcou à mão', () => {
  expect(autoStep(true, undefined)).toBe('criar')
  expect(autoStep(true, { done: false, source: null })).toBeNull()
  expect(autoStep(true, { done: false, source: 'auto-off' })).toBe('marcar')
  expect(autoStep(false, { done: true, source: null })).toBeNull()
  expect(autoStep(false, { done: true, source: 'auto' })).toBe('desmarcar')
  expect(autoStep(false, undefined)).toBeNull()
})

it('liga a uma coisa só: a modalidade, o treino, a atividade, o idioma', () => {
  const day = '2026-12-28'
  const s = { sessions: [{ id: 's', modality: 'Yoga' }], fitLogs: [{ date: day, sessionId: 's', entries: [{ done: false }, { done: true }] }] }
  expect(at(s)).toEqual(['treino', 'serie:s', 'treino:Yoga'])
  expect(at({ fitLogs: [{ date: day, entries: [{ done: false, skipped: true }] }] })).toEqual([])
  expect(at({ fitLogs: [{ date: day, modality: 'Musculação', entries: [] }] })).toEqual(['treino', 'treino:Musculação'])
  expect(at({ events: [{ id: 'e', kind: 'estudo', studyTopicId: 't' }], eventLogs: [{ eventId: 'e', date: day, done: true }], topics: [{ id: 't', groupId: 'g2' }], groups: [{ id: 'g1' }, { id: 'g2', parentId: 'g1' }] })).toEqual(['estudo', 'estudo:g2', 'estudo:g1'])
  expect(at({ meals: [{ day, items: [1], done: true }, { day, items: [1], done: false }] })).toEqual([])
  expect(at({ meals: [{ day, items: [1], done: true }] })).toEqual(['refeicoes'])
})
it('sugere a ligação pelo nome do hábito', () => {
  const o = [{ key: 'treino', label: 'Qualquer treino' }, { key: 'treino:Yoga', label: 'Yoga' }, { key: 'treino:Musculação', label: 'Musculação' }, { key: 'leitura', label: 'Registrar uma leitura' }].map((x) => ({ ...x, full: x.label }))
  const s = (n: string) => suggestLink(n, o)?.key
  expect([s('Yoga'), s('Fazer yoga de manhã'), s('Academia'), s('Treinar'), s('Ler 10 páginas'), s('Beber água')]).toEqual(['treino:Yoga', 'treino:Yoga', 'treino:Musculação', 'treino', 'leitura', undefined])
})
