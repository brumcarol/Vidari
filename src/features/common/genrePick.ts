import type { Genre, MediaKind } from '@/domain/entities'
import { genrePair } from '@/domain/genres'

/** Trocar o gênero direto na cápsula da tabela (pedido de 09/12): os gêneros desse tipo e os subgêneros (“Pai › Sub”). */
export function genrePick<T extends { genreIds: string[] }>(genres: Genre[], kind: MediaKind, onSet: (row: T, ids: string[]) => void) {
  const tops = genres.filter((g) => !g.parentId && !g.deletedAt && g.appliesTo.includes(kind)).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  const options = [
    ...tops.flatMap((g) => [{ value: g.id as string | null, label: g.name }, ...genres.filter((s) => s.parentId === g.id && !s.deletedAt).map((s) => ({ value: s.id as string | null, label: `${g.name} › ${s.name}` }))]),
    { value: null, label: 'Sem gênero' },
  ]
  return {
    options: () => options,
    value: (r: T) => {
      const { genre, sub } = genrePair(genres, r.genreIds)
      return sub?.id ?? genre?.id ?? null
    },
    onPick: (r: T, v: string | null) => onSet(r, v ? [v] : []),
  }
}
