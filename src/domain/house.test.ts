import { describe, expect, it } from 'vitest'
import type { HouseTask, RoutineBlock, RoutineLog } from './entities'
import { calendarItemsOn } from './calendar'
import { routineLate, describeWhen, houseCount, houseItemsOn, houseLate, houseTaskStatus, houseWeek, lateLabel, perDayOf, periodOfTask, routineFieldsOf, stepTimes, timesDone, timesLabel, weekCheckDay } from './house'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const stamp = { createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' }
const task = (n: number, p: Partial<HouseTask>): HouseTask => ({ id: id(n), title: `Tarefa ${n}`, frequency: 'semanal', weekdays: [], monthDays: [], steps: [], products: [], position: n, ...stamp, ...p })
const block = (t: HouseTask, n: number): RoutineBlock => ({ id: id(100 + n), ...routineFieldsOf(t), spiritual: false, pillar: null, exdates: [], position: n, ...stamp }) as RoutineBlock
const log = (b: RoutineBlock, date: string, n: number): RoutineLog => ({ id: id(200 + n), routineBlockId: b.id, date, done: true, ...stamp })

describe('Casa: o "quando" de cada tarefa', () => {
  it('descreve todo dia (horário ou período), toda semana e todo mês', () => {
    expect(describeWhen(task(1, { frequency: 'diario', timeOfDay: '20:00' }))).toBe('todo dia · 20:00')
    expect(describeWhen(task(1, { frequency: 'diario', period: 'manha' }))).toBe('todo dia · manhã')
    expect(describeWhen(task(1, { frequency: 'semanal', weekdays: [4] }))).toBe('toda quinta')
    expect(describeWhen(task(1, { frequency: 'semanal', weekdays: [1, 4] }))).toBe('seg e qui')
    expect(describeWhen(task(1, { frequency: 'mensal', monthDays: [10] }))).toBe('todo dia 10')
    expect(describeWhen(task(1, { frequency: 'mensal', monthDays: [25, 10] }))).toBe('dias 10 e 25')
  })
  it('o período vem do horário, ou do escolhido', () => {
    expect(periodOfTask({ timeOfDay: '20:00', period: 'manha' })).toBe('noite')
    expect(periodOfTask({ timeOfDay: null, period: 'tarde' })).toBe('tarde')
  })
  it('na rotina, vira atividade com o mesmo dia, horário e passos (sem dia = 1 vez no período)', () => {
    const t = task(1, { frequency: 'semanal', weekdays: [4], timeOfDay: '10:00', minutes: 25, steps: [{ id: 'a', title: 'Grades de molho' }, { id: 'b', title: ' ' }] })
    const f = routineFieldsOf(t)
    expect(f).toMatchObject({ frequency: 'semanal', weekdays: [4], startTime: '10:00', endTime: '10:25', houseTaskId: t.id, target: null })
    expect(f.steps).toEqual([{ id: 'a', title: 'Grades de molho' }])
    expect(routineFieldsOf(task(2, { frequency: 'mensal' })).target).toBe(1)
  })
})

describe('Casa: dia, atrasadas e contagem', () => {
  const louca = task(1, { frequency: 'diario', period: 'noite', roomId: id(900) })
  const fogao = task(2, { frequency: 'semanal', weekdays: [4], roomId: id(900) }) // quinta
  const banheiro = task(3, { frequency: 'semanal', weekdays: [2] }) // terça
  const livre = task(4, { frequency: 'semanal' }) // 1 vez na semana, sem dia
  const fora = task(5, { frequency: 'diario' }) // não está na rotina
  const tasks = [louca, fogao, banheiro, livre, fora]
  const blocks = [block(louca, 1), block(fogao, 2), block(banheiro, 3), block(livre, 4)]

  it('o dia mostra só o que está na rotina e cai naquele dia', () => {
    const qui = houseItemsOn(tasks, blocks, [], '2026-12-03').map((i) => i.task.title)
    expect(qui).toEqual(['Tarefa 1', 'Tarefa 2'])
    // a "1 vez na semana" entra na Diária até ser feita
    expect(houseItemsOn(tasks, blocks, [], '2026-12-03', true).map((i) => i.task.title)).toContain('Tarefa 4')
    expect(houseItemsOn(tasks, blocks, [log(blocks[3]!, '2026-12-01', 1)], '2026-12-03', true).map((i) => i.task.title)).not.toContain('Tarefa 4')
  })
  it('atrasada: passou o dia na semana sem check; feita depois, sai', () => {
    const late = houseLate(tasks, blocks, [], '2026-12-03')
    expect(late.map((l) => l.task.title)).toEqual(['Tarefa 3'])
    expect(lateLabel(late[0]!)).toBe('era terça')
    expect(houseLate(tasks, blocks, [log(blocks[2]!, '2026-12-03', 2)], '2026-12-03')).toEqual([])
    // na semana seguinte, recomeça
    expect(houseLate(tasks, blocks, [], '2026-12-06')).toEqual([])
  })
  it('conta o que a casa pedia e o que foi feito, também por cômodo', () => {
    const logs = [log(blocks[0]!, '2026-12-01', 3), log(blocks[1]!, '2026-12-03', 4)]
    expect(houseCount(tasks, blocks, logs, '2026-11-29', '2026-12-05')).toEqual({ total: 7 + 1 + 1, done: 2 })
    expect(houseCount(tasks, blocks, logs, '2026-11-29', '2026-12-05', id(900))).toEqual({ total: 8, done: 2 })
  })
  it('no Calendário, vem como "Casa" e no período escolhido', () => {
    const data = { events: [], eventLogs: [], tasks: [], taskLogs: [], routine: blocks, routineLogs: [], habits: [], habitLogs: [], houseTasks: tasks }
    const item = calendarItemsOn(data, '2026-12-03', 'dia').find((i) => i.id === blocks[0]!.id)!
    expect(item.origin).toBe('Casa · diária')
    expect(item.period).toBe('noite')
  })
})

describe('Casa no Calendário principal: em quais visões aparece', () => {
  const quinta = task(11, { frequency: 'semanal', weekdays: [4] })
  const mensal = task(12, { frequency: 'mensal', monthDays: [10] })
  const diaria = task(13, { frequency: 'diario', period: 'manha' })
  const tasks = [quinta, mensal, diaria]
  const blocks = [block(quinta, 11), block(mensal, 12), block(diaria, 13)]
  const data = { events: [], eventLogs: [], tasks: [], taskLogs: [], routine: blocks, routineLogs: [], habits: [], habitLogs: [], houseTasks: tasks }
  const on = (iso: string, view: 'mes' | 'semana' | 'dia') => calendarItemsOn(data, iso, view).map((i) => i.title)

  it('toda quinta: na Mensal, na Semanal e na Diária, só às quintas', () => {
    for (const qui of ['2026-12-03', '2026-12-10', '2026-12-17']) {
      expect(on(qui, 'semana')).toContain('Tarefa 11')
      expect(on(qui, 'dia')).toContain('Tarefa 11')
      expect(on(qui, 'mes')).toContain('Tarefa 11')
    }
    expect(on('2026-12-04', 'semana')).not.toContain('Tarefa 11')
    expect(on('2026-12-04', 'mes')).not.toContain('Tarefa 11')
    expect(on('2026-12-04', 'dia')).not.toContain('Tarefa 11')
  })
  it('todo dia 10: na Mensal, na Semanal e na Diária, só no dia 10', () => {
    for (const v of ['mes', 'semana', 'dia'] as const) {
      expect(on('2026-12-10', v)).toContain('Tarefa 12')
      expect(on('2027-01-10', v)).toContain('Tarefa 12')
      expect(on('2026-12-11', v)).not.toContain('Tarefa 12')
    }
  })
  it('todo dia: nas três visões, todos os dias (28/12)', () => {
    for (const d of ['2026-12-03', '2026-12-04', '2026-12-05']) {
      expect(on(d, 'dia')).toContain('Tarefa 13')
      expect(on(d, 'semana')).toContain('Tarefa 13')
      expect(on(d, 'mes')).toContain('Tarefa 13')
    }
  })
})

describe('Catálogo: a situação de cada tarefa', () => {
  // 16/12/2026 é quarta
  const today = '2026-12-16'
  it('fora da rotina, para hoje e feita hoje', () => {
    expect(houseTaskStatus(null, [], today).state).toBe('fora')
    const b = block(task(1, { frequency: 'diario' }), 1)
    expect(houseTaskStatus(b, [], today)).toMatchObject({ state: 'hoje', pending: true, label: 'para hoje' })
    expect(houseTaskStatus(b, [log(b, today, 1)], today)).toMatchObject({ state: 'feita', pending: false, label: 'feita hoje' })
  })
  it('semanal de dia fixo: atrasada quando o dia passou sem check; feita na semana; senão a próxima data', () => {
    const b = block(task(2, { frequency: 'semanal', weekdays: [1] }), 2)
    expect(houseTaskStatus(b, [], today)).toMatchObject({ state: 'atrasada', label: 'atrasada · era segunda', pending: true })
    expect(houseTaskStatus(b, [log(b, '2026-12-14', 1)], today)).toMatchObject({ state: 'feita', label: 'feita nesta semana' })
    const fri = block(task(3, { frequency: 'semanal', weekdays: [5] }), 3)
    expect(houseTaskStatus(fri, [], today)).toMatchObject({ state: 'em-dia', label: 'próxima: sex, 18/12', pending: false })
  })
  it('as de “X vezes” mostram quanto falta no período', () => {
    const b = block(task(4, { frequency: 'mensal' }), 4)
    expect(houseTaskStatus(b, [], today)).toMatchObject({ state: 'falta', label: 'falta 1 no mês', pending: true })
    expect(houseTaskStatus(b, [log(b, '2026-12-02', 1)], today)).toMatchObject({ state: 'feita', label: 'feita neste mês' })
  })
})

describe('Casa: tarefa de várias vezes no dia (ex.: lavar a louça)', () => {
  it('a atividade da rotina leva as vezes no dia; sem número, é 1', () => {
    expect(routineFieldsOf(task(1, { frequency: 'diario', timesPerDay: 3 })).timesPerDay).toBe(3)
    expect(routineFieldsOf(task(1, { frequency: 'diario' })).timesPerDay).toBe(1)
    expect(perDayOf({})).toBe(1)
    expect(perDayOf({ timesPerDay: 40 })).toBe(12)
  })
  it('cada check soma uma vez e só fica feita na última; desmarcar tira uma', () => {
    expect(stepTimes(3, 0, true)).toEqual({ times: 1, done: false })
    expect(stepTimes(3, 2, true)).toEqual({ times: 3, done: true })
    expect(stepTimes(3, 3, true)).toEqual({ times: 3, done: true })
    expect(stepTimes(3, 3, false)).toEqual({ times: 2, done: false })
    expect(stepTimes(3, 0, false)).toEqual({ times: 0, done: false })
  })
  it('conta pelo registro do dia; registro antigo feito sem contagem vale todas', () => {
    expect(timesDone(null, 3)).toBe(0)
    expect(timesDone({ done: false, times: 2 }, 3)).toBe(2)
    expect(timesDone({ done: true }, 3)).toBe(3)
    expect(timesDone({ done: false }, 3)).toBe(0)
    expect(timesLabel(3, 1)).toBe('1 de 3 vezes')
    expect(timesLabel(1, 1)).toBeNull()
  })
  it('o dia da Casa e o Calendário mostram quantas vezes já fez', () => {
    const t = task(5, { frequency: 'diario', timesPerDay: 3 })
    const b = block(t, 5)
    const l: RoutineLog = { ...log(b, '2026-12-14', 5), done: false, times: 2 }
    const [it] = houseItemsOn([t], [b], [l], '2026-12-14')
    expect(it).toMatchObject({ done: false, times: 2, perDay: 3 })
    const items = calendarItemsOn({ events: [], eventLogs: [], tasks: [], taskLogs: [], routine: [b], routineLogs: [l], habits: [], habitLogs: [] }, '2026-12-14', 'dia')
    expect(items.find((x) => x.id === b.id)?.origin).toContain('2 de 3 vezes')
  })
})

describe('Casa: as coisas desta semana (23/12)', () => {
  // quarta-feira, 23/12; a semana vai de domingo 20 a sábado 26
  const today = '2026-12-23'
  const seg = task(1, { title: 'Banheiro', weekdays: [1] })
  const duas = task(2, { title: 'Aspirar', weekdays: [2, 5] })
  const livre = task(3, { title: 'Trocar toalhas' })
  const dia = task(4, { title: 'Louça', frequency: 'diario' })
  const blocks = [seg, duas, livre, dia].map((t, i) => block(t, i + 1))
  it('traz só as semanais, na ordem dos dias, com o que falta e o que passou', () => {
    const w = houseWeek([seg, duas, livre, dia], blocks, [log(blocks[1]!, '2026-12-22', 1)], today)
    expect(w.map((x) => [x.task.title, x.done, x.total, x.late])).toEqual([['Banheiro', 0, 1, '2026-12-21'], ['Aspirar', 1, 2, null], ['Trocar toalhas', 0, 1, null]])
  })
  it('o check vale hoje; se hoje já foi, o dia anterior desta semana ainda sem check', () => {
    expect(weekCheckDay({ doneOn: [] }, today)).toBe('2026-12-23')
    expect(weekCheckDay({ doneOn: ['2026-12-23'] }, today)).toBe('2026-12-22')
  })
})

describe('atrasadas só depois de existir (30/12)', () => {
  const b = (createdAt: string) => ({ id: 'b1', title: 'x', weekdays: [1], frequency: 'semanal', position: 0, spiritual: false, exdates: [], createdAt, updatedAt: createdAt }) as unknown as RoutineBlock
  it('criada na quarta não fica devendo a segunda que passou; criada antes, fica', () => {
    expect(routineLate([b('2026-12-30T15:00:00Z')], [], '2026-12-30')).toEqual([])
    expect(routineLate([b('2026-12-20T15:00:00Z')], [], '2026-12-30').map((l) => l.date)).toEqual(['2026-12-28'])
  })
})
