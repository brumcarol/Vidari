import { describe, expect, it } from 'vitest'
import { buildDayMarks, marksOn, type MarkSources } from './day-marks'
import type { CalendarEvent } from './entities'

const at = '2026-12-01T12:00:00.000Z'
const none = Object.fromEntries('looks plans journalDays journalPages therapy sessions titles books readings hobbies fitLogs places placeItems shopLists health episodes situations bills incomes expenses poems uses products meals foodItems body wishes spiritual'.split(' ').map((k) => [k, []])) as unknown as MarkSources
const make = (x: object) => buildDayMarks({ ...none, ...x } as MarkSources)
const kinds = (m: { kind: string }[]) => m.map((x) => x.kind)

describe('ícones do dia', () => {
  it('junta o que cada página tem naquele dia', () => {
    const idx = make({
      looks: [{ id: 'l', name: 'Café' }], plans: [{ date: '2026-12-10', lookId: 'l', status: 'usado' }],
      journalDays: [{ day: '2026-12-10', title: 'Bom', answers: {}, freeText: null }, { day: '2026-12-11', title: null, answers: {}, freeText: '' }],
      titles: [{ id: 's', kind: 'serie', title: 'Marés', seasons: [{ episodes: [{ watched: true, watchedOn: '2026-12-10' }, { watched: true, watchedOn: '2026-12-10' }] }] }],
      hobbies: [{ id: 'h', name: 'Aquarela', journal: [{ id: '1', date: '2026-12-10', minutes: 90 }] }],
    })
    expect(kinds(idx.get('2026-12-10')!)).toEqual(['look', 'diario', 'serie', 'hobby'])
    expect(idx.get('2026-12-10')!.find((m) => m.kind === 'serie')!.items[0]!.note).toBe('2 episódios')
    // um dia do diário aberto e vazio não ganha ícone
    expect(idx.get('2026-12-11')).toBeUndefined()
  })
  it('o diário terapêutico só diz que tem registro, nunca o conteúdo', () => {
    const idx = make({ therapy: [{ kind: 'emocao', at, day: '2026-12-10', title: 'segredo', body: 'segredo' }] })
    expect(JSON.stringify(idx.get('2026-12-10'))).not.toContain('segredo')
  })
  it('a ida ao mercado que repete aparece em cada dia', () => {
    const e = { id: 'e', title: 'Mercado', kind: 'mercado', date: '2026-12-05', recurrence: 'FREQ=WEEKLY;BYDAY=SA', exdates: [] } as unknown as CalendarEvent
    expect(kinds(marksOn(new Map(), [e], '2026-12-12'))).toEqual(['mercado'])
    expect(marksOn(new Map(), [e], '2026-12-13')).toEqual([])
  })
})
