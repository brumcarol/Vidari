import { afterEach, describe, expect, it } from 'vitest'
import { PAGES, type PageDef } from '@/config/navigation'
import { setRegionPrefs } from '@/lib/format'
import type { PlanCycle } from './entities'
import { changesOf, clashes, monthToPlan, monthWindow, PLAN_PREFS, planDueOn, reviewDayOf, weekAfter, weeksOf, weekToReview } from './planning'
import { STAGE_ROWS } from './planning-rows'
import { allStages, appStages, NOT_STAGES, progressOf, STAGE_EXTRAS, stepsOf } from './planning-stages'

const prefs = { ...PLAN_PREFS, since: '2026-01-01' }
const cycle = (x: Partial<PlanCycle>): PlanCycle => ({ id: 'c', createdAt: '', updatedAt: '', kind: 'mes', key: '2027-01', done: false, steps: {}, notes: {}, priorities: [], picks: [], roster: [], snaps: {}, ...x })
const month = (iso: string, cycles: PlanCycle[] = [], p = prefs) => planDueOn(iso, cycles, p).filter((d) => d.kind === 'mes').map((d) => d.key)
const week = (iso: string, cycles: PlanCycle[] = [], p = prefs) => planDueOn(iso, cycles, p).filter((d) => d.kind === 'semana').map((d) => d.key)
afterEach(() => setRegionPrefs({ weekStart: 0 }))

