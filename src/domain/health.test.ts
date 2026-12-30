import { describe, expect, it } from 'vitest'
import type { BodyCheckin, CalendarEvent, FitExercise, FitLog, FitSession, HabitLog, HealthItem, HealthSpecialty } from './entities'
import { calendarAppointments, allSpecialties, buildRun, exerciseEvolution, habitOnFinish, habitOnLogRemoved, healthGroup, measureSeries, nextAppointments, numberIn, parseNum, prescription, prescriptionLabel, reorderDay, runStatus, runToEntries, saturdayOf, seriesChange, sessionsOnWeekday, sortHealthItems, totalPaid, trainingStats, weekModalities, weekStart, weeklyCounts } from './health'

const base = { createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', deletedAt: null }
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

const session = (n: number, over: Partial<FitSession> = {}): FitSession => ({ id: uid(n), ...base, name: `Treino ${n}`, modality: 'Musculação', focus: null, objective: null, description: null, weekdays: [], period: null, time: null, durationMin: null, notes: null, items: [], planOrder: {}, habitId: null, color: null, archived: false, position: n, ...over })
const exercise = (n: number, over: Partial<FitExercise> = {}): FitExercise => ({ id: uid(100 + n), ...base, name: `Ex ${n}`, modality: null, region: null, description: null, objective: null, media: [], guidance: null, startPosition: null, steps: [], sets: null, reps: null, load: null, duration: null, distance: null, restSec: null, notes: null, adaptations: null, favorite: false, position: n, ...over })
const item = (n: number, over: Partial<HealthItem> = {}): HealthItem => ({ id: uid(200 + n), ...base, kind: 'consulta', name: `Item ${n}`, description: null, reason: null, prep: null, result: null, coverage: null, returnOn: null, repeatMonths: null, specialty: 'dentista', proId: null, estimated: null, paid: null, date: null, time: null, deadline: null, place: null, notes: null, status: 'preciso_agendar', files: [], position: n, ...over })
const log = (n: number, over: Partial<FitLog> = {}): FitLog => ({ id: uid(300 + n), ...base, sessionId: null, sessionName: 'T', modality: 'Musculação', date: '2026-12-14', startedAt: null, finishedAt: null, seconds: 600, status: 'concluido', feeling: null, difficulties: null, notes: null, entries: [], ...over })
const hlog = (over: Partial<HabitLog> = {}): HabitLog => ({ id: uid(400), ...base, habitId: uid(500), date: '2026-12-14', done: true, source: null, sourceId: null, ...over })

describe('Médicos', () => {
  it('junta as especialidades sugeridas (com as mudanças) e as criadas', () => {
    const rows: HealthSpecialty[] = [
      { id: uid(1), ...base, builtinKey: 'dentista', name: 'Dentista da família', color: null, icon: null, hidden: true, position: 1 },
      { id: uid(2), ...base, builtinKey: null, name: 'Dermatologista', color: '#112233', icon: null, hidden: false, position: 9 },
    ]
    const all = allSpecialties(rows)
    expect(all.map((s) => s.key)).toEqual(['ginecologista', 'dentista', 'oftalmologista', 'ortopedista', uid(2)])
    expect(all[1]).toMatchObject({ name: 'Dentista da família', hidden: true, rowId: uid(1) })
    expect(all[4]).toMatchObject({ name: 'Dermatologista', builtin: false })
  })
  it('separa a fazer, agendados e realizados', () => {
    expect(healthGroup('pesquisando')).toBe('afazer')
    expect(healthGroup('aguardando_retorno')).toBe('agendados')
    expect(healthGroup('cancelado')).toBe('historico')
  })
  it('ordena e soma só o que foi pago', () => {
    const xs = [item(1, { deadline: '2027-01-10' }), item(2, { deadline: '2026-12-20' }), item(3)]
    expect(sortHealthItems(xs, 'afazer').map((x) => x.name)).toEqual(['Item 2', 'Item 1', 'Item 3'])
    expect(totalPaid([item(1, { status: 'realizado', paid: 200 }), item(2, { status: 'agendado', paid: 50 })])).toBe(200)
    const next = nextAppointments([item(1, { status: 'agendado', date: '2026-12-10' }), item(2, { status: 'agendado', date: '2026-12-20', time: '09:00' }), item(3, { status: 'agendado', date: '2026-12-20', time: '08:00' })], '2026-12-15')
    expect(next.map((x) => x.name)).toEqual(['Item 3', 'Item 2'])
  })
})

describe('Treinos', () => {
  it('a semana começa no domingo e o registro é no sábado', () => {
    expect(weekStart('2026-12-16')).toBe('2026-12-13')
    expect(saturdayOf('2026-12-13')).toBe('2026-12-19')
  })
  it('lista os treinos do dia na ordem dela e reordena', () => {
    const a = session(1, { weekdays: [1], time: '18:00' })
    const b = session(2, { weekdays: [1], time: '07:00' })
    const c = session(3, { weekdays: [1], planOrder: { '1': 0 } })
    expect(sessionsOnWeekday([a, b, c, session(4, { weekdays: [2] })], 1).map((s) => s.id)).toEqual([c.id, b.id, a.id])
    expect(reorderDay([c, b, a], a.id, 0)).toEqual([{ id: a.id, order: 0 }, { id: c.id, order: 1 }, { id: b.id, order: 2 }])
  })
  it('as linhas da semana: as 4 principais e as outras usadas', () => {
    expect(weekModalities([session(1, { modality: 'yoga' }), session(2, { modality: 'Pilates' })])).toEqual(['Musculação', 'Yoga', 'Alongamento', 'Postura', 'Pilates'])
  })
  it('o treino muda a prescrição só onde preencheu', () => {
    const ex = exercise(1, { sets: 3, reps: '12', load: '10 kg', restSec: 60 })
    const p = prescription({ id: 'a', exerciseId: ex.id, sets: 4, reps: null, load: '20 kg' }, ex)
    expect(p).toMatchObject({ sets: 4, reps: '12', load: '20 kg', restSec: 60 })
    expect(prescriptionLabel(p)).toBe('4 × 12 · 20 kg · descanso 1 min')
  })
  it('o histórico guarda só as séries feitas', () => {
    const ex = exercise(1, { sets: 3, reps: '10' })
    const s = session(1, { items: [{ id: 'a', exerciseId: ex.id }, { id: 'b', exerciseId: exercise(2).id }] })
    const run = buildRun(s, [ex])
    expect(run[0]!.sets).toHaveLength(3)
    run[0]!.sets[0] = { reps: '', load: '20', done: true }
    run[0]!.sets[1] = { reps: '8', load: '22,5', done: true }
    run[1]!.skipped = true
    const entries = runToEntries(run)
    expect(entries[0]).toMatchObject({ done: true, sets: [{ reps: '10', load: '20' }, { reps: '8', load: '22,5' }] })
    expect(entries[1]).toMatchObject({ done: false, skipped: true, sets: [] })
    expect(runStatus(entries)).toBe('parcial')
    expect(numberIn('22,5 kg')).toBe(22.5)
    const evo = exerciseEvolution([log(1, { entries: entries.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x, reps: x.reps ?? null, load: x.load ?? null })) })) })], ex.id)
    expect(evo).toEqual([{ date: '2026-12-14', load: 22.5, reps: 18, sets: 2 }])
  })
  it('planejados × feitos e a frequência por semana', () => {
    const s = session(1, { weekdays: [1, 3], createdAt: '2026-11-01T00:00:00Z' })
    const st = trainingStats([s], [log(1, { date: '2026-12-14' }), log(2, { date: '2026-12-16', status: 'parcial' })], '2026-12-13', '2026-12-19')
    expect(st).toMatchObject({ planned: 2, done: 2, complete: 1, perWeek: 2 })
    expect(weeklyCounts([log(1, { date: '2026-12-14' }), log(2, { date: '2026-12-08' })], '2026-12-15', 2)).toEqual([{ start: '2026-12-06', count: 1 }, { start: '2026-12-13', count: 1 }])
  })
  it('hábito: marca uma vez só e desfaz só o que o treino marcou', () => {
    expect(habitOnFinish(undefined)).toBe('criar')
    expect(habitOnFinish(hlog({ done: true }))).toBe('nada')
    expect(habitOnFinish(hlog({ done: false }))).toBe('marcar')
    expect(habitOnLogRemoved(hlog({ source: null }), uid(1), [])).toEqual({ action: 'nada' })
    expect(habitOnLogRemoved(hlog({ source: 'treino', sourceId: uid(1) }), uid(1), [])).toEqual({ action: 'desmarcar' })
    expect(habitOnLogRemoved(hlog({ source: 'treino', sourceId: uid(1) }), uid(1), [uid(2)])).toEqual({ action: 'passar', to: uid(2) })
  })
})

