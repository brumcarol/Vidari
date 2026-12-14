import { describe, expect, it } from 'vitest'
import type { BeautyPack, BeautyProduct, BeautyTask, BeautyUse, RoutineBlock, RoutineLog } from './entities'
import { beautyRoutineFields, currentPack, daysBetween, durationLabel, isNearEnd, perWeekLabel, productStats } from './beauty'
import { flexTarget, houseItemsOn, houseLate, timesPerPeriod } from './house'
import { taskProductIds, taskRoutineSteps } from './beauty'
import { isBeautyRoutine, isOwnModuleRoutine } from './day'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const stamp = { createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z' }
const product = (n: number, p: Partial<BeautyProduct> = {}): BeautyProduct => ({ id: id(n), name: `Produto ${n}`, status: 'em_uso', favorite: false, position: n, ...stamp, ...p })
const pack = (n: number, p: Partial<BeautyPack>): BeautyPack => ({ id: id(300 + n), productId: id(1), ...stamp, ...p })
const use = (n: number, date: string, packId: string | null): BeautyUse => ({ id: id(500 + n), productId: id(1), packId, date, ...stamp })
const btask = (n: number, p: Partial<BeautyTask>): BeautyTask => ({ id: id(n), title: `Cuidado ${n}`, frequency: 'semanal', weekdays: [], monthDays: [], productIds: [], steps: [], position: n, ...stamp, ...p })

describe('Beleza: cuidados', () => {
  const c = btask(50, { title: 'Hidratação', steps: [{ id: 'a', title: 'Lavar', productId: id(1) }, { id: 'b', title: 'Máscara', productId: id(2), amount: '1 colher' }, { id: 'c', title: ' ' }], productIds: [id(2), id(3)] })
  it('junta os produtos dos passos e os de fora, sem repetir', () => {
    expect(taskProductIds(c)).toEqual([id(1), id(2), id(3)])
    expect(taskProductIds(null)).toEqual([])
  })
  it('os passos vão para a rotina com o produto e a quantidade', () => {
    expect(taskRoutineSteps(c, [product(1, { name: 'Shampoo' }), product(2, { name: 'Máscara X' })])).toEqual([
      { id: 'a', title: 'Lavar', product: 'Shampoo' },
      { id: 'b', title: 'Máscara', product: 'Máscara X · 1 colher' },
    ])
  })
  it('o cuidado vira atividade da rotina do pilar Beleza, ligada a ele', () => {
    const f = beautyRoutineFields(btask(7, { frequency: 'semanal', weekdays: [0], timeOfDay: '19:00', minutes: 40 }), [])
    expect(f).toMatchObject({ pillar: 'beleza', beautyTaskId: id(7), weekdays: [0], startTime: '19:00', endTime: '19:40', target: null })
    expect(beautyRoutineFields(btask(8, { frequency: 'mensal' }), []).target).toBe(1)
  })
  it('"quantas vezes" vira a meta quando não tem dia fixo', () => {
    expect(flexTarget(btask(9, { frequency: 'semanal', perPeriod: 3 }))).toBe(3)
    expect(flexTarget(btask(9, { frequency: 'semanal', perPeriod: 3, weekdays: [1, 3] }))).toBeNull()
    expect(timesPerPeriod(btask(9, { frequency: 'semanal', perPeriod: 3 }))).toBe(3)
    expect(timesPerPeriod(btask(9, { frequency: 'semanal', weekdays: [1, 3, 5] }))).toBe(3)
  })
})

describe('Beleza: tarefas na rotina (mesmas regras da Casa)', () => {
  const t = btask(1, { frequency: 'semanal', weekdays: [4] }) // quinta
  const b = { id: id(100), ...beautyRoutineFields(t, []), spiritual: false, exdates: [], position: 0, ...stamp } as RoutineBlock
  it('aparece no dia e fica atrasada se passar sem check', () => {
    expect(houseItemsOn([t], [b], [], '2026-12-10', false, 'beautyTaskId').map((i) => i.task.id)).toEqual([t.id])
    expect(houseItemsOn([t], [b], [], '2026-12-10')).toEqual([])
    expect(houseLate([t], [b], [], '2026-12-11', 'beautyTaskId').map((l) => l.date)).toEqual(['2026-12-10'])
    const done: RoutineLog = { id: id(200), routineBlockId: b.id, date: '2026-12-10', done: true, ...stamp }
    expect(houseLate([t], [b], [done], '2026-12-11', 'beautyTaskId')).toEqual([])
  })
  it('conta como rotina de beleza, fora da Rotina geral', () => {
    expect(isBeautyRoutine(b)).toBe(true)
    expect(isOwnModuleRoutine(b)).toBe(true)
  })
})

describe('Beleza: produtos (só com o que foi registrado)', () => {
  const today = '2026-12-14'
  it('sem registros não inventa nada', () => {
    const s = productStats(product(1), [], [], today)
    expect(s).toMatchObject({ uses: 0, perWeek: null, perPack: null, endsOn: null, daysInUse: null, current: null })
  })
  it('usa o "rende X usos" enquanto nenhuma embalagem terminou', () => {
    const p = pack(1, { openedOn: '2026-12-01' })
    const uses = [use(1, '2026-12-01', p.id), use(2, '2026-12-08', p.id)]
    const s = productStats(product(1, { yieldUses: 10 }), [p], uses, today)
    expect(s).toMatchObject({ uses: 2, perPack: 10, perPackFrom: 'rende', usesInCurrent: 2, remaining: 8, daysInUse: 13 })
    // 2 usos em 14 dias = 1 por semana: faltam 8 usos ≈ 56 dias
    expect(s.perWeek).toBe(1)
    expect(s.daysLeft).toBe(56)
    expect(s.endsOn).toBe('2027-02-08')
  })
  it('com embalagens terminadas, usa a média delas (e a duração delas)', () => {
    const a = pack(1, { openedOn: '2026-09-01', finishedOn: '2026-10-01' })
    const b = pack(2, { openedOn: '2026-10-01', finishedOn: '2026-11-10' })
    const c = pack(3, { openedOn: '2026-11-10' })
    const uses = [...Array.from({ length: 10 }, (_, i) => use(i, '2026-09-05', a.id)), ...Array.from({ length: 12 }, (_, i) => use(20 + i, '2026-10-05', b.id)), use(40, '2026-12-10', c.id)]
    const s = productStats(product(1, { yieldUses: 99 }), [a, b, c], uses, today)
    expect(s).toMatchObject({ perPack: 11, perPackFrom: 'embalagens', packDays: 35, finishedPacks: 2, usesInCurrent: 1, remaining: 10 })
    expect(s.current?.id).toBe(c.id)
  })
  it('a embalagem atual é a aberta mais nova; senão a comprada ainda fechada', () => {
    expect(currentPack([pack(1, { openedOn: '2026-10-01' }), pack(2, { openedOn: '2026-11-01' }), pack(3, { boughtOn: '2026-12-01' })])?.id).toBe(id(302))
    expect(currentPack([pack(1, { openedOn: '2026-10-01', finishedOn: '2026-11-01' }), pack(3, { boughtOn: '2026-12-01' })])?.id).toBe(id(303))
    expect(currentPack([pack(1, { openedOn: '2026-10-01', finishedOn: '2026-11-01' })])).toBeNull()
  })
  it('perto de acabar: previsão em até 14 dias ou 15% ou menos da embalagem', () => {
    const p = pack(1, { openedOn: '2026-12-01' })
    const uses = Array.from({ length: 9 }, (_, i) => use(i, addDay('2026-12-01', i), p.id))
    const s = productStats(product(1, { yieldUses: 10 }), [p], uses, today)
    expect(isNearEnd(product(1), s)).toBe(true)
    expect(isNearEnd(product(1, { status: 'pausado' }), s)).toBe(false)
    expect(isNearEnd(product(1), productStats(product(1, { yieldUses: 100 }), [p], uses.slice(0, 2), today))).toBe(false)
  })
})

describe('Beleza: textos', () => {
  it('duração e frequência', () => {
    expect(daysBetween('2026-12-01', '2026-12-14')).toBe(13)
    expect(durationLabel(95)).toBe('3 meses')
    expect(durationLabel(21)).toBe('3 semanas')
    expect(durationLabel(3)).toBe('3 dias')
    expect(perWeekLabel(2)).toBe('2 vezes por semana')
    expect(perWeekLabel(7)).toBe('todo dia')
    expect(perWeekLabel(0.5)).toBe('1 vez a cada 2 semanas')
  })
})

function addDay(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
