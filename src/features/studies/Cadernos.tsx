import type { CSSProperties, ReactNode } from 'react'
import { Pencil, Plus } from 'lucide-react'

export type Caderno = { key: string; label: string; color: string; mark?: ReactNode; info: string; /** ainda sem nada escrito: capa clarinha */ blank?: boolean; onOpen: () => void; onEdit?: () => void }

/** Os tópicos de uma pasta como caderninhos (28/12): a capa da cor dele, a lombada e o ícone. Tocar abre o caderno; o lápis personaliza. */
export function Cadernos({ items, label, onNew }: { items: Caderno[]; label: string; onNew?: () => void }) {
  return (
    <ul className="cdz" aria-label={label}>
      {items.map((c) => (
        <li key={c.key} style={{ '--c': c.color } as CSSProperties}>
          <button type="button" className={c.blank ? 'cdz-b is-blank' : 'cdz-b'} onClick={c.onOpen} aria-label={`${c.label}, ${c.info}`}>
            {c.mark && (
              <span className="cdz-mk" aria-hidden>
                {c.mark}
              </span>
            )}
            <b>{c.label}</b>
            <small>{c.info}</small>
          </button>
          {c.onEdit && (
            <button type="button" className="cdz-ed" aria-label={`Personalizar ${c.label}`} title="Personalizar" onClick={c.onEdit}>
              <Pencil aria-hidden />
            </button>
          )}
        </li>
      ))}
      {onNew && (
        <li>
          <button type="button" className="cdz-new" onClick={onNew}>
            <Plus aria-hidden /> Novo
          </button>
        </li>
      )}
    </ul>
  )
}
