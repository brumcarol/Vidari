import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { AppError } from '@/lib/errors'
import { setAdapter } from './index'
import { LocalDevAdapter } from './local-dev-adapter'
import { applyOps, connectWriteQueue, enqueue, flush, resetWriteQueue, retryFailed, useWriteQueue } from './write-queue'

const settle = () => new Promise((r) => setTimeout(r, 0))
const task = (id: string, title = 'Tarefa') => ({ id, title, area: 'pendencias', status: 'pendente', position: 0 })

describe('fila de gravação (salvamento automático)', () => {
  let db: LocalDevAdapter
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    resetWriteQueue()
    useWriteQueue.setState({ lastSavedAt: null })
    db = new LocalDevAdapter(localStorage)
    setAdapter(db)
    connectWriteQueue(new QueryClient())
  })

  it('salva automaticamente e marca como salvo', async () => {
    enqueue('tasks', 'insert', 'a1', task('a1'))
    await vi.waitFor(() => expect(useWriteQueue.getState().queue).toHaveLength(0))
    expect((await db.list('tasks'))[0]!.title).toBe('Tarefa')
    expect(useWriteQueue.getState().lastSavedAt).not.toBeNull()
  })

  it('junta várias edições do mesmo item num único envio', () => {
    // a primeira edição fica "em envio" (servidor lento); as seguintes se juntam numa só
    vi.spyOn(db, 'update').mockReturnValue(new Promise(() => undefined))
    enqueue('tasks', 'update', 'b1', { title: 'A' })
    enqueue('tasks', 'update', 'b1', { title: 'AB' })
    enqueue('tasks', 'update', 'b1', { title: 'ABC' })
    enqueue('tasks', 'update', 'b1', { status: 'concluido' })
    const q = useWriteQueue.getState().queue
    expect(q).toHaveLength(2)
    expect(q[0]!.data).toEqual({ title: 'A' })
    expect(q[1]!.data).toEqual({ title: 'ABC', status: 'concluido' })
  })

  it('sem conexão: guarda a alteração e reenvia depois, sem perder nada', async () => {
    const original = db.insert.bind(db)
    let online = false
    vi.spyOn(db, 'insert').mockImplementation(async (c, d) => {
      if (!online) throw new AppError('Sem conexão', 'network')
      return original(c, d)
    })
    enqueue('tasks', 'insert', 'c1', task('c1'))
    await settle()
    expect(useWriteQueue.getState().offline).toBe(true)
    expect(useWriteQueue.getState().queue).toHaveLength(1)
    online = true
    await flush()
    expect(useWriteQueue.getState().queue).toHaveLength(0)
    expect(useWriteQueue.getState().offline).toBe(false)
    expect(await db.list('tasks')).toHaveLength(1)
  })

  it('a fila sobrevive a recarregar a página (fica guardada no aparelho)', () => {
    vi.spyOn(db, 'insert').mockReturnValue(new Promise(() => undefined))
    enqueue('tasks', 'insert', 'd1', task('d1'))
    const saved = JSON.parse(localStorage.getItem('vidari:fila')!)
    expect(saved.state.queue).toHaveLength(1)
  })

  it('recusa do servidor vira erro visível, com tentar de novo', async () => {
    const spy = vi.spyOn(db, 'insert').mockRejectedValueOnce(new AppError('Não foi possível salvar.', 'rejected'))
    enqueue('tasks', 'insert', 'e1', task('e1'))
    await vi.waitFor(() => expect(useWriteQueue.getState().failed).toHaveLength(1))
    expect(useWriteQueue.getState().failed[0]!.error).toBe('Não foi possível salvar.')
    spy.mockRestore()
    retryFailed()
    await vi.waitFor(() => expect(useWriteQueue.getState().failed).toHaveLength(0))
    expect(await db.list('tasks')).toHaveLength(1)
  })

  it('excluir vai para a lixeira e desfazer restaura', async () => {
    await db.insert('tasks', task('f1') as never)
    enqueue('tasks', 'remove', 'f1', task('f1'))
    await vi.waitFor(() => expect(useWriteQueue.getState().queue).toHaveLength(0))
    expect(await db.list('tasks')).toHaveLength(0)
    expect(await db.listDeleted('tasks')).toHaveLength(1)
    enqueue('tasks', 'restore', 'f1', task('f1'))
    await vi.waitFor(() => expect(useWriteQueue.getState().queue).toHaveLength(0))
    expect(await db.list('tasks')).toHaveLength(1)
  })

  it('desfazer antes do envio simplesmente cancela a exclusão', () => {
    vi.spyOn(db, 'insert').mockReturnValue(new Promise(() => undefined))
    enqueue('tasks', 'insert', 'g0', task('g0')) // ocupa o envio
    enqueue('tasks', 'remove', 'g1', task('g1'))
    enqueue('tasks', 'restore', 'g1', task('g1'))
    expect(useWriteQueue.getState().queue.map((o) => o.recordId)).toEqual(['g0'])
  })

  it('a tela mostra alterações pendentes por cima dos dados do servidor', () => {
    const server = [task('h1', 'Velho'), task('h2')]
    const out = applyOps(server, [
      { kind: 'update', recordId: 'h1', data: { title: 'Novo' } },
      { kind: 'remove', recordId: 'h2', data: {} },
      { kind: 'insert', recordId: 'h3', data: task('h3', 'Criada') },
    ])
    expect(out.map((t) => t.title)).toEqual(['Novo', 'Criada'])
  })
})
