import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { AppError } from '@/lib/errors'
import { setAdapter, type DataAdapter } from './index'
import { LocalDevAdapter } from './local-dev-adapter'
import { merge3 } from './merge'
import { alreadyHere, applyChanges, loadRows, resetSync } from './sync'
import { connectWriteQueue, enqueue, resetWriteQueue, useWriteQueue } from './write-queue'

const row = (id: string, at: string, extra: object = {}) => ({ id, updatedAt: at, ...extra })
const T = ['2027-01-01T10:00:00.000Z', '2027-01-01T11:00:00+00:00', '2027-01-01T12:00:00Z'] as const

describe('juntar mudanças de dois aparelhos', () => {
  it('cada um mudou uma coisa: ficam as duas', () => {
    expect(merge3({ a: 1, b: { x: 1, y: 1 } }, { a: 2, b: { x: 1, y: 1 } }, { a: 1, b: { y: 5, x: 1 }, c: 3 })).toEqual({ a: 2, b: { x: 1, y: 5 }, c: 3 })
  })
  it('tirar uma coisa aqui não desfaz o que foi posto lá', () => {
    expect(merge3({ a: 1, b: 1 }, { b: 1 }, { a: 1, b: 1, c: 1 })).toEqual({ b: 1, c: 1 })
    expect(merge3(['x', 'y'], ['y'], ['x', 'y', 'z'])).toEqual(['y', 'z'])
  })
  it('listas com id: criadas, mudadas e excluídas nos dois lados', () => {
    const base = [{ id: '1', t: 'a' }, { id: '2', t: 'b' }, { id: '3', t: 'c' }]
    expect(merge3(base, [{ id: '1', t: 'A' }, { id: '2', t: 'b' }, { id: '4', t: 'd' }], [{ id: '1', t: 'a', n: 1 }, { id: '3', t: 'c' }, { id: '5', t: 'e' }])).toEqual([{ id: '1', t: 'A', n: 1 }, { id: '4', t: 'd' }, { id: '5', t: 'e' }])
  })
  it('lista sem id e valor simples: vale o último', () => {
    expect(merge3([{ d: 1 }], [{ d: 2 }], [{ d: 3 }])).toEqual([{ d: 2 }])
    expect(merge3('a', 'b', 'c')).toBe('b')
  })
})

describe('buscar só o que mudou', () => {
  let db: LocalDevAdapter & Pick<DataAdapter, 'changes'>
  let qc: QueryClient
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    resetWriteQueue()
    resetSync()
    db = new LocalDevAdapter(localStorage)
    setAdapter(db)
    qc = new QueryClient()
    connectWriteQueue(qc)
  })
  it('a mais nova vale, a excluída sai, e sem novidade a lista é a mesma', () => {
    const list = [row('1', T[1]), row('2', T[0])]
    expect(applyChanges(list, [row('1', T[0], { old: true })])).toBe(list)
    expect(applyChanges(list, [row('1', T[2], { n: 1 }), row('2', T[1], { deletedAt: T[1] }), row('3', T[1])]).map((r) => r.id)).toEqual(['1', '3'])
  })
  it('a lista inteira vem uma vez; depois só as mudanças; sem internet fica o que tinha', async () => {
    const list = vi.spyOn(db, 'list').mockResolvedValue([row('1', T[0]), row('2', T[0])] as never)
    const changes = vi.fn().mockResolvedValue([row('2', T[1], { deletedAt: T[1] }), row('3', T[1])])
    db.changes = changes
    const load = () => qc.fetchQuery({ queryKey: ['tasks'], queryFn: () => loadRows('tasks', qc), staleTime: 0, retry: false })
    expect(await load()).toHaveLength(2)
    expect((await load()).map((r) => r.id)).toEqual(['1', '3'])
    expect(list).toHaveBeenCalledTimes(1)
    expect(alreadyHere(qc, 'tasks', { id: '3', updatedAt: T[1] })).toBe(true)
    expect(alreadyHere(qc, 'tasks', { id: '3', updatedAt: T[2] })).toBe(false)
    changes.mockRejectedValue(new AppError('x', 'network'))
    expect((await load()).map((r) => r.id)).toEqual(['1', '3'])
    expect((await loadRows('tasks', qc, { id: '3' })).map((r) => r.id)).toEqual(['3'])
  })
  it('a gravação junta com o que o outro aparelho mudou no mesmo registro', async () => {
    await db.insert('preferences', { id: 'p', key: 'k', data: { cor: 'a', lista: ['x'] } } as never)
    qc.setQueryData(['preferences'], await db.list('preferences'))
    await db.update('preferences', 'p', { data: { cor: 'a', lista: ['x', 'y'], nova: 1 } } as never) // no celular
    enqueue('preferences', 'update', 'p', { data: { cor: 'b', lista: ['x'] } }) // aqui, sem ter visto
    await vi.waitFor(() => expect(useWriteQueue.getState().queue).toHaveLength(0))
    expect((await db.get('preferences', 'p'))!.data).toEqual({ cor: 'b', lista: ['x', 'y'], nova: 1 })
  })
})
