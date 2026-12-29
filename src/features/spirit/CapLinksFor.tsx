import { useMemo, type ReactNode } from 'react'
import type { SpiritBook, SpiritNode } from '@/domain/entities'
import { bookLabel, pathOf } from '@/domain/spirit'
import { linkable, pageOfCapsule } from '@/domain/spirit-links'
import { matchesQuery } from '@/lib/search'
import { CapLinksContext, type CapLinks } from '../studies/capLinks'
import type { SpiritData } from './data'

/** Dentro daqui, toda cápsula abre a página dela: primeiro a do próprio livro (29/12). */
export function CapLinksFor({ data, book, id, onOpen, children }: { data: SpiritData; book: SpiritBook; id?: string; onOpen: (n: SpiritNode) => void; children: ReactNode }) {
  const value = useMemo<CapLinks>(
    () => ({
      resolve: (label, group, to) => pageOfCapsule(data.nodes, label, { id, book, group, to }),
      open: (x) => {
        const n = data.byId.get(x)
        if (n) onOpen(n)
      },
      search: (q) =>
        data.nodes
          .filter((n) => n.id !== id && linkable(n) && matchesQuery(n.title, q))
          .sort((a, b) => Number(b.book === book) - Number(a.book === book) || a.title.length - b.title.length)
          .slice(0, 8)
          .map((n) => ({ id: n.id, title: n.title, sub: [bookLabel(n.book), ...pathOf(n, data.byId).slice(0, -1).map((x) => x.title)].join(' › ') })),
    }),
    [data, book, id, onOpen],
  )
  return <CapLinksContext.Provider value={value}>{children}</CapLinksContext.Provider>
}
