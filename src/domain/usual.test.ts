import { expect, it } from 'vitest'
import type { CalendarEvent, FinExpense } from './entities'
import { usualEvents, usualExpenses } from './usual'

it('o de sempre: só o que se repete, o mais usado primeiro, com os dados do último', () => {
  const e = (description: string, date: string, category: string) => ({ description, date, category, paymentMethod: 'Pix' }) as FinExpense
  const r = usualExpenses([e('Padaria', '2026-12-01', 'a'), e('padaria', '2026-12-05', 'b'), e('Cinema', '2026-12-02', 'c')])
  expect(r.top).toEqual([{ description: 'padaria', category: 'b', paymentMethod: 'Pix' }])
  const v = (title: string, date: string, recurrence: unknown = null) => ({ title, date, recurrence }) as CalendarEvent
  expect(usualEvents([v('Dentista', '2026-01-02'), v('Dentista', '2026-05-02'), v('Aula', '2026-01-01', {}), v('Aula', '2026-01-02', {})]).map((x) => x.date)).toEqual(['2026-05-02'])
})
