import { describe, expect, it } from 'vitest'
import { addNames, isResearch, namesInfo, openResearch, researchLink, researchNames, researchState, waitingLabel } from './research'

const t = (id: string, status: string, day: string, info: Record<string, string> = { pesquisa: '1' }) => ({ id, status, info, createdAt: `2026-12-${day}T12:00:00.000Z` }) as never as Parameters<typeof openResearch>[0][number] & { id: string }

describe('Quero pesquisar', () => {
  it('em aberto: o que está pesquisando antes, depois o que espera há mais tempo; o pesquisado e os outros tópicos ficam fora', () => {
    const list = [t('novo', 'nao_iniciei', '20'), t('velho', 'nao_iniciei', '02'), t('indo', 'ja_iniciei', '25'), t('feito', 'revisado', '01'), t('outro', 'em_andamento', '01', {})]
    expect(openResearch(list).map((x) => (x as { id: string }).id)).toEqual(['indo', 'velho', 'novo'])
    expect(isResearch(list[4]!)).toBe(false)
    expect(researchState(list[3]!)).toBe('concluido')
  })
  it('nomes: vários de uma vez, sem repetir; um valor estragado não quebra', () => {
    const l = addNames([{ n: 'Ana', ok: true }], 'ana, Bia\nCau; ')
    expect(l).toEqual([{ n: 'Ana', ok: true }, { n: 'Bia', ok: false }, { n: 'Cau', ok: false }])
    expect(researchNames({ info: { nomes: namesInfo(l) } })).toEqual(l)
    expect(researchNames({ info: { nomes: '{x' } })).toEqual([])
  })
  it('link só de internet e há quanto tempo está guardado', () => {
    expect(researchLink({ info: { link: 'https://exemplo.com/v' } })).toBe('https://exemplo.com/v')
    expect(researchLink({ info: { link: 'javascript:alert(1)' } })).toBeNull()
    const now = new Date(2026, 11, 29, 9)
    expect(waitingLabel(new Date(2026, 11, 29, 1).toISOString(), now)).toBe('guardado hoje')
    expect(waitingLabel(new Date(2026, 11, 17, 23).toISOString(), now)).toBe('guardado há 12 dias')
  })
})
