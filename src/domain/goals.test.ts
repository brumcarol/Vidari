import { describe, expect, it } from 'vitest'
import type { Goal, Habit, HabitLog, Project, RoutineBlock, RoutineLog, Task } from './entities'
import { autoCount, checkpointsOf, describeMeasure, goalPace, goalProgress, goalRange, goalsCountingFrom, projectProgress, sourceLabel, type GoalSources } from './goals'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const stamp = { createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z' }
const goal = (p: Partial<Goal>): Goal => ({ id: id(1), title: 'Meta', status: 'em_andamento', progress: 0, ...stamp, ...p })
const habit: Habit = { id: id(10), name: 'Meditar', weekdays: [], archived: false, position: 0, ...stamp } as Habit
const hlog = (date: string, n: number, done = true): HabitLog => ({ id: id(300 + n), habitId: habit.id, date, done, ...stamp }) as HabitLog
const block = { id: id(20), title: 'Corrida', weekdays: [], position: 0, spiritual: false, exdates: [], ...stamp } as unknown as RoutineBlock
const houseBlock = { ...block, id: id(21), title: 'Louça', houseTaskId: id(30) } as RoutineBlock
const rlog = (b: RoutineBlock, date: string, n: number): RoutineLog => ({ id: id(400 + n), routineBlockId: b.id, date, done: true, ...stamp })
const task = (n: number, p: Partial<Task>): Task => ({ id: id(500 + n), title: `Etapa ${n}`, area: 'projetos', status: 'pendente', position: n, ...stamp, ...p }) as Task

const today = '2026-12-04' // sexta
const src: GoalSources = {
  habits: [habit],
  habitLogs: [hlog('2026-11-20', 1), hlog('2026-12-01', 2), hlog('2026-12-01', 3), hlog('2026-12-03', 4), hlog('2026-12-04', 5, false)],
  routine: [block, houseBlock],
  routineLogs: [rlog(block, '2026-11-30', 1), rlog(block, '2026-12-02', 2), rlog(houseBlock, '2026-12-01', 3), rlog(houseBlock, '2026-12-02', 4)],
  tasks: [task(1, { status: 'concluido', completedAt: '2026-12-02T10:00:00Z', area: 'casa' }), task(2, { status: 'concluido', completedAt: '2026-10-01T10:00:00Z' })],
  houseTasks: [],
}

describe('Metas: período e contagem automática', () => {
  it('livros lidos, filmes e séries finalizados e lugares visitados contam sozinhos', () => {
    const more: GoalSources = {
      ...src,
      books: [{ status: 'lido', finishedOn: '2026-12-02' }, { status: 'lido', finishedOn: '2026-10-02' }, { status: 'lendo' }] as never,
      titles: [{ kind: 'filme', status: 'finalizado', finishedOn: '2026-12-03' }, { kind: 'serie', status: 'finalizado', finishedOn: '2026-12-01' }, { kind: 'serie', status: 'assistindo' }] as never,
      places: [{ status: 'visitado', visitedOn: '2026-12-04' }, { status: 'quero' }] as never,
    }
    expect(autoCount(goal({ measure: { kind: 'livros', per: 'mes' } }), more, today)).toBe(1)
    expect(autoCount(goal({ measure: { kind: 'livros' } }), more, today)).toBe(1)
    expect(autoCount(goal({ measure: { kind: 'livros' }, startDate: '2026-01-01' }), more, today)).toBe(2)
    expect(autoCount(goal({ measure: { kind: 'filmes', per: 'mes' } }), more, today)).toBe(1)
    expect(autoCount(goal({ measure: { kind: 'series', per: 'mes' } }), more, today)).toBe(1)
    expect(autoCount(goal({ measure: { kind: 'lugares', per: 'semana' } }), more, today)).toBe(1)
    // criada às 22h de Brasília (já é o dia seguinte em UTC): o livro lido nesse dia conta
    expect(autoCount(goal({ measure: { kind: 'livros' }, createdAt: '2026-12-03T01:00:00Z' }), more, today)).toBe(1)
    expect(sourceLabel(goal({ measure: { kind: 'livros' } }))).toBe('ligada à Biblioteca')
    expect(describeMeasure(goal({ measure: { kind: 'livros', per: 'mes' } }), more)).toBe('conta sozinho: livros marcados como lidos (por mês)')
  })
  it('dias praticando um hobby: um por dia anotado no diário, dentro do período', () => {
    const h = { id: '00000000-0000-4000-8000-000000000001', name: 'Desenho', journal: [{ id: 'a', date: '2026-12-02' }, { id: 'b', date: '2026-12-02' }, { id: 'c', date: '2026-12-03' }, { id: 'd', date: '2026-11-20' }] }
    const more: GoalSources = { ...src, hobbies: [h] as never }
    expect(autoCount(goal({ measure: { kind: 'hobby', refId: h.id, per: 'mes' } }), more, today)).toBe(2)
    expect(autoCount(goal({ measure: { kind: 'hobby', refId: h.id }, startDate: '2026-11-01' }), more, today)).toBe(3)
    expect(describeMeasure(goal({ measure: { kind: 'hobby', refId: h.id } }), more)).toBe('conta sozinho: dias praticando Desenho')
    expect(sourceLabel(goal({ measure: { kind: 'hobby' } }))).toBe('ligada a Hobbies')
  })
  it('semana, mês ou do início ao prazo', () => {
    expect(goalRange(goal({ measure: { kind: 'habito', per: 'semana' } }), today)).toEqual({ from: '2026-11-29', to: '2026-12-05' })
    expect(goalRange(goal({ measure: { kind: 'habito', per: 'mes' } }), today)).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    expect(goalRange(goal({ startDate: '2026-11-15', targetDate: '2027-01-01' }), today)).toEqual({ from: '2026-11-15', to: '2027-01-01' })
    expect(goalRange(goal({}), today).from).toBe('2026-10-31') // 00:00 UTC ainda é 31/10 em Brasília
  })
  it('hábito conta dias distintos feitos; rotina conta vezes; pendências concluídas no período; casa', () => {
    expect(autoCount(goal({ measure: { kind: 'habito', refId: habit.id, per: 'mes' } }), src, today)).toBe(2)
    expect(autoCount(goal({ measure: { kind: 'habito', refId: habit.id } }), src, today)).toBe(3)
    expect(autoCount(goal({ measure: { kind: 'rotina', refId: block.id, per: 'mes' } }), src, today)).toBe(1)
    expect(autoCount(goal({ measure: { kind: 'tarefas' } }), src, today)).toBe(1)
    expect(autoCount(goal({ measure: { kind: 'tarefas', area: 'trabalho' } }), src, today)).toBe(0)
    expect(autoCount(goal({ measure: { kind: 'casa' } }), src, today)).toBe(2)
    expect(autoCount(goal({ measure: { kind: 'casa', refId: id(99) } }), src, today)).toBe(0)
    expect(autoCount(goal({}), src, today)).toBeNull()
  })
})

describe('Metas: progresso, texto e ritmo', () => {
  it('com número de meta mostra "x de y"; sem número usa o % antigo', () => {
    expect(goalProgress(goal({ measure: { kind: 'habito', refId: habit.id, per: 'mes' }, target: 20, unit: 'dias' }), src, today)).toEqual({ current: 2, target: 20, pct: 10, label: '2 de 20 dias neste mês' })
    expect(goalProgress(goal({ target: 6000, current: 2100, unit: 'reais' }), src, today)).toMatchObject({ pct: 35, label: '2.100 de 6.000 reais' })
    expect(goalProgress(goal({ target: 5, current: 9 }), src, today).pct).toBe(100)
    expect(goalProgress(goal({ progress: 40 }), src, today)).toMatchObject({ pct: 40, label: '40%' })
    expect(goalProgress(goal({ progress: 40, status: 'concluido' }), src, today).pct).toBe(100)
  })
  it('descreve de onde conta e etiqueta a ligação', () => {
    expect(describeMeasure(goal({ measure: { kind: 'habito', refId: habit.id, per: 'semana' } }), src)).toBe('conta sozinho: dias com o hábito Meditar feito (por semana)')
    expect(describeMeasure(goal({}), src)).toBe('você atualiza o valor')
    expect(sourceLabel(goal({ measure: { kind: 'rotina' } }))).toBe('ligada à Rotina')
  })
  it('"conta para": só metas abertas ligadas a esse item', () => {
    const a = goal({ id: id(2), measure: { kind: 'habito', refId: habit.id } })
    const b = goal({ id: id(3), measure: { kind: 'habito', refId: habit.id }, status: 'concluido' })
    const c = goal({ id: id(4), measure: { kind: 'rotina', refId: habit.id } })
    expect(goalsCountingFrom([a, b, c], 'habito', habit.id).map((g) => g.id)).toEqual([a.id])
  })
  it('ritmo: dias até o prazo e quanto falta', () => {
    const g = goal({ target: 10, current: 4, unit: 'livros', targetDate: '2026-12-14' })
    expect(goalPace(g, goalProgress(g, src, today), today)).toBe('faltam 10 dias · faltam 6 livros')
    expect(goalPace(goal({ targetDate: '2026-12-01' }), goalProgress(goal({}), src, today), today)).toBe('prazo passou em 01/12')
    expect(goalPace(goal({}), goalProgress(goal({}), src, today), today)).toBeNull()
  })
})

describe('Projetos: etapas são pendências', () => {
  it('conta feitas, acha a próxima e as atrasadas; cancelada não entra', () => {
    const p = { id: id(50), title: 'Mudança', status: 'em_andamento', ...stamp } as Project
    const tasks = [
      task(1, { projectId: p.id, status: 'concluido' }),
      task(2, { projectId: p.id, dueDate: '2026-12-10' }),
      task(3, { projectId: p.id, dueDate: '2026-12-01' }),
      task(4, { projectId: p.id, status: 'cancelado' }),
      task(5, { projectId: id(51) }),
    ]
    const r = projectProgress(p, tasks, today)
    expect(r).toMatchObject({ done: 1, total: 3, pct: 33, late: 1 })
    expect(r.next?.id).toBe(tasks[2]!.id)
    expect(projectProgress({ ...p, status: 'concluido' }, [], today).pct).toBe(100)
  })
})

describe('pontos de checagem', () => {
  it('em ordem, com o que já foi alcançado e quanto falta; fora do caminho não conta', () => {
    const g = goal({ milestones: [{ id: 'b', value: 9, label: 'quase lá' }, { id: 'a', value: 6, label: 'metade' }, { id: 'c', value: 20 }, { id: 'd', value: 0 }] } as Partial<Goal>)
    expect(checkpointsOf(g, 7, 12).map((m) => [m.value, m.done, m.left])).toEqual([[6, true, -1], [9, false, 2]])
    expect(checkpointsOf(g, null, null).map((m) => m.value)).toEqual([6, 9, 20])
    expect(checkpointsOf(goal({}), 3, 10)).toEqual([])
  })
})
