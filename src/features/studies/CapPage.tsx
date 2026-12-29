import { useContext, useState } from 'react'
import { ArrowUpRight, Link2, Link2Off } from 'lucide-react'
import { NO_LINK } from '@/domain/spirit-links'
import { CapLinksContext } from './capLinks'

/** Ligar uma cápsula a uma página: a que ela abre hoje, procurar outra ou tirar a ligação. */
export function CapPage({ name, label, group, to, onChange }: { /** quando há mais de uma cápsula, de qual é a página */ name?: string; label: string; group?: string; to?: string; onChange: (to: string | undefined) => void }) {
  const links = useContext(CapLinksContext)
  const [q, setQ] = useState('')
  if (!links) return null
  const cur = links.resolve(label, group, to)
  const found = q.trim() ? links.search(q) : []
  return (
    <div className="cap-page">
      <p className="note-menu-k">{name ? `“${name}” abre a página` : 'Abre a página'}</p>
      {cur ? (
        <div className="cap-page-cur">
          <button type="button" onClick={() => links.open(cur.id)}>
            <ArrowUpRight aria-hidden /> {cur.title}
          </button>
          <button type="button" className="icon-btn icon-btn-sm" aria-label="Tirar a ligação" title="Tirar a ligação" onClick={() => onChange(NO_LINK)}>
            <Link2Off aria-hidden />
          </button>
        </div>
      ) : (
        <p className="m-0 text-xs text-muted">Nenhuma ainda.</p>
      )}
      <input className="ntb-capq" aria-label="Procurar a página" placeholder="Procurar uma página para ligar" value={q} onChange={(e) => setQ(e.target.value)} />
      {found.map((p) => (
        <button key={p.id} type="button" className="cap-page-opt" onClick={() => (onChange(p.id), setQ(''))}>
          <Link2 aria-hidden />
          <span>
            {p.title}
            <small>{p.sub}</small>
          </span>
        </button>
      ))}
      {q.trim() && !found.length && <p className="m-0 text-xs text-muted">Nenhuma página com esse nome.</p>}
    </div>
  )
}
