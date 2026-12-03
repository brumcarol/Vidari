import { describe, expect, it } from 'vitest'
import { filterTasks } from './widgets/TaskListWidget'
import { resolveLayout } from './useDashboardLayout'
import { DEFAULT_LAYOUT } from './registry'
import type { Task } from '@/domain/entities'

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

describe('layout do Dashboard', () => {
  it('sem layout salvo usa a nova ordem', () => expect(resolveLayout(undefined).map((w) => w.widgetId)).toEqual(DEFAULT_LAYOUT.map((w) => w.widgetId)))
  it('layout antigo passa para a nova ordem preservando blocos ocultos', () => {
    const legacy = [
      { widgetId: 'agenda', visible: true, size: 'md' as const },
      { widgetId: 'casa', visible: false, size: 'md' as const },
      { widgetId: 'pilares', visible: true, size: 'full' as const },
    ]
    const out = resolveLayout(legacy)
    expect(out.map((w) => w.widgetId)).toEqual(DEFAULT_LAYOUT.map((w) => w.widgetId))
    expect(out.find((w) => w.widgetId === 'casa')!.visible).toBe(false)
    expect(out.find((w) => w.widgetId === 'pilares')!.visible).toBe(true)
  })
  it('layout da 1ª versão de teste volta a mostrar os pilares e descarta Próximos', () => {
    const saved = [
      { widgetId: 'minicalendario', visible: true, size: 'third' as const },
      { widgetId: 'proximos', visible: true, size: 'wide' as const },
      { widgetId: 'pilares', visible: false, size: 'full' as const },
    ]
    const out = resolveLayout(saved)
    expect(out.find((w) => w.widgetId === 'pilares')!.visible).toBe(true)
    expect(out.some((w) => w.widgetId === 'proximos')).toBe(false)
  })
  it('layout novo é respeitado como salvo', () => {
    const saved = [...DEFAULT_LAYOUT].reverse()
    expect(resolveLayout(saved).map((w) => w.widgetId)).toEqual(saved.map((w) => w.widgetId))
  })
})
