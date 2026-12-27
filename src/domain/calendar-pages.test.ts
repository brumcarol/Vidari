import { describe, expect, it } from 'vitest'
import type { CalendarEvent, Habit, HabitLog, RoutineBlock, Task, TaskLog } from './entities'
import { calendarItemsOn, conflictsOf, freeSlots, layoutDay, toMinutes, type CalendarData } from './calendar'
import { completion, countDone, describeHabit, doneDates, habitDueOn, isFlexible, periodOf, streakOf, targetOf } from './habits'
import { buildRepeat, describeRepeat, nextOccurrence, pendingGroups, readRepeat, taskDoneOn, taskOccursOn } from './tasks'
import { effectiveStatus } from './statuses'

const base = { createdAt: '2026-11-01T12:00:00Z', updatedAt: '' }
const task = (id: string, p: Partial<Task>): Task =>
  ({
    id,
    title: id,
    area: 'pendencias',
    status: 'pendente',
    position: 0,
    ...base,
    ...p,
  }) as Task
const tlog = (taskId: string, date: string, done = true): TaskLog => ({
  id: `${taskId}-${date}`,
  taskId,
  date,
  done,
  ...base,
})
const habit = (id: string, p: Partial<Habit>): Habit =>
  ({
    id,
    name: id,
    weekdays: [],
    archived: false,
    position: 0,
    ...base,
    ...p,
  }) as Habit
const hlog = (habitId: string, date: string): HabitLog => ({
  id: `${habitId}-${date}`,
  habitId,
  date,
  done: true,
  ...base,
})

// 2026-12-03 é quinta-feira; 2026-12-01 é terça.
const TODAY = '2026-12-03'

describe('tarefas que se repetem', () => {
  const cama = task('cama', {
    area: 'casa',
    dueDate: '2026-12-01',
    recurrence: buildRepeat('semanal', [2]),
  })
  it('caem em toda terça a partir do prazo', () => {
    expect(taskOccursOn(cama, '2026-12-08')).toBe(true)
    expect(taskOccursOn(cama, '2026-12-09')).toBe(false)
    expect(taskOccursOn(cama, '2026-11-24')).toBe(false)
    expect(describeRepeat(cama)).toBe('toda terça')
    expect(readRepeat(cama.recurrence, cama.dueDate)).toEqual({
      kind: 'semanal',
      weekdays: [2],
    })
  })
  it('check vale só para o dia marcado e nunca ficam atrasadas', () => {
    const logs = [tlog('cama', '2026-12-01')]
    expect(taskDoneOn(cama, '2026-12-01', logs)).toBe(true)
    expect(taskDoneOn(cama, '2026-12-08', logs)).toBe(false)
    expect(effectiveStatus(cama, TODAY)).toBe('pendente')
    expect(nextOccurrence(cama, TODAY)).toBe('2026-12-08')
  })
  it('descrições curtas', () => {
    expect(describeRepeat(task('a', { dueDate: '2026-12-03', recurrence: buildRepeat('mensal') }))).toBe('todo mês, dia 3')
    expect(
      describeRepeat(
        task('b', {
          dueDate: '2026-12-03',
          recurrence: buildRepeat('semanal', [1, 4]),
        }),
      ),
    ).toBe('seg, qui')
    expect(buildRepeat('nao')).toBeNull()
  })
})

describe('lista de Pendências', () => {
  const tasks = [
    task('atrasada', { dueDate: '2026-12-01', priority: 'alta' }),
    task('hoje-baixa', { dueDate: TODAY, priority: 'baixa' }),
    task('hoje-alta', { dueDate: TODAY, priority: 'alta' }),
    task('cama', {
      area: 'casa',
      dueDate: '2026-12-01',
      recurrence: 'FREQ=WEEKLY;BYDAY=TU',
    }),
    task('sem-prazo', {}),
    task('caixa', { area: 'inbox', dueDate: TODAY }),
    task('cancelada', { dueDate: TODAY, status: 'cancelado' }),
  ]
  it('hoje: atrasadas em cima e prioridade alta primeiro; ignora Caixa de entrada e canceladas', () => {
    const g = pendingGroups(tasks, [], 'hoje', TODAY)
    expect(g.map((x) => x.label)).toEqual(['Atrasadas', 'Hoje'])
    expect(g[0]!.entries.map((e) => e.task.id)).toEqual(['atrasada'])
    expect(g[1]!.entries.map((e) => e.task.id)).toEqual(['hoje-alta', 'hoje-baixa'])
  })
  it('próximos 7 dias mostra cada repetição no seu dia', () => {
    const g = pendingGroups(tasks, [], 'semana', TODAY)
    const terca = g.find((x) => x.key === '2026-12-08')!
    expect(terca.entries.map((e) => e.task.id)).toEqual(['cama'])
  })
  it('todas: sem prazo em grupo próprio', () => {
    const g = pendingGroups(tasks, [], 'todas', TODAY)
    expect(g.find((x) => x.key === 'undated')!.entries.map((e) => e.task.id)).toEqual(['sem-prazo'])
  })
  it('sem prazo: grupo "Quando der", que nunca atrasa', () => {
    const g = pendingGroups(tasks, [], 'semprazo', TODAY)
    expect(g.map((x) => x.label)).toEqual(['Quando der'])
    expect(g[0]!.entries.map((e) => e.task.id)).toEqual(['sem-prazo'])
    expect(pendingGroups(tasks, [], 'atrasadas', TODAY)[0]!.entries.map((e) => e.task.id)).not.toContain('sem-prazo')
  })
})

