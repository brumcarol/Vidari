import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'

const OPTIONS = [...PILLAR_KEYS.map((k) => ({ value: k as string | null, label: PILLARS[k].name })), { value: null, label: 'Sem pilar' }]

/** Trocar o pilar direto na cápsula da tabela (mesma ideia do gênero, 09/12). */
export function pillarPick<T>(get: (row: T) => PillarKey | null | undefined, onSet: (row: T, pillar: PillarKey | null) => void) {
  return {
    options: () => OPTIONS,
    value: (r: T) => get(r) ?? null,
    onPick: (r: T, v: string | null) => onSet(r, (v as PillarKey | null) ?? null),
  }
}
