import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Dialog } from '@/design-system/components'
import type { SpiritNode } from '@/domain/entities'
import { bookLabel, pathOf, SPIRIT_COLOR, SPIRIT_ROOT } from '@/domain/spirit'
import { matchesQuery } from '@/lib/search'
import type { SpiritData } from './data'
import { NodeRow } from './ui'

/** Escolher uma prática dos Livros das Sombras para registrar ou marcar. */
export function PickPractice({ open, area, data, onClose, onPick }: { open: boolean; area?: 'bruxaria' | 'pombagira'; data: SpiritData; onClose: () => void; onPick: (n: SpiritNode) => void }) {
  const [q, setQ] = useState('')
  const navigate = useNavigate()
  const all = data.nodes.filter((n) => n.kind === 'pratica' && n.status !== 'arquivado' && (!area || n.book.startsWith(`${area}-`)))
  const list = all.filter((n) => !q.trim() || matchesQuery(n.title, q)).slice(0, 60)
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="Qual prática" eyebrow="Livro das Sombras" accent={SPIRIT_COLOR} side>
      <input type="search" className="input" aria-label="Buscar a prática" placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="sp-list">
        {list.map((n) => (
          <NodeRow key={n.id} n={n} data={data} onOpen={onPick} sub={[bookLabel(n.book), ...pathOf(n, data.byId).map((x) => x.title)].join(' › ')} />
        ))}
      </ul>
      {!all.length && (
        <p className="text-muted">
          Ainda não há práticas. Elas são criadas no Livro das Sombras:{' '}
          {(['bruxaria', 'pombagira'] as const).map((a) => (
            <button key={a} type="button" className="link-btn mr-2" onClick={() => void navigate({ to: `${SPIRIT_ROOT}/${a}/livro-das-sombras` } as never)}>
              {a === 'bruxaria' ? 'Bruxaria' : 'Pombagira'}
            </button>
          ))}
        </p>
      )}
    </Dialog>
  )
}
