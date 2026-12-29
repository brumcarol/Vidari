import { describe, expect, it } from 'vitest'
import { childrenOf, PAGES, pageByKey, pagesInGroup } from '@/config/navigation'
import { hasIcon } from '../icons/Icon'
import { ORNAMENT_CATALOG, ORNAMENTS } from '../icons/ornaments'
import { DECOR, iconOf, pageColor } from './decor'

describe('ícones e ornamentos por página', () => {
  it('toda página tem um ícone existente', () => {
    for (const p of PAGES) expect(hasIcon(p.icon), p.key).toBe(true)
  })
  it('ícone escolhido vale; nome desconhecido ou vazio volta ao padrão', () => {
    const casa = pageByKey('casa')!
    expect(iconOf(casa, { [DECOR.icon('casa')]: 'cat' })).toBe('cat')
    expect(iconOf(casa, { [DECOR.icon('casa')]: 'nao-existe' })).toBe('house')
    expect(iconOf(casa, { [DECOR.icon('casa')]: '' })).toBe('house')
  })
  it('pilares usam a cor do pilar; as outras páginas, a cor principal', () => {
    expect(pageColor(pageByKey('beleza')!)).toBe('var(--v-pillar-beleza)')
    expect(pageColor(pageByKey('bruxaria')!)).toBe('var(--v-pillar-espiritualidade)')
    expect(pageColor(pageByKey('casa')!)).toBe('var(--v-brand)')
  })
  it('Espiritualidade tem as páginas e o catálogo prontos, fora da lista principal do grupo', () => {
    expect(childrenOf('espiritualidade').map((p) => p.label)).toEqual(['Bruxaria', 'Pombagira', 'Calendário espiritual', 'Biblioteca espiritual', 'Conexão espiritual', 'Registros', 'Tarô', 'Baralho Cigano', 'Sonhos', 'Roda do Ano', 'Propriedades e práticas', 'Estoque'])
    expect(childrenOf('espiritualidade').some((p) => p.construction)).toBe(false)
    expect(pagesInGroup('espiritualidade').map((p) => p.key)).toEqual(['bruxaria', 'pombagira', 'calendario-espiritual', 'biblioteca-espiritual', 'conexao-espiritual', 'espiritual-registros', 'taro', 'baralho-cigano', 'sonhos', 'rota-do-ano', 'propriedades-magicas', 'estoque-espiritual'])
    expect(pagesInGroup('organizacao').some((p) => p.parent)).toBe(false)
  })
  it('o catálogo tem os 11 ornamentos novos e todos existem', () => {
    expect(ORNAMENT_CATALOG.filter((o) => o.square).length).toBeGreaterThanOrEqual(11)
    for (const o of ORNAMENT_CATALOG) expect(ORNAMENTS[o.id]).toBeTruthy()
  })
})
