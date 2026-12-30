import { describe, expect, it } from 'vitest'
import { parseQuick, parseQuickEvent, type QuickContext } from './quick-write'

const ctx: QuickContext = {
  books: [{ id: 'l1', title: 'A casa do lago', status: 'lendo' }, { id: 'l2', title: 'Marés', status: 'quero' }] as QuickContext['books'],
  habits: [{ id: 'h1', name: 'Beber água' }, { id: 'h2', name: 'Meditar' }, { id: 'h3', name: 'Passar fio dental' }],
  methods: ['Pix', 'Cartão de crédito'],
  today: '2026-12-28',
}
const k = (t: string) => parseQuick(t, ctx)

describe('escreva do seu jeito', () => {
  it('leitura', () => {
    expect(k('li 20 páginas')).toMatchObject({ kind: 'leitura', read: { bookId: 'l1', pages: 20, toPage: null } })
    expect(k('parei na página 120 de Marés')).toMatchObject({ kind: 'leitura', read: { bookId: 'l2', toPage: 120 } })
    expect(k('li até a página 88')).toMatchObject({ kind: 'leitura', read: { pages: null, toPage: 88 } })
  })
  it('gasto', () => {
    expect(k('gastei 32 no mercado')).toMatchObject({ kind: 'gasto', expense: { amount: 32, where: 'Mercado' } })
    expect(k('padaria 12,50 pix')).toMatchObject({ kind: 'gasto', expense: { amount: 12.5, method: 'Pix' } })
  })
  it('compromisso', () => {
    expect(k('dentista dia 5 às 14h')).toMatchObject({ kind: 'compromisso', event: { title: 'Dentista', date: '2027-01-05', time: '14:00' } })
    expect(parseQuickEvent('almoço com a Lia no sábado', '2026-12-28')).toEqual({ title: 'Almoço com a Lia', date: '2027-01-02', time: null })
    expect(parseQuickEvent('prova 12/03 9:30', '2026-12-28')).toEqual({ title: 'Prova', date: '2027-03-12', time: '09:30' })
    expect(parseQuickEvent('reunião amanhã às 10', '2026-12-28')).toEqual({ title: 'Reunião', date: '2026-12-29', time: '10:00' })
    expect(parseQuickEvent('consulta dia 31', '2027-02-10')!.date).toBe('2027-03-31')
    expect(parseQuickEvent('ideia para o quarto', '2026-12-28')).toBeNull()
  })
  it('hábito', () => {
    expect(k('bebi água')).toMatchObject({ kind: 'habito', habitId: 'h1' })
    expect(k('meditei hoje')).toMatchObject({ kind: 'habito', habitId: 'h2' })
    expect(k('passei fio dental').habitId).toBe('h3')
  })
  it('compra', () => {
    expect(k('comprar ração e areia, sabão')).toMatchObject({ kind: 'compra', buy: ['Ração', 'Areia', 'Sabão'] })
    expect(k('acabou o café')).toMatchObject({ kind: 'compra', buy: ['Café'] })
  })
  it('o que não reconhece fica na Caixa de entrada', () => {
    expect(k('uma ideia para pintar a estante de verde').kind).toBe('caixa')
    expect(k('').kind).toBe('caixa')
  })
  it('rotina, hábito novo e pendência', () => {
    expect(k('lavar roupa toda segunda')).toMatchObject({ kind: 'rotina', repeat: { title: 'Lavar roupa', frequency: 'semanal', weekdays: [1], time: null } })
    expect(k('academia segunda e quarta às 18h').kind).toBe('compromisso')
    expect(k('academia toda segunda e quarta às 18h')).toMatchObject({ kind: 'rotina', repeat: { title: 'Academia', weekdays: [1, 3], time: '18:00' } })
    expect(k('ler um poema todo dia')).toMatchObject({ kind: 'habito', repeat: { title: 'Ler um poema', frequency: 'diaria' } })
    expect(k('regar as plantas todo dia 5')).toMatchObject({ kind: 'rotina', repeat: { frequency: 'mensal', monthDays: [5], label: 'todo dia 5' } })
    expect(k('renovar a carteirinha')).toMatchObject({ kind: 'pendencia' })
    expect(k('lugar bonito para ir').kind).toBe('caixa')
    expect(k('gastei 32 na padaria').kind).toBe('gasto')
    expect(k('comprar sabão').kind).toBe('compra')
    expect(k('dentista amanhã 15h').kind).toBe('compromisso')
  })
})
