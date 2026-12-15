import { describe, expect, it } from 'vitest'
import type { WardrobeItem, WardrobeLook, WardrobeOption, WardrobePlan, WardrobeWear } from './entities'
import { allOptions, colorRelation, defaultStatus, insights, isAvailable, itemText, mergeOptions, nearestColorOptions, planState, recurringPairs, roleOf, matchCombination, colorsInPalette, WISH_STATUS, sortItems, suggest, usageByItem, usageByLook, wearsToAdd } from './wardrobe'

const T = '2026-12-01T00:00:00.000Z'
let n = 0
const uid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`
const item = (p: Partial<WardrobeItem> = {}): WardrobeItem => ({ id: uid(), createdAt: T, updatedAt: T, name: '', photos: [], colors: [], patterns: [], materials: [], seasons: [], styles: [], occasions: [], climates: [], tags: [], custom: {}, status: 'em-uso', incomplete: false, favorite: false, archived: false, position: 0, ...p })
const wear = (itemId: string, date: string, p: Partial<WardrobeWear> = {}): WardrobeWear => ({ id: uid(), createdAt: T, updatedAt: T, itemId, date, source: 'manual', ...p })
const opt = (p: Partial<WardrobeOption>): WardrobeOption => ({ id: uid(), createdAt: T, updatedAt: T, kind: 'cor', name: 'x', hidden: false, data: {}, position: 0, ...p })
const o = allOptions([])

describe('opções', () => {
  it('sugeridas + as dela; mudança e esconder valem por cima da sugerida', () => {
    const rows = [opt({ kind: 'estado', builtinKey: 'lavanderia', name: 'Lavando' }), opt({ kind: 'estado', builtinKey: 'guardada', name: 'Guardada', hidden: true }), opt({ kind: 'estado', name: 'Na costureira', position: 99 })]
    const list = mergeOptions(rows, 'estado')
    expect(list.map((x) => x.name)).toEqual(['Em uso', 'Lavando', 'Quero comprar', 'Na costureira'])
    expect(list[1]!.data.available).toBe(false)
  })
  it('estado padrão e disponibilidade', () => {
    expect(defaultStatus(o)).toBe('em-uso')
    expect(isAvailable(item({ status: 'lavanderia' }), o)).toBe(false)
    expect(isAvailable(item({ status: 'guardada' }), o)).toBe(true)
    expect(roleOf(item({ category: 'calcas' }), o)).toBe('baixo')
    expect(roleOf(item({ category: null }), o)).toBe('outro')
  })
})

describe('usos', () => {
  it('conta dias diferentes (o mesmo dia duas vezes conta uma) e ignora excluídos', () => {
    const a = item()
    const u = usageByItem([wear(a.id, '2026-12-01'), wear(a.id, '2026-12-01'), wear(a.id, '2026-12-03'), wear(a.id, '2026-12-05', { deletedAt: T })])
    expect(u.get(a.id)).toEqual({ count: 2, last: '2026-12-03', dates: ['2026-12-03', '2026-12-01'] })
  })
  it('confirmar um look não repete registros nem conta peça excluída', () => {
    const a = item()
    const b = item()
    const alive = new Set([a.id, b.id])
    expect(wearsToAdd([a.id, b.id, a.id, 'sumiu'], '2026-12-02', [wear(a.id, '2026-12-02')], alive)).toEqual([b.id])
  })
  it('estado no calendário', () => {
    expect(planState({ status: 'planejado', date: '2026-12-01' }, '2026-12-02')).toBe('nao-confirmado')
    expect(planState({ status: 'planejado', date: '2026-12-02' }, '2026-12-02')).toBe('planejado')
    expect(planState({ status: 'usado', date: '2026-12-01' }, '2026-12-02')).toBe('usado')
  })
  it('usos de look: dias com o look usado, sem contar o mesmo dia duas vezes', () => {
    const plan = { id: uid(), createdAt: T, updatedAt: T, date: '2026-12-01', lookId: 'L', status: 'usado', position: 0 } as WardrobePlan
    const u = usageByLook([plan], [wear(uid(), '2026-12-01', { lookId: 'L' }), wear(uid(), '2026-12-04', { lookId: 'L' })])
    expect(u.get('L')!.count).toBe(2)
  })
})

describe('combinação', () => {
  it('cores: neutro, vizinhas, opostas', () => {
    expect(colorRelation({ key: 'preto', hex: '#111111' }, { key: 'vermelho', hex: '#c62828' }).kind).toBe('neutro')
    expect(colorRelation({ key: 'a', hex: '#1e5bd6' }, { key: 'b', hex: '#1e9bd6' }).kind).toBe('vizinhas')
    expect(colorRelation({ key: 'a', hex: '#1e5bd6' }, { key: 'b', hex: '#e08a1e' }).kind).toBe('complementares')
  })
  it('sugere só peças disponíveis que completam a principal, com o motivo', () => {
    const main = item({ category: 'blusas', colors: ['azul'], occasions: ['trabalho'] })
    const calca = item({ category: 'calcas', colors: ['preto'], occasions: ['trabalho'] })
    const saiaLavando = item({ category: 'saias', status: 'lavanderia' })
    const outraBlusa = item({ category: 'blusas' })
    const sapato = item({ category: 'sapatos', occasions: ['festa'] })
    const s = suggest(main, [main, calca, saiaLavando, outraBlusa, sapato], o, { occasion: 'trabalho' })
    expect(s.get('baixo')!.map((x) => x.item.id)).toEqual([calca.id])
    expect(s.has('cima')).toBe(false)
    expect(s.get('baixo')![0]!.reasons.join(' ')).toContain('trabalho')
    expect(s.get('sapato')![0]!.cautions.length).toBeGreaterThan(0)
  })
  it('lê as cores da foto para as cores do cadastro (só as que pesam)', () => {
    const r = nearestColorOptions([{ hex: '#101010', weight: 0.6 }, { hex: '#fefefe', weight: 0.3 }, { hex: '#ff0000', weight: 0.05 }], o)
    expect(r.map((x) => x.key)).toEqual(['preto', 'branco'])
  })
})

describe('busca, ordem e números', () => {
  it('busca acha nomes das opções e campos dela, sem acento', () => {
    const it1 = item({ name: 'Jaqueta', colors: ['marrom'], custom: { f1: 'presente da vó' } })
    expect(itemText(it1, o)).toContain('marrom')
    expect(itemText(it1, o)).toContain('presente da vo')
  })
  it('ordens por uso', () => {
    const a = item({ name: 'A' })
    const b = item({ name: 'B' })
    const usage = usageByItem([wear(b.id, '2026-12-01')])
    expect(sortItems([a, b], 'mais-usadas', usage, o).map((x) => x.name)).toEqual(['B', 'A'])
    expect(sortItems([b, a], 'nunca-usadas', usage, o).map((x) => x.name)).toEqual(['A', 'B'])
  })
  it('duplas recorrentes e frases só com os dados dela', () => {
    const a = item({ name: 'Camisa' })
    const b = item({ name: 'Calça' })
    const look = { id: 'L', itemIds: [a.id, b.id] } as WardrobeLook
    const plans = ['2026-12-01', '2026-12-02'].map((date) => ({ id: uid(), date, lookId: 'L', status: 'usado' }) as WardrobePlan)
    const pairs = recurringPairs(plans, [look])
    expect(pairs[0]!.n).toBe(2)
    const tips = insights({ items: [a, b], usage: usageByItem([wear(a.id, '2026-12-01')]), inLooks: new Map(), pairs, o })
    expect(tips.join(' ')).toContain('se repetem em 2 looks')
    expect(insights({ items: [], usage: new Map(), inLooks: new Map(), pairs: [], o })).toEqual([])
  })
})

describe('integrações (16/12)', () => {
  it('“Quero comprar” não está disponível para combinar', () => {
    expect(isAvailable(item({ status: WISH_STATUS }), o)).toBe(false)
  })
  it('a combinação do Laboratório acha as peças da mesma parte e cor parecida, da mais perto para a mais longe', () => {
    const preta = item({ category: 'blusas', colors: ['preto'] })
    const azul = item({ category: 'blusas', colors: ['azul'] })
    const calca = item({ category: 'calcas', colors: ['preto'] })
    const lavando = item({ category: 'blusas', colors: ['preto'], status: 'lavanderia' })
    const out = matchCombination({ cima: { color: '#151515' }, baixo: { color: '#c0392b' } }, [azul, preta, calca, lavando], o)
    expect(out.find((x) => x.slot === 'cima')!.items.map((x) => x.item.id)).toEqual([preta.id])
    expect(out.find((x) => x.slot === 'baixo')!.items).toEqual([])
  })
  it('cores da peça na paleta (ΔE até 16)', () => {
    const p = item({ colors: ['preto', 'vermelho'] })
    expect(colorsInPalette(p, o, ['#121212'])).toEqual(['preto'])
    expect(colorsInPalette(p, o, [])).toEqual([])
  })
})
