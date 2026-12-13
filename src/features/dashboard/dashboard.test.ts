import { describe, expect, it } from 'vitest'
import { filterTasks } from './widgets/TaskListWidget'
import { resolveLayout } from './useDashboardLayout'
import { DEFAULT_LAYOUT } from './registry'
import type { Task } from '@/domain/entities'
import { DEFAULT_BLOCKS, describeWhen, fromLegacy, matchesWhen, pickArrangement, refitExtras, type ArrangementWhen } from './prefs'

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
  it('a arrumação antiga vira a Principal com as larguras', () => {
    const p = fromLegacy([
      { widgetId: 'rotina', visible: true, size: 'full' },
      { widgetId: 'casa', visible: false, size: 'half' },
      { widgetId: 'pilares', visible: true, size: 'third' },
    ])
    expect(p.blocks).toEqual([
      { id: 'rotina', w: 3, h: 2 },
      { id: 'pilares', w: 1, h: 2 },
    ])
    expect(fromLegacy(undefined).blocks.map((b) => b.id)).toEqual(DEFAULT_BLOCKS)
  })
})

describe('blocos a mais: tamanho padrão novo (13/12)', () => {
  it('ajusta só os que ainda têm o tamanho padrão antigo', () => {
    const [a] = refitExtras([{ id: 'a', name: 'A', blocks: [{ id: 'x:metas-pilar', w: 1, h: 2 }, { id: 'x:quero-ver', w: 1, h: 3 }, { id: 'x:semana-casa', w: 1.5, h: 2 }, { id: 'rotina', w: 1.5, h: 2 }] }])
    expect(a!.blocks.map((b) => b.h)).toEqual([1, 3, 1.25, 2])
  })
})
