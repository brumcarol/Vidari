import { describe, expect, it } from 'vitest'
import type { CalendarItem } from './calendar'
import { groupDay, moveInDay, nowMarks, placeAt, slotOf, sortPlaced, stepInDay } from './day-order'

const it_ = (key: string, over: Partial<CalendarItem> = {}): CalendarItem => ({
  key,
  kind: key.startsWith('t:') ? 'task' : key.startsWith('e:') ? 'event' : 'routine',
  id: key.slice(2),
  title: key,
  pillar: null,
  start: null,
  end: null,
  origin: '',
  checkable: true,
  done: false,
  logId: null,
  ...over,
})

describe('groupDay', () => {
  it('separa por período; sem horário vai pelo período escolhido e pela ordem', () => {
    const items = [it_('r:b', { position: 2 }), it_('r:a', { start: '08:00' }), it_('t:c', { position: 1 }), it_('r:d', { start: '19:00' }), it_('r:e', { period: 'tarde' })]
    const g = groupDay(items, { 'r:b': 'manha' })
    expect(g.map((x) => [x.slot, x.items.map((i) => i.key)])).toEqual([
      ['manha', ['r:a', 'r:b']],
      ['tarde', ['r:e']],
      ['noite', ['r:d']],
      ['sem', ['t:c']],
    ])
  })
  it('com `all`, devolve os períodos vazios também', () => {
    expect(groupDay([it_('r:a')], {}, true).map((g) => g.slot)).toEqual(['manha', 'tarde', 'noite', 'sem'])
  })
  it('a hora manda no período, mesmo com período escolhido', () => {
    expect(slotOf(it_('r:a', { start: '13:00' }), { 'r:a': 'manha' })).toBe('tarde')
  })
})

describe('moveInDay', () => {
  const groups = () => groupDay([it_('r:a', { position: 0, period: 'manha' }), it_('t:b', { position: 1, period: 'manha' }), it_('r:c', { position: 5 }), it_('e:x', { start: '09:00' })])
  it('muda de período e entra no lugar escolhido', () => {
    const m = moveInDay(groups(), 'r:c', 'manha', 2)!
    expect(m.slot).toBe('manha')
    expect(m.positions).toEqual([{ item: expect.objectContaining({ key: 'r:c' }), position: 0.5 }])
  })
  it('só muda a ordem dentro do mesmo período', () => {
    const m = moveInDay(groups(), 't:b', 'manha', 1)!
    expect(m.slot).toBeNull()
    expect(m.positions.map((p) => [p.item.key, p.position])).toEqual([['t:b', -1]])
  })
  it('compromisso e coisa com hora não se arrastam', () => {
    expect(moveInDay(groups(), 'e:x', 'tarde', 0)).toBeNull()
  })
  it('soltar no mesmo lugar não muda nada', () => {
    expect(moveInDay(groups(), 'r:a', 'manha', 1)).toBeNull()
  })
})

describe('sem horário entre as com horário', () => {
  const items = [it_('r:a', { start: '07:00' }), it_('t:p', { position: 0 }), it_('r:b', { start: '14:00' })]
  it('sem lugar escolhido, fica depois das com horário', () => expect(sortPlaced(items).map((i) => i.key)).toEqual(['r:a', 'r:b', 't:p']))
  it('com lugar escolhido, fica logo depois daquela hora', () => expect(sortPlaced(items, { 't:p': '07:00|2' }).map((i) => i.key)).toEqual(['r:a', 't:p', 'r:b']))
  it('soltar entre as com horário guarda o lugar', () => {
    const rest = [items[0]!, items[2]!]
    expect(placeAt(rest, items[1]!, 1).anchor).toBe('07:00|2')
    expect(placeAt(rest, items[1]!, 0, {}, '00:00').anchor).toBe('00:00|0')
    expect(placeAt(rest, items[1]!, 2).anchor).toBeNull()
  })
  it('no dia, mover entre as com horário do mesmo período', () => {
    const g = groupDay([it_('r:a', { start: '07:00' }), it_('r:b', { start: '09:00' }), it_('t:p', { period: 'manha' })])
    const m = moveInDay(g, 't:p', 'manha', 1)!
    expect(m.anchor).toBe('07:00|2')
    expect(groupDay([it_('r:a', { start: '07:00' }), it_('r:b', { start: '09:00' }), it_('t:p', { period: 'manha' })], {}, false, { 't:p': m.anchor! })[0]!.items.map((i) => i.key)).toEqual(['r:a', 't:p', 'r:b'])
  })
})

describe('stepInDay', () => {
  const groups = groupDay([it_('r:a', { position: 0, period: 'manha' }), it_('t:b', { position: 1, period: 'manha' }), it_('r:c', { position: 0, period: 'tarde' })])
  it('anda dentro do período', () => expect(stepInDay(groups, 'r:a', 1)).toEqual({ slot: 'manha', index: 1 }))
  it('no fim, passa para o começo do próximo período', () => expect(stepInDay(groups, 't:b', 1)).toEqual({ slot: 'tarde', index: 0 }))
  it('no começo, passa para o fim do período anterior', () => expect(stepInDay(groups, 'r:c', -1)).toEqual({ slot: 'manha', index: 2 }))
  it('no começo da manhã não sobe mais', () => expect(stepInDay(groups, 'r:a', -1)).toBeNull())
})

describe('nowMarks', () => {
  const items = [it_('r:a', { start: '07:00', end: '07:30' }), it_('r:b', { start: '10:00', end: '11:00' }), it_('t:c', { start: '12:00' }), it_('r:d')]
  it('o que passou, o que está acontecendo e onde entra a linha', () => {
    const m = nowMarks(items, 10 * 60 + 12)
    expect([...m.past]).toEqual(['r:a'])
    expect([...m.current]).toEqual(['r:b'])
    expect(m.before).toBe('t:c')
    expect(m.after).toBeNull()
  })
  it('depois de tudo, a linha vai depois do último', () => {
    const m = nowMarks(items, 23 * 60)
    expect(m.before).toBeNull()
    expect(m.after).toBe('t:c')
  })
})
