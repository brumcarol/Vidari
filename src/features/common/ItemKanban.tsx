import { useState, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Poster } from '../watch/parts'

/**
 * Kanban por status igual ao de Pendências, para as coisas (livros, filmes, séries…) (revisão de 09/12):
 * colunas clarinhas com o status numa cápsula na cor dele e a conta; cartões brancos com a faixa na cor da coisa,
 * a capa pequena, o nome, o lápis e as etiquetas. Arraste um cartão para outra coluna para mudar o status.
 */
export type KanbanCol<K extends string> = { key: K; label: string; color: string }
export type KanbanCard<K extends string> = { id: string; status: K; title: string; color: string; cover?: string | null; onOpen: () => void; pencil?: ReactNode; chips?: ReactNode }

export function ItemKanban<K extends string>({ cols, cards, label, onMove }: { cols: KanbanCol<K>[]; cards: KanbanCard<K>[]; label: string; onMove: (id: string, to: K) => void }) {
  const [over, setOver] = useState<K | null>(null)
  return (
    <>
      <div className="kanban" aria-label={label}>
        {cols.map((c) => {
          const list = cards.filter((x) => x.status === c.key)
          return (
            <section
              key={c.key}
              aria-label={c.label}
              className={cn('k-col', over === c.key && 'is-over')}
              onDragOver={(ev) => {
                ev.preventDefault()
                setOver(c.key)
              }}
              onDragLeave={() => setOver((o) => (o === c.key ? null : o))}
              onDrop={(ev) => {
                ev.preventDefault()
                setOver(null)
                const id = ev.dataTransfer.getData('text/plain')
                const card = cards.find((x) => x.id === id)
                if (card && card.status !== c.key) onMove(id, c.key)
              }}
            >
              <header className="flex items-center justify-between gap-2">
                <span className="status-badge k-head-cap" style={{ '--c': c.color } as CSSProperties}>
                  {c.label}
                </span>
                <span className="text-xs font-bold tabular-nums text-muted">{list.length}</span>
              </header>
              {list.map((x) => (
                <article key={x.id} className="k-card k-item" style={{ '--p': x.color } as CSSProperties} draggable onDragStart={(ev) => ev.dataTransfer.setData('text/plain', x.id)}>
                  <div className="flex min-w-0 items-start gap-2">
                    {x.cover !== undefined && <Poster src={x.cover} title={x.title} className="poster-xs flex-none" />}
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <span className="flex min-w-0 items-start gap-1.5">
                        <button type="button" className="pend-title flex-1 text-left" onClick={x.onOpen}>
                          {x.title}
                        </button>
                        {x.pencil}
                      </span>
                      {x.chips && <span className="edit-chips flex-wrap">{x.chips}</span>}
                    </div>
                  </div>
                </article>
              ))}
            </section>
          )
        })}
      </div>
      <p className="m-0 text-xs text-muted">Arraste um cartão para outra coluna (ou toque no status dele) para mudar.</p>
    </>
  )
}
