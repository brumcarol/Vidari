import { useMemo } from 'react'
import { useCollection } from '@/data/hooks'
import type { SpiritNode } from '@/domain/entities'
import type { LinkType } from '@/domain/links'
import { areaOfBook, pathOf } from '@/domain/spirit'
import { useLinkables, type Linkable } from '../links/useLinkables'
import type { SpiritData } from './data'

const EMPTY: never[] = []
export const LIB: LinkType[] = ['livro', 'titulo', 'musica', 'album', 'playlist']
export type Cat = 'bruxaria' | 'pombagira' | 'adivinhacoes'
export const CAT_LABEL: Record<Cat, string> = { bruxaria: 'Bruxaria', pombagira: 'Pombagira', adivinhacoes: 'Adivinhações' }
export type LibRow = { item: Linkable; cats: Set<Cat>; nodes: Map<string, string> }

/** O que está na Biblioteca geral (livros, filmes, músicas) e foi ligado a alguma página da Espiritualidade. */
export function useSpiritItems(data: SpiritData): LibRow[] {
  const links = useCollection('entity_links').data ?? EMPTY
  const { find } = useLinkables()
  return useMemo(() => {
    const catsOf = (n: SpiritNode): Cat[] => {
      const a = areaOfBook(n.book)
      const div = a === 'taro' || a === 'cigano' || [n, ...pathOf(n, data.byId)].some((x) => x.builtinKey?.endsWith(':adivinhacoes'))
      return [...(div ? (['adivinhacoes'] as Cat[]) : []), ...(a === 'pombagira' ? (['pombagira'] as Cat[]) : a === 'bruxaria' ? (['bruxaria'] as Cat[]) : [])]
    }
    const m = new Map<string, LibRow>()
    for (const l of links) {
      if (l.deletedAt) continue
      const [node, other] = l.fromType === 'espirito' ? [l.fromId, { type: l.toType, id: l.toId }] : l.toType === 'espirito' ? [l.toId, { type: l.fromType, id: l.fromId }] : [null, null]
      if (!node || !other || !LIB.includes(other.type as LinkType)) continue
      const n = data.byId.get(node)
      const item = find(other as never)
      if (!n || !item) continue
      const k = `${other.type}:${other.id}`
      const row = m.get(k) ?? { item, cats: new Set<Cat>(), nodes: new Map() }
      catsOf(n).forEach((c) => row.cats.add(c))
      row.nodes.set(n.id, n.title)
      m.set(k, row)
    }
    return [...m.values()].sort((a, b) => a.item.title.localeCompare(b.item.title, 'pt-BR'))
  }, [links, find, data.byId])
}