describe('a tarefa do mês', () => {
  it('começa três dias antes do último dia, em mês de 31, 30, 28 e 29 dias', () => {
    expect(monthWindow('2027-02', 3)).toEqual({ from: '2027-01-28', to: '2027-01-31' })
    expect(monthWindow('2027-05', 3)).toEqual({ from: '2027-04-27', to: '2027-04-30' })
    expect(monthWindow('2027-03', 3)).toEqual({ from: '2027-02-25', to: '2027-02-28' })
    expect(monthWindow('2028-03', 3)).toEqual({ from: '2028-02-26', to: '2028-02-29' })
  })
  it('é uma só, sempre do mês seguinte, também na virada do ano', () => {
    expect(month('2026-12-27')).toEqual([])
    for (const d of ['28', '29', '30', '31']) expect(month(`2026-12-${d}`)).toEqual(['2027-01'])
    expect(month('2027-01-01')).toEqual([])
  })
  it('adiada, aparece só no novo dia e não muda o mês de destino', () => {
    const c = [cycle({ taskDate: '2027-01-02' })]
    expect(month('2026-12-30', c)).toEqual([])
    expect(month('2027-01-02', c)).toEqual(['2027-01'])
  })
  it('desligada ou antes de existir, não aparece', () => {
    expect(month('2026-12-30', [], { ...prefs, month: false })).toEqual([])
    expect(month('2026-11-30', [], PLAN_PREFS)).toEqual([])
  })
})
describe('a revisão de sábado', () => {
  it('prepara a semana que começa depois, com início no domingo ou na segunda', () => {
    expect(week('2027-01-02')).toEqual(['2027-01-03'])
    expect(week('2027-01-01')).toEqual([])
    expect(weekToReview('2027-01-02', [], prefs)).toBe('2027-01-03')
    setRegionPrefs({ weekStart: 1 })
    expect(week('2027-01-02')).toEqual(['2027-01-04'])
    expect(reviewDayOf('2027-01-04', 6)).toBe('2027-01-02')
    expect(weekAfter('2027-01-04')).toBe('2027-01-04')
  })
  it('na semana que ficou sem revisão, ainda abre a de agora', () => {
    expect(weekToReview('2027-01-04', [], prefs)).toBe('2027-01-03')
    expect(weekToReview('2027-01-04', [cycle({ kind: 'semana', key: '2027-01-03', done: true })], prefs)).toBe('2027-01-10')
  })
})
it('o mês aberto é o próximo; o atual só se ficou pela metade', () => {
  expect(monthToPlan('2026-12-28', [])).toBe('2027-01')
  expect(monthToPlan('2027-01-05', [cycle({ steps: { inbox: { s: 'ok', at: '' } } })])).toBe('2027-01')
  expect(monthToPlan('2027-01-05', [cycle({ done: true })])).toBe('2027-02')
})
it('as semanas cobrem o mês inteiro, de quatro a seis', () => {
  expect(weeksOf('2027-01').map((w) => w.from)).toEqual(['2026-12-27', '2027-01-03', '2027-01-10', '2027-01-17', '2027-01-24', '2027-01-31'])
  expect(weeksOf('2026-02')).toHaveLength(4)
})
it('compara a semana: novo, saiu, mudou de dia ou de hora', () => {
  const s = (k: string, d: string, h = '') => ({ k, t: k, d, s: h })
  const out = changesOf([s('a', '2027-01-03', '10:00'), s('b', '2027-01-04'), s('fica', '2027-01-05')], [s('a', '2027-01-03', '11:00'), s('c', '2027-01-06'), s('fica', '2027-01-05')], (d) => d.slice(8))
  expect(out.map((c) => `${c.title}: ${c.what}`)).toEqual(['a: era 03 às 10:00, agora é 03 às 11:00', 'b: saiu, estava em 04', 'c: novo, 06'])
})
it('conflito é horário que se encosta; coisa feita não conta', () => {
  const i = (key: string, start: string, end: string | null = null, done = false) => ({ key, title: key, start, end, done })
  expect(clashes([i('a', '10:00', '11:00'), i('b', '10:30'), i('c', '11:00')]).map((x) => x.map((y) => y.key).join())).toEqual(['a,b'])
  expect(clashes([i('a', '10:00'), i('b', '10:30')])).toEqual([])
  expect(clashes([i('a', '10:00'), i('b', '10:00', null, true)])).toEqual([])
})
describe('o registro das etapas', () => {
  it('toda página pronta do app é etapa ou parte de uma', () => {
    const stages = appStages()
    const covered = new Set(stages.flatMap((s) => [s.id, ...s.subs.flatMap((x) => (x.page ? [x.page.key] : []))]))
    const lost = PAGES.filter((p) => p.stage === 'ready' && p.group !== 'sistema' && !p.inside && !NOT_STAGES.includes(p.key) && !covered.has(p.key))
    expect(lost.map((p) => p.key)).toEqual([])
    for (const k of [...Object.keys(STAGE_EXTRAS), ...Object.keys(STAGE_ROWS)]) if (k !== 'favoritos-do-mes') expect(stages.map((s) => s.id)).toContain(k)
  })
  it('página nova no menu vira etapa sozinha e não reabre mês concluído', () => {
    const nova = { key: 'nova', path: '/nova', label: 'Página nova', icon: 'sun', group: 'interesses', stage: 'ready', summary: 'O que ela faz.' } as PageDef
    expect(appStages([...PAGES, nova]).find((s) => s.id === 'nova')).toMatchObject({ name: 'Página nova', help: 'O que ela faz.', when: 'ambos' })
    const old = cycle({ done: true, roster: [{ id: 'inbox', name: 'Caixa de entrada', group: 'organizacao' }], steps: { inbox: { s: 'ok', at: '' } } })
    expect(stepsOf('mes', '2027-01', prefs, old).map((s) => s.id)).toEqual(['inbox'])
    expect(progressOf(stepsOf('mes', '2027-01', prefs, old), old)).toMatchObject({ seen: 1, total: 1, left: 0 })
  })
  it('ordem, desligar e etapa dela valem no roteiro', () => {
    const p = { ...prefs, order: ['metas', 'inbox'], off: ['casa'], own: [{ id: 'sua-1', name: 'Minha', group: 'organizacao' }] }
    expect(allStages(p).slice(0, 2).map((s) => s.id)).toEqual(['metas', 'inbox'])
    const ids = stepsOf('mes', '2027-01', p).map((s) => s.id)
    expect(ids).toContain('sua-1')
    expect(ids).not.toContain('casa')
    expect(ids.at(-1)).toBe('semana-6')
  })
})
