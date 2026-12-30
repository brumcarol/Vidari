import { describe, expect, it } from 'vitest'
import type { FitExercise } from './entities'
import { catalogRows, KINDS, MAIN_MUSCLES, worksMuscle } from './exercises'
import { runSummary } from './health'
import { MOVEMENTS } from './movement/library'

const ex = (p: Partial<FitExercise>) => ({ id: 'e1', name: 'X', media: [], steps: [], favorite: false, ...p }) as unknown as FitExercise

describe('catálogo de exercícios num lugar só', () => {
  it('junta os prontos com os dela, sem repetir o que ela já guardou', () => {
    expect(catalogRows([])).toHaveLength(MOVEMENTS.length)
    const rows = catalogRows([ex({ name: 'Ponte', movement: 'ponte', modality: 'Postura' })])
    expect(rows).toHaveLength(MOVEMENTS.length)
    expect(rows.filter((r) => r.m?.id === 'ponte').map((r) => r.id)).toEqual(['e1'])
    expect(new Set(rows.map((r) => r.kind))).toEqual(new Set(KINDS))
  })
  it('a modalidade que ela escreveu manda, e a que não existe na lista vira filtro próprio', () => {
    expect(catalogRows([ex({ name: 'Ponte', movement: 'ponte', modality: 'Pilates' })])[0]!.kind).toBe('Pilates')
    expect(catalogRows([ex({ name: 'Remar no lago', movement: 'nenhum', modality: 'Canoagem' })])[0]!.kind).toBe('Canoagem')
  })
  it('cada músculo do filtro acha exercícios de musculação', () => {
    const rows = catalogRows([]).filter((r) => r.kind === 'Musculação')
    for (const m of MAIN_MUSCLES) expect(rows.some((r) => worksMuscle(r, m)), m).toBe(true)
    // ombro e tríceps separados
    expect(rows.filter((r) => worksMuscle(r, 'Bíceps')).map((r) => r.name)).not.toContain('Tríceps testa')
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
