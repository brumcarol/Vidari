import { expect, it } from 'vitest'
import { autoDone, autoStep, type AutoSources } from './habit-auto'

const none = { readings: [], books: [], events: [], eventLogs: [], journalDays: [], journalPages: [], connections: [], spirit: [], blocks: [], routineLogs: [], uses: [], hobbies: [] }
const at = (x: object) => [...autoDone({ ...none, ...x } as unknown as AutoSources, '2026-12-28')]

it('reconhece o que ela fez no dia', () => {
  expect(at({})).toEqual([])
  expect(at({ readings: [{ date: '2026-12-28' }] })).toEqual(['leitura'])
  expect(at({ readings: [{ date: '2026-12-28', deletedAt: 'x' }, { date: '2026-12-27' }] })).toEqual([])
  expect(at({ events: [{ id: 'e', kind: 'estudo' }], eventLogs: [{ eventId: 'e', date: '2026-12-28', done: true }] })).toEqual(['estudo'])
  expect(at({ journalPages: [{ day: '2026-12-28', plain: 'oi' }], hobbies: [{ journal: [{ date: '2026-12-28' }] }] })).toEqual(['diario', 'hobby'])
  expect(at({ blocks: [{ id: 'b', pillar: 'beleza' }, { id: 'c', spiritual: true }], routineLogs: [{ routineBlockId: 'b', date: '2026-12-28', done: true }, { routineBlockId: 'c', date: '2026-12-28', done: true }] })).toEqual(['espiritual', 'beleza'])
})
it('não desfaz o que ela marcou ou desmarcou à mão', () => {
  expect(autoStep(true, undefined)).toBe('criar')
  expect(autoStep(true, { done: false, source: null })).toBeNull()
  expect(autoStep(true, { done: false, source: 'auto-off' })).toBe('marcar')
  expect(autoStep(false, { done: true, source: null })).toBeNull()
  expect(autoStep(false, { done: true, source: 'auto' })).toBe('desmarcar')
  expect(autoStep(false, undefined)).toBeNull()
})