describe('hábitos', () => {
  const agua = habit('agua', {})
  const academia = habit('academia', {
    frequency: 'semanal',
    weekdays: [1, 3, 5],
  })
  const ingles = habit('ingles', { frequency: 'semanal', target: 2 })
  const spa = habit('spa', { frequency: 'mensal', target: 2 })
  it('frequência e meta', () => {
    expect(describeHabit(agua)).toBe('todo dia')
    expect(describeHabit(academia)).toBe('seg, qua, sex')
    expect(describeHabit(ingles)).toBe('2 vezes por semana')
    expect(describeHabit(spa)).toBe('2 vezes no mês')
    expect(targetOf(academia)).toBe(3)
    expect(isFlexible(ingles)).toBe(true)
    expect(habitDueOn(academia, '2026-12-02')).toBe(true)
    expect(habitDueOn(academia, TODAY)).toBe(false)
    expect(habitDueOn(ingles, TODAY)).toBe(false)
    expect(periodOf(ingles, TODAY)).toEqual({
      from: '2026-11-29',
      to: '2026-12-05',
    })
  })
  it('sequência de dias não quebra porque hoje ainda não foi feito', () => {
    const done = doneDates([hlog('agua', '2026-12-01'), hlog('agua', '2026-12-02')], 'agua')
    expect(streakOf(agua, done, TODAY)).toEqual({ value: 2, unit: 'dia' })
  })
  it('sequência de semanas cumprindo a meta', () => {
    const done = doneDates(
      ['2026-11-17', '2026-11-19', '2026-11-24', '2026-11-26', '2026-11-30'].map((d) => hlog('ingles', d)),
      'ingles',
    )
    expect(countDone(done, '2026-11-29', '2026-12-05')).toBe(1)
    expect(streakOf(ingles, done, TODAY)).toEqual({ value: 2, unit: 'semana' })
  })
  it('cumprimento conta só até hoje', () => {
    const done = doneDates([hlog('agua', '2026-12-01'), hlog('agua', '2026-12-03')], 'agua')
    expect(completion(agua, done, '2026-12-01', '2026-12-31', TODAY)).toEqual({
      done: 2,
      expected: 3,
    })
  })
})