describe('Progresso', () => {
  const ck = (date: string, weight: number | null, cintura?: number): BodyCheckin => ({ id: uid(Number(date.slice(8)) + 600), ...base, date, weight, measures: cintura ? { cintura } : {}, photos: [], notes: null, extra: null })
  it('medidas por semana e por mês, sem julgamento', () => {
    const cs = [ck('2026-11-07', 70, 80), ck('2026-11-14', 69, 79), ck('2026-12-05', null, 78)]
    expect(measureSeries(cs, 'peso', 'semana')).toEqual([{ date: '2026-11-07', value: 70 }, { date: '2026-11-14', value: 69 }])
    expect(measureSeries(cs, 'cintura', 'mes')).toEqual([{ date: '2026-11-01', value: 79.5 }, { date: '2026-12-01', value: 78 }])
    expect(seriesChange(measureSeries(cs, 'cintura', 'semana'))).toBe(-2)
    expect(parseNum('70,5')).toBe(70.5)
    expect(parseNum('')).toBeNull()
  })
})

describe('consultas marcadas direto no Calendário (30/12)', () => {
  it('entram só as do tipo Consulta, na próxima data e em ordem', () => {
    const e = (id: string, date: string, more: object = {}) => ({ id, title: id, date, allDay: false, kind: 'consulta', createdAt: '', updatedAt: '', ...more }) as unknown as CalendarEvent
    const out = calendarAppointments([e('b', '2027-01-05'), e('a', '2026-12-16', { recurrence: 'FREQ=WEEKLY' }), e('foi', '2026-12-01'), e('aula', '2027-01-01', { kind: 'aula' })], '2026-12-30')
    expect(out.map((x) => [x.event.id, x.date])).toEqual([['a', '2026-12-30'], ['b', '2027-01-05']])
  })
})
