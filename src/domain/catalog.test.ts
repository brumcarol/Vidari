import { describe, expect, it } from 'vitest'
import { chainCells, countdownLabel, currentChain, daysUntil, heatLevel, longestChain, nextEventDate, onlyTasks, pillarAttention, quadrantOf, yearMonths, yearWeeks } from './catalog'
import type { Habit, HabitLog, Task } from './entities'

const base = { createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }
const task = (p: Partial<Task>): Task => ({ id: crypto.randomUUID(), title: 't', area: 'pendencias', status: 'pendente', position: 0, ...base, ...p }) as Task
const TODAY = '2026-12-03'

describe('ano inteiro e mapa de calor', () => {
  it('12 meses com os dias certos', () => {
    const m = yearMonths(2028)
    expect(m).toHaveLength(12)
    expect(m[1]!.days).toHaveLength(29)
    expect(m[11]!.days.at(-1)).toBe('2028-12-31')
  })
  it('semanas de domingo a sábado cobrindo o ano', () => {
    const w = yearWeeks(2026)
    expect(w[0]![4]).toBe('2026-01-01') // 1/1/2026 é quinta
    expect(w[0]![3]).toBeNull()
    expect(w.flat().filter(Boolean)).toHaveLength(365)
  })
  it('tons de 0 a 4', () => {
    expect(heatLevel(0, 10)).toBe(0)
    expect(heatLevel(1, 10)).toBe(1)
    expect(heatLevel(10, 10)).toBe(4)
    expect(heatLevel(3, 0)).toBe(0)
  })
})

describe('corrente', () => {
  const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']
  it('liga dias seguidos feitos e passa pelos dias que não contam', () => {
    const done = new Set(['2026-12-01', '2026-12-03'])
    const cells = chainCells(days, TODAY, (d) => done.has(d), (d) => d !== '2026-12-02')
    expect(cells.map((c) => c.state)).toEqual(['done', 'off', 'done', 'future'])
    expect(cells.map((c) => c.link)).toEqual([true, true, false, false])
    expect(currentChain(cells, TODAY)).toBe(2)
  })
  it('dia esquecido quebra; hoje ainda não feito não quebra', () => {
    const done = new Set(['2026-12-01'])
    const cells = chainCells(days, TODAY, (d) => done.has(d), () => true)
    expect(cells.map((c) => c.state)).toEqual(['done', 'missed', 'future', 'future'])
    expect(cells[0]!.link).toBe(false)
    expect(currentChain(cells, TODAY)).toBe(0)
    expect(longestChain(cells)).toBe(1)
  })
})

describe('matriz', () => {
  it('importante = prioridade alta; urgente = atrasada ou até amanhã', () => {
    expect(quadrantOf(task({ priority: 'alta', dueDate: '2026-12-04' }), TODAY)).toBe('q1')
    expect(quadrantOf(task({ priority: 'alta', dueDate: '2026-12-20' }), TODAY)).toBe('q2')
    expect(quadrantOf(task({ priority: 'media', dueDate: '2026-12-01' }), TODAY)).toBe('q3')
    expect(quadrantOf(task({ priority: 'baixa' }), TODAY)).toBe('q4')
  })
  it('a escolha feita arrastando vale mais', () => {
    const t = task({ priority: 'baixa' })
    expect(quadrantOf(t, TODAY, { [t.id]: 'q1' })).toBe('q1')
    expect(quadrantOf(t, TODAY, { [t.id]: 'qualquer' })).toBe('q4')
  })
})

describe('contagem regressiva', () => {
  it('próxima data de um compromisso', () => {
    expect(nextEventDate({ date: '2026-12-10' }, TODAY)).toBe('2026-12-10')
    expect(nextEventDate({ date: '2026-11-10' }, TODAY)).toBeNull()
    expect(nextEventDate({ date: '2026-11-05', recurrence: 'FREQ=WEEKLY' }, TODAY)).toBe('2026-12-03')
    expect(nextEventDate({ date: '2026-11-05', recurrence: 'FREQ=WEEKLY', exdates: ['2026-12-03'] }, TODAY)).toBe('2026-12-10')
  })
  it('dias que faltam', () => {
    expect(daysUntil(TODAY, '2026-12-08')).toBe(5)
    expect(daysUntil('2026-12-31', '2027-01-01')).toBe(1)
    expect(countdownLabel(0)).toBe('é hoje')
    expect(countdownLabel(1)).toBe('é amanhã')
    expect(countdownLabel(20)).toBe('faltam 20 dias')
  })
})

describe('equilíbrio dos pilares e dados de uma página só', () => {
  it('conta os hábitos feitos de cada pilar na semana', () => {
    const h1 = { id: 'a', pillar: 'saude' } as Habit
    const h2 = { id: 'b', pillar: null } as unknown as Habit
    const logs = [
      { habitId: 'a', date: '2026-12-01', done: true },
      { habitId: 'a', date: '2026-12-02', done: false },
      { habitId: 'a', date: '2026-11-20', done: true },
      { habitId: 'b', date: '2026-12-01', done: true },
    ] as HabitLog[]
    const v = pillarAttention([h1, h2], logs, '2026-11-29', '2026-12-05')
    expect(v.saude).toBe(1)
    expect(v.financas).toBe(0)
  })
  it('Pendências mostram as tarefas em todas as visões', () => {
    const d = onlyTasks([task({ views: ['mes'] })], [])
    expect(d.tasks[0]!.views).toEqual([])
    expect(d.events).toHaveLength(0)
  })
})
