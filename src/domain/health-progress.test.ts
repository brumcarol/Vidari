import { describe, expect, it } from 'vitest'
import type { BodyCheckin, FitLog, HealthItem } from './entities'
import { allSpecialties } from './health'
import { addMonths, checkups, doctorBySpecialty, doctorMonths, doctorSummary, healthTimeline, periodRange, trainingStreak, weightInPeriod } from './health-progress'

const base = { createdAt: '2026-01-01T10:00:00Z', updatedAt: '2026-01-01T10:00:00Z', deletedAt: null }
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const item = (n: number, over: Partial<HealthItem> = {}): HealthItem => ({ id: uid(200 + n), ...base, kind: 'consulta', name: `Item ${n}`, description: null, reason: null, prep: null, result: null, coverage: null, returnOn: null, repeatMonths: null, specialty: 'dentista', proId: null, estimated: null, paid: null, date: null, time: null, deadline: null, place: null, notes: null, status: 'preciso_agendar', files: [], position: n, ...over })
const log = (n: number, date: string, over: Partial<FitLog> = {}): FitLog => ({ id: uid(300 + n), ...base, sessionId: null, sessionName: 'Musculação A', modality: 'Musculação', date, startedAt: null, finishedAt: null, seconds: 1800, status: 'concluido', feeling: null, difficulties: null, notes: null, entries: [], ...over })
const ck = (n: number, date: string, weight: number | null): BodyCheckin => ({ id: uid(600 + n), ...base, date, weight, measures: {}, photos: [], notes: null, extra: null })
const today = '2026-12-16'
const specs = allSpecialties([])

describe('Progresso geral: período', () => {
  it('mês, 3 meses e ano, até o fim do mês ou do ano', () => {
    expect(periodRange('mes', today)).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    expect(periodRange('3meses', '2026-02-10')).toEqual({ from: '2025-12-01', to: '2026-02-28' })
    expect(periodRange('ano', today)).toEqual({ from: '2026-01-01', to: '2026-12-31' })
    expect(addMonths('2026-01', -2)).toBe('2025-11')
    expect(addMonths('2026-11', 3)).toBe('2027-02')
  })
})

describe('Progresso geral: Médicos', () => {
  const items = [
    item(1, { status: 'realizado', date: '2026-12-10', paid: 200 }),
    item(2, { status: 'realizado', date: '2026-11-03', paid: 80, specialty: 'oftalmologista' }),
    item(3, { status: 'preciso_agendar' }),
    item(4, { status: 'agendado', date: '2026-12-20' }),
    item(5, { status: 'aguardando_retorno', returnOn: '2026-12-01' }),
    item(6, { status: 'realizado', date: '2026-12-11', paid: 50, deletedAt: '2026-12-12T00:00:00Z' }),
  ]
  it('soma os feitos e o pago no período, o que falta e os retornos perto', () => {
    expect(doctorSummary(items, '2026-12-01', today, today)).toEqual({ done: 1, paid: 200, toDo: 1, scheduled: 1, returnsSoon: 1 })
  })
  it('mês a mês, do mais antigo ao atual', () => {
    expect(doctorMonths(items, today, 3)).toEqual([
      { month: '2026-10', done: 0, paid: 0 },
      { month: '2026-11', done: 1, paid: 80 },
      { month: '2026-12', done: 1, paid: 200 },
    ])
  })
  it('por especialidade, só as que têm algum feito', () => {
    expect(doctorBySpecialty(items, specs, '2026-10-01', today).map((x) => [x.name, x.n])).toEqual([
      ['Dentista', 1],
      ['Oftalmologista', 1],
    ])
  })
})

describe('Progresso geral: check-ups', () => {
  it('em dia, vence logo, atrasado, agendado, sem “repetir” e sem registro', () => {
    const items = [
      item(1, { specialty: 'dentista', status: 'realizado', date: '2026-10-08', repeatMonths: 6 }),
      item(2, { specialty: 'ginecologista', status: 'realizado', date: '2026-01-20', repeatMonths: 12 }),
      item(3, { specialty: 'oftalmologista', status: 'realizado', date: '2025-09-10', repeatMonths: 12 }),
      item(4, { specialty: 'ortopedista', status: 'realizado', date: '2026-05-02' }),
    ]
    const r = checkups(items, specs, today)
    expect(r.map((c) => [c.specialty.key, c.status, c.next])).toEqual([
      ['ginecologista', 'vence_logo', '2027-01-20'],
      ['dentista', 'em_dia', '2027-04-08'],
      ['oftalmologista', 'atrasado', '2026-09-10'],
      ['ortopedista', 'sem_prazo', null],
    ])
    const withScheduled = checkups([...items, item(5, { specialty: 'oftalmologista', status: 'agendado', date: '2027-01-05' })], specs, today)
    expect(withScheduled.find((c) => c.specialty.key === 'oftalmologista')).toMatchObject({ status: 'agendado', scheduled: '2027-01-05' })
    expect(checkups([], specs, today).every((c) => c.status === 'sem_registro')).toBe(true)
  })
  it('não mostra as especialidades escondidas e não passa do fim do mês', () => {
    const hidden = specs.map((s) => (s.key === 'dentista' ? { ...s, hidden: true } : s))
    expect(checkups([], hidden, today).some((c) => c.specialty.key === 'dentista')).toBe(false)
    const r = checkups([item(1, { specialty: 'dentista', status: 'realizado', date: '2026-08-31', repeatMonths: 6 })], specs, today)
    expect(r.find((c) => c.specialty.key === 'dentista')!.next).toBe('2027-02-28')
  })
})

describe('Progresso geral: Treinos e Corpo', () => {
  it('semanas seguidas com treino (a atual só conta se tiver treino)', () => {
    expect(trainingStreak([log(1, '2026-12-08'), log(2, '2026-12-01'), log(3, '2026-11-17')], today)).toBe(2)
    expect(trainingStreak([log(1, '2026-12-15'), log(2, '2026-12-08')], today)).toBe(2)
    expect(trainingStreak([log(1, '2026-11-20')], today)).toBe(0)
  })
  it('peso do primeiro ao último registro do período', () => {
    expect(weightInPeriod([ck(1, '2026-12-05', 70.4), ck(2, '2026-12-12', 69.2), ck(3, '2026-11-28', 71)], '2026-12-01', today)).toEqual({ first: 70.4, last: 69.2, change: -1.2, lastDate: '2026-12-12' })
    expect(weightInPeriod([ck(1, '2026-12-05', null)], '2026-12-01', today)).toBeNull()
  })
  it('linha do tempo junta as três áreas, da mais recente', () => {
    const t = healthTimeline({ items: [item(1, { status: 'realizado', date: '2026-12-10' })], logs: [log(1, '2026-12-15'), log(2, '2026-11-01')], checkins: [ck(1, '2026-12-12', 69)], specialties: specs }, '2026-12-01', today)
    expect(t.map((e) => [e.date, e.area])).toEqual([
      ['2026-12-15', 'treinos'],
      ['2026-12-12', 'corpo'],
      ['2026-12-10', 'medicos'],
    ])
    expect(t[2]!.sub).toBe('Dentista')
  })
})
