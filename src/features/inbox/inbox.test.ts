import { describe, expect, it } from 'vitest'
import type { Task } from '@/domain/entities'
import { filterInbox, isInboxItem, isStale, taskPatch } from './inbox'

// hoje = qui 03/12/2026 (fuso de São Paulo); 15h UTC = meio-dia local
const t = (id: string, day: string, extra: Partial<Task> = {}) =>
  ({ id, title: id, area: 'inbox', status: 'pendente', position: 0, createdAt: `${day}T15:00:00.000Z`, updatedAt: '', ...extra }) as Task
const today = '2026-12-03'
const items = [t('hoje', '2026-12-03'), t('domingo', '2026-11-29'), t('sabado-passado', '2026-11-28'), t('antigo', '2026-11-25', { notes: 'Ligar para a ótica' })]
const ids = (f: Parameters<typeof filterInbox>[1], s = '') => filterInbox(items, f, s, today).map((x) => x.id)

describe('Caixa de entrada', () => {
  it('só itens abertos da área inbox', () => {
    expect(isInboxItem(t('a', today))).toBe(true)
    expect(isInboxItem(t('b', today, { status: 'concluido' }))).toBe(false)
    expect(isInboxItem(t('c', today, { area: 'casa' }))).toBe(false)
  })
  it('mais recentes primeiro', () => expect(ids('todos')).toEqual(['hoje', 'domingo', 'sabado-passado', 'antigo']))
  it('hoje', () => expect(ids('hoje')).toEqual(['hoje']))
  it('esta semana começa no domingo', () => expect(ids('semana')).toEqual(['hoje', 'domingo']))
  it('parados há mais de 7 dias', () => {
    expect(ids('parados')).toEqual(['antigo'])
    expect(isStale(t('x', '2026-11-26'), today)).toBe(false)
  })
  it('busca ignora acentos e procura na descrição', () => expect(ids('todos', 'otica')).toEqual(['antigo']))
  it('página de pilar define o pilar; projeto só vale para projetos', () => {
    const base = { title: 'x', notes: null, pillar: null, dueDate: null, dueTime: '10:00', projectId: 'p' }
    expect(taskPatch({ ...base, destination: 'saude' })).toMatchObject({ area: 'saude', pillar: 'saude', projectId: null, dueTime: null })
    expect(taskPatch({ ...base, destination: 'projetos', pillar: 'estudos' })).toMatchObject({ area: 'projetos', pillar: 'estudos', projectId: 'p' })
  })
})
