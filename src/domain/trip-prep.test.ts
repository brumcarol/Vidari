import { expect, it } from 'vitest'
import type { EntityLink, Task } from './entities'
import { movePrep, PREP, PREP_BAG, prepDue, prepOf } from './trip-prep'

const task = (id: string, p: Partial<Task> = {}) => ({ id, title: id, status: 'pendente', position: 0, dueDate: null, ...p }) as unknown as Task
const link = (id: string, toId: string, relation = PREP) => ({ fromType: 'tarefa', fromId: id, toType: 'viagem', toId, relation }) as unknown as EntityLink

it('o que falta preparar: só as da viagem, abertas primeiro, sem as apagadas', () => {
  const list = prepOf('v', [link('a', 'v'), link('b', 'v', PREP_BAG), link('c', 'outra'), link('d', 'v')], [task('a', { status: 'concluido' }), task('b'), task('c'), task('d', { deletedAt: 'x' })])
  expect(list.map((x) => [x.task.id, x.bag])).toEqual([['b', true], ['a', false]])
})
it('o prazo é a véspera, nunca um dia que já passou', () => {
  expect(prepDue({ startsOn: '2027-03-01' }, '2027-01-01')).toBe('2027-02-28')
  expect(prepDue({ startsOn: '2027-01-01' }, '2027-01-01')).toBe('2027-01-01')
  expect(prepDue({ startsOn: '2026-12-01' }, '2027-01-01')).toBeNull()
  expect(prepDue({ startsOn: null }, '2027-01-01')).toBeNull()
})
it('mudou a data da viagem: só as que estavam na véspera mudam', () => {
  const preps = [task('a', { dueDate: '2027-02-28' }), task('b', { dueDate: '2027-02-10' }), task('c', { dueDate: '2027-02-28', status: 'concluido' })].map((t) => ({ task: t, bag: false }))
  expect(movePrep(preps, { startsOn: '2027-03-01' }, { startsOn: '2027-03-11' }, '2027-01-01')).toEqual([{ id: 'a', dueDate: '2027-03-10' }])
  expect(movePrep(preps, { startsOn: '2027-03-01' }, { startsOn: '2027-03-01' }, '2027-01-01')).toEqual([])
})
