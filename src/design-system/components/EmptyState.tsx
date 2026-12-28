import type { ReactNode } from 'react'
import { usePageKey } from '../icons/OrnamentView'
import { littleOf, LittleArt } from './LittleArt'
import { ORNAMENTS, type OrnamentName } from '../icons/ornaments'

/**
 * Estado vazio desenhado (23/12, prévia aprovada): um desenho pequeno num círculo suave, o título e o texto.
 * O desenho é um ornamento do site, então some quando ela escolhe “nenhum” em Personalizar › Ornamentos.
 * Nas páginas, no lugar do ornamento, um desenho da cabana que combina com ela (28/12): gato, caldeirão, livros, ervas…
 */
export function EmptyState({ title, children, ornament = 'sprig' }: { title: string; children?: ReactNode; ornament?: OrnamentName }) {
  const little = littleOf(usePageKey())
  const Art = ORNAMENTS[ornament] ?? ORNAMENTS.sprig
  return (
    <div className="empty-st flex flex-col items-center gap-1.5 px-2 py-4 text-center text-sm text-muted">
      {little ? (
        <LittleArt name={little} width={132} className="empty-little" />
      ) : (
        <span className="empty-art" aria-hidden>
          <Art />
        </span>
      )}
      <p className="m-0 font-semibold text-ink">{title}</p>
      {children && <div className="max-w-xs">{children}</div>}
    </div>
  )
}
