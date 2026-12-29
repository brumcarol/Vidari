import { describe, expect, it } from 'vitest'
import { filterTasks } from './widgets/TaskListWidget'
import { HOME_LIST } from './registry'
import type { Task } from '@/domain/entities'
import { DEFAULT_BLOCKS, describeWhen, homeArrangements, matchesWhen, pickArrangement, type ArrangementWhen } from './prefs'

const t = (id: string, dueDate: string | null, status: Task['status'] = 'pendente') => ({ id, title: id, area: 'pendencias', status, dueDate, position: 0, createdAt: '', updatedAt: '' }) as Task

describe('filtros de Pendências (hoje = qui 03/12/2026)', () => {
  const today = '2026-12-03'
  const tasks = [t('ontem', '2026-12-02'), t('hoje', today), t('sabado', '2026-12-05'), t('domingo-seguinte', '2026-12-06'), t('fim-do-mes', '2026-12-31'), t('janeiro', '2027-01-02'), t('sem-prazo', null), t('ontem-pausada', '2026-12-02', 'pausado')]
  const ids = (f: Parameters<typeof filterTasks>[1]) => filterTasks(tasks, f, today).map((x) => x.id)
  it('hoje', () => expect(ids('hoje')).toEqual(['hoje']))
  it('semana vai de domingo a sábado', () => expect(ids('semana')).toEqual(['ontem', 'hoje', 'sabado', 'ontem-pausada']))
  it('mês do calendário', () => expect(ids('mes')).toEqual(['ontem', 'hoje', 'sabado', 'domingo-seguinte', 'fim-do-mes', 'ontem-pausada']))
  it('atrasadas ignora pausadas', () => expect(ids('atrasadas')).toEqual(['ontem']))
  it('todas', () => expect(ids('todas')).toHaveLength(tasks.length))
})

describe('arrumações da página principal', () => {
  const a = (id: string, when?: ArrangementWhen) => ({ id, name: id, when, blocks: [] })
  const list = [a('principal'), a('manha', { from: 5, to: 12 }), a('noite', { from: 18, to: 5 }), a('domingo', { days: [0] })]
  const at = (day: number, hour: number) => new Date(2026, 11, 6 + day, hour) // 06/12/2026 é domingo
  it('troca sozinho pelo horário', () => {
    expect(pickArrangement(list, 'principal', true, at(1, 8)).id).toBe('manha')
    expect(pickArrangement(list, 'principal', true, at(1, 23)).id).toBe('noite')
    expect(pickArrangement(list, 'principal', true, at(1, 2)).id).toBe('noite')
    expect(pickArrangement(list, 'principal', true, at(1, 14)).id).toBe('principal')
    expect(pickArrangement(list, 'principal', true, at(0, 14)).id).toBe('domingo')
  })
  it('sem "Trocar sozinho" fica a escolhida', () => expect(pickArrangement(list, 'noite', false, at(1, 8)).id).toBe('noite'))
  it('horário e dia juntos', () => {
    expect(matchesWhen({ from: 9, to: 11, days: [6] }, 10, 6)).toBe(true)
    expect(matchesWhen({ from: 9, to: 11, days: [6] }, 10, 5)).toBe(false)
  })
  it('descreve o quando', () => {
    expect(describeWhen(null)).toBe('quando você escolher')
    expect(describeWhen({ from: 18, to: 5 })).toBe('18h às 5h')
    expect(describeWhen({ days: [0] })).toBe('aos domingos')
    expect(describeWhen({ days: [3] })).toBe('às quartas')
  })
  it('até ela mexer, a Principal tem os blocos novos e as outras arrumações continuam na lista', () => {
    const old = [{ id: 'principal', name: 'Principal', blocks: [{ id: 'musica', w: 1, h: 2 }] }, { id: 'n', name: 'Noite', when: { from: 18, to: 5 }, blocks: [] }]
    const list = homeArrangements({ arrangements: old })
    expect(list.map((x) => x.id)).toEqual(['principal', 'n'])
    expect(list[0]!.blocks.map((b) => b.id)).toEqual(DEFAULT_BLOCKS)
    expect(DEFAULT_BLOCKS).toHaveLength(12)
    expect(list[0]!.blocks.every((b) => b.h === 0)).toBe(true)
    expect(homeArrangements({ arrangements: old, home27: true, home28: true, mem28: true, pesq29: true })).toBe(old)
    const had = homeArrangements({ home27: true, arrangements: [{ id: 'principal', name: 'Principal', blocks: [{ id: 'rotina', w: 1, h: 1 }, { id: 'x:serie', w: 1, h: 0 }, { id: 'x:contas', w: 1, h: 0 }, { id: 'x:lendo', w: 1, h: 0 }] }] })
    expect(had[0]!.blocks.map((b) => b.id)).toEqual(['rotina', 'x:continuar', 'x:contas', 'x:neste-dia', 'x:memorias', 'x:pesquisar'])
  })
  it('na lista de blocos só ficam os da página, o Meu ano em livros e os seis de antes', () =>
    expect(HOME_LIST.map((b) => b.id).filter((id) => !DEFAULT_BLOCKS.includes(id))).toEqual(['x:ano-leitura', 'rotina', 'habitos', 'pendencias', 'casa', 'refeicoes', 'minicalendario']))
})
