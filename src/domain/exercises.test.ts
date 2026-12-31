import { describe, expect, it } from 'vitest'
import type { FitExercise } from './entities'
import { catalogRows, inModality, mainMuscle, readyRecord, typesOfRow, worksMuscle } from './exercises'
import { learnModalityColors, modalityColor, runSummary, weekModalities } from './health'
import { BASE_IDS, BASE_MODALITIES, modalityOf, withLoose } from './modalities'
import { MOVEMENTS } from './movement/library'
import { YOGA_ALSO } from './movement/yoga'
import { fillFlows, FLOWS, flowOf, flowPoses, steadyId } from './movement/flows'
import type { FitSession } from './entities'

const ex = (p: Partial<FitExercise>) => ({ id: 'e1', name: 'X', media: [], steps: [], favorite: false, ...p }) as unknown as FitExercise

describe('catálogo de exercícios num lugar só', () => {
  it('junta os prontos com os dela, sem repetir o que ela já guardou', () => {
    expect(catalogRows([])).toHaveLength(MOVEMENTS.length)
    const rows = catalogRows([ex({ name: 'Ponte', movement: 'ponte', modality: 'Postura' })])
    expect(rows).toHaveLength(MOVEMENTS.length)
    expect(rows.filter((r) => r.m?.id === 'ponte').map((r) => r.id)).toEqual(['e1'])
    expect(new Set(rows.map((r) => r.kind))).toEqual(new Set(BASE_IDS))
  })
  it('a modalidade que ela escreveu manda, e a que não existe na lista vira filtro próprio', () => {
    expect(catalogRows([ex({ name: 'Ponte', movement: 'ponte', modality: 'Pilates' })])[0]!.kind).toBe('Pilates')
    expect(catalogRows([ex({ name: 'Remar no lago', movement: 'nenhum', modality: 'Canoagem' })])[0]!.kind).toBe('Canoagem')
  })
  it('cada músculo do filtro acha exercícios de musculação', () => {
    const rows = catalogRows([]).filter((r) => r.kind === 'Musculação')
    for (const m of BASE_MODALITIES[0]!.parts) expect(rows.some((r) => worksMuscle(r, m)), m).toBe(true)
    // ombro e tríceps separados
    expect(rows.filter((r) => worksMuscle(r, 'Bíceps')).map((r) => r.name)).not.toContain('Tríceps testa')
  })
})

describe('modalidades dela (31/12)', () => {
  it('uns 80 exercícios em cada uma, sem nome repetido, e toda parte do corpo do filtro tem exercícios', () => {
    const rows = catalogRows([])
    for (const m of BASE_MODALITIES) {
      const inside = rows.filter((r) => inModality(r, m.id))
      expect(inside.length, m.id).toBeGreaterThanOrEqual(74)
      for (const p of m.parts) expect(inside.filter((r) => worksMuscle(r, p)).length, `${m.id}: ${p}`).toBeGreaterThan(1)
    }
    expect(new Set(MOVEMENTS.map((m) => m.name)).size).toBe(MOVEMENTS.length)
    expect(mainMuscle({ region: 'Pescoço' }, 'Pescoço')).toBe(true)
  })
  it('toda postura de yoga está em pelo menos um tipo, e todo tipo tem posturas', () => {
    const yoga = catalogRows([]).filter((r) => inModality(r, 'Yoga'))
    const ids = BASE_MODALITIES[1]!.types.map((t) => t.id)
    for (const r of yoga) expect(typesOfRow(r, {}).some((t) => ids.includes(t)), r.name).toBe(true)
    for (const t of ids) expect(yoga.filter((r) => typesOfRow(r, {}).includes(t)).length, t).toBeGreaterThan(6)
    for (const id of Object.keys(YOGA_ALSO)) expect(MOVEMENTS.some((m) => m.id === id), id).toBe(true)
  })
  it('trocar o nome não perde os prontos; o nome que não existe vira uma solta', () => {
    const list = BASE_MODALITIES.map((m) => (m.id === 'Yoga' ? { ...m, name: 'Ioga', color: '#112233' } : m))
    expect(catalogRows([], list).find((r) => r.m?.id === 'cobra')!.kind).toBe('Ioga')
    expect(readyRecord(MOVEMENTS.find((m) => m.id === 'cobra')!, list).modality).toBe('Ioga')
    expect(modalityOf(list, 'yoga')!.id).toBe('Yoga')
    expect(modalityOf(list, 'Respiração')!.id).toBe('Yoga')
    expect(withLoose(list, [modalityOf(list, 'Canoagem'), modalityOf(list, 'canoagem')]).map((m) => m.name)).toEqual(['Musculação', 'Ioga', 'Pilates', 'Postura', 'Alongamento', 'Canoagem'])
    learnModalityColors(list)
    expect([modalityColor('ioga'), modalityColor('Yoga')]).toEqual(['#112233', '#112233'])
    expect(weekModalities([])).toEqual(['Musculação', 'Ioga', 'Alongamento', 'Postura'])
    learnModalityColors([])
    expect(modalityColor('Yoga')).toBe('#8a5fb0')
  })
})

