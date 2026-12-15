import { describe, expect, it } from 'vitest'
import type { Habit, HabitLog, TherapyEntry } from './entities'
import { moodByHabit } from './mood-habits'

const T = '2026-12-01T00:00:00.000Z'
let n = 0
const uid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`
const day = (i: number) => `2026-11-${String(i).padStart(2, '0')}`
const emo = (d: string, intensity: number): TherapyEntry => ({ id: uid(), createdAt: T, updatedAt: T, kind: 'emocao', at: d, day: d, title: null, body: '', data: { emotions: ['Calma'], intensity }, tags: [], favorite: false, position: 0 })
const habit = { id: uid(), createdAt: T, updatedAt: T, name: 'Caminhar', archived: false } as unknown as Habit
const log = (d: string): HabitLog => ({ id: uid(), createdAt: T, updatedAt: T, habitId: habit.id, date: d, done: true })

describe('hábitos e emoções', () => {
  it('média da intensidade nos dias que fez e nos que não fez (a maior do dia)', () => {
    const entries = [...[1, 2, 3, 4, 5].map((i) => emo(day(i), 3)), emo(day(1), 2), ...[6, 7, 8, 9, 10].map((i) => emo(day(i), 7))]
    const logs = [1, 2, 3, 4, 5].map((i) => log(day(i)))
    const [r] = moodByHabit(entries, [habit], logs, day(1), day(30))
    expect(r).toMatchObject({ name: 'Caminhar', withDays: 5, withAvg: 3, withoutDays: 5, withoutAvg: 7 })
  })
  it('sem dias suficientes de cada lado, não mostra', () => {
    const entries = [1, 2, 3, 4, 5, 6].map((i) => emo(day(i), 5))
    expect(moodByHabit(entries, [habit], [log(day(1))], day(1), day(30))).toEqual([])
    expect(moodByHabit([], [habit], [], day(1), day(30))).toEqual([])
  })
})