describe('Calendário junta tudo', () => {
  const data: CalendarData = {
    events: [
      {
        id: 'aula',
        title: 'Aula',
        date: TODAY,
        startTime: '09:30',
        endTime: '11:00',
        allDay: false,
        ...base,
      } as CalendarEvent,
    ],
    eventLogs: [],
    tasks: [
      task('reuniao', { dueDate: TODAY, dueTime: '10:30', views: ['dia'] }),
      task('so-mes', { dueDate: TODAY, views: ['mes'] }),
      task('cama', {
        area: 'casa',
        dueDate: '2026-12-01',
        recurrence: 'FREQ=WEEKLY;BYDAY=TU',
      }),
    ],
    taskLogs: [],
    routine: [
      {
        id: 'alongar',
        title: 'Alongar',
        startTime: '07:00',
        endTime: '07:30',
        weekdays: [],
        spiritual: false,
        position: 0,
        ...base,
      } as RoutineBlock,
    ],
    routineLogs: [],
    habits: [habit('academia', { frequency: 'semanal', weekdays: [2, 4] }), habit('agua', {})],
    habitLogs: [],
  }
  it('regra automática: mensal = datas; semanal = + dias da semana; diária = tudo; a escolha manual vale', () => {
    expect(calendarItemsOn(data, TODAY, 'mes').map((i) => i.id)).toEqual(['so-mes', 'alongar', 'aula'])
    // a diária tem também a rotina e os hábitos de todo dia
    expect(calendarItemsOn(data, TODAY, 'dia').map((i) => i.id)).toEqual(['academia', 'agua', 'alongar', 'aula', 'reuniao'])
    // terça: hábito e tarefa de dia da semana; a rotina de todo dia aparece também (28/12)
    expect(calendarItemsOn(data, '2026-12-08', 'semana').map((i) => i.origin)).toEqual(['Hábito · ter, qui', 'Casa · toda terça', 'Rotina · todo dia'])
    // a tarefa de toda terça não aparece na mensal
    expect(calendarItemsOn(data, '2026-12-08', 'mes').map((i) => i.id)).toEqual(['alongar'])
  })
  it('rotina do mês aparece na mensal; datas puladas somem; compromisso recebe check', () => {
    const faxina = {
      id: 'faxina',
      title: 'Faxina',
      startTime: null,
      weekdays: [],
      frequency: 'mensal',
      monthDays: [3, 31],
      spiritual: false,
      position: 1,
      ...base,
    } as RoutineBlock
    const pulada = {
      ...data,
      routine: [...data.routine, faxina],
      tasks: [
        task('cama', {
          area: 'casa',
          dueDate: '2026-12-01',
          recurrence: 'FREQ=WEEKLY;BYDAY=TU',
          exdates: ['2026-12-08'],
        }),
      ],
    }
    expect(calendarItemsOn(pulada, TODAY, 'mes').map((i) => i.id)).toContain('faxina')
    expect(calendarItemsOn(pulada, TODAY, 'mes').map((i) => i.id)).toContain('alongar')
    // dia 31 em mês de 30 dias cai no último dia
    expect(calendarItemsOn(pulada, '2026-11-30', 'mes').map((i) => i.id)).toContain('faxina')
    expect(calendarItemsOn(pulada, '2026-12-08', 'semana').map((i) => i.id)).not.toContain('cama')
    expect(calendarItemsOn(pulada, '2026-12-15', 'semana').map((i) => i.id)).toContain('cama')
    const aula = calendarItemsOn(
      {
        ...data,
        eventLogs: [{ id: 'l1', eventId: 'aula', date: TODAY, done: true, ...base }],
      },
      TODAY,
      'dia',
    ).find((i) => i.id === 'aula')!
    expect(aula.checkable && aula.done).toBe(true)
  })
  it('"X vezes" aparece na diária enquanto falta para a meta', () => {
    const caminhar = { id: 'caminhar', title: 'Caminhar', weekdays: [], frequency: 'semanal', target: 2, spiritual: false, position: 2, ...base } as RoutineBlock
    const ingles = habit('ingles', { frequency: 'semanal', target: 1 })
    const flex = { ...data, routine: [caminhar], habits: [ingles], routineLogs: [{ id: 'r1', routineBlockId: 'caminhar', date: '2026-12-01', done: true, ...base }] }
    const dia = calendarItemsOn(flex, TODAY, 'dia')
    expect(dia.find((i) => i.id === 'caminhar')?.origin).toBe('Rotina · 2 vezes por semana · 1 de 2')
    expect(dia.map((i) => i.id)).toContain('ingles')
    expect(calendarItemsOn(flex, TODAY, 'semana').map((i) => i.id)).not.toContain('caminhar')
    // meta cumprida: some dos outros dias, mas fica no dia em que foi feito
    const cumprida = { ...flex, habitLogs: [hlog('ingles', '2026-12-02')] }
    expect(calendarItemsOn(cumprida, TODAY, 'dia').map((i) => i.id)).not.toContain('ingles')
    expect(calendarItemsOn(cumprida, '2026-12-02', 'dia').map((i) => i.id)).toContain('ingles')
  })
  it('conflitos e horários livres', () => {
    const timed = layoutDay(calendarItemsOn(data, TODAY, 'dia'))
    const c = conflictsOf(timed)
    expect(c).toHaveLength(1)
    expect([c[0]!.a.id, c[0]!.b.id].sort()).toEqual(['aula', 'reuniao'])
    expect(timed.find((t) => t.item.id === 'reuniao')).toMatchObject({
      col: 1,
      cols: 2,
      conflict: true,
    })
    expect(freeSlots(timed, toMinutes('07:00'), toMinutes('12:00'))).toEqual([
      { from: toMinutes('07:30'), to: toMinutes('09:30') },
      { from: toMinutes('11:00'), to: toMinutes('12:00') },
    ])
  })
})