describe('as posturas dos treinos de yoga dela', () => {
  const treino = (id: string, name: string, p: Partial<FitSession> = {}) => ({ id, name, modality: 'Yoga', items: [], weekdays: [], ...p }) as unknown as FitSession
  const names = ['Saudação ao Sol', 'Saudação à Lua', 'Heart Opening Flow', 'Hip Opening Flow', 'Core Strengthening Flow', 'Balance Flow', 'Spinal Mobility Flow']
  it('cada nome acha a sua sequência, e toda postura existe', () => {
    expect(names.map((n) => FLOWS.indexOf(flowOf(treino('a', n))!))).toEqual([0, 1, 2, 3, 4, 5, 6])
    for (const f of FLOWS) for (const x of flowPoses(f)) expect(x.m, f.poses.join()).toBeTruthy()
    expect(flowOf(treino('a', 'Core Strengthening Flow', { modality: 'Musculação' }))).toBeUndefined()
  })
  it('só preenche o vazio, uma vez, usa o exercício que ela já tem e guarda cada postura uma vez só', () => {
    const all = names.map((n, i) => treino(`s${i}`, n))
    const { keep, items } = fillFlows(all, [ex({ id: 'meu', name: 'Montanha', modality: 'Yoga' })], {})
    expect(items.map((x) => x.items.length)).toEqual([12, 17, 15, 14, 13, 12, 13])
    expect(items[0]!.items[0]!.exerciseId).toBe('meu')
    expect(new Set(keep.map((k) => k.m.id)).size).toBe(keep.length)
    expect(new Set(keep.map((k) => k.id)).size).toBe(keep.length)
    expect(fillFlows(all, [], {}).keep.map((k) => k.id)).toEqual(fillFlows([...all].reverse(), [], {}).keep.map((k) => k.id))
    expect(fillFlows([treino('s0', 'Saudação ao Sol', { items: [{ id: 'x', exerciseId: 'y' }] })], [], {}).items).toEqual([])
    expect(fillFlows(all.slice(0, 1), [], { s0: true }).items).toEqual([])
    expect(steadyId('a:b')).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/)
  })
})

describe('o resumo do fim do treino', () => {
  it('soma as séries feitas e vezes × carga, e mostra quanto a carga subiu', () => {
    const run = [{ exerciseId: 'e1', itemId: 'i', name: 'Agachamento', done: true, skipped: false, notes: '', rx: { reps: '10', load: '15 kg' }, sets: [{ reps: '', load: '20 kg', done: true }, { reps: '12', load: '', done: true }, { reps: '12', load: '30', done: false }] }] as never
    const before = [{ date: '2026-01-01', createdAt: 'a', entries: [{ exerciseId: 'e1', name: 'x', sets: [{ load: '15 kg' }] }] }] as never
    expect(runSummary(run, before)).toEqual({ sets: 2, kg: 380, up: { name: 'Agachamento', kg: 5 } })
    expect(runSummary(run, []).up).toBeNull()
  })
})
