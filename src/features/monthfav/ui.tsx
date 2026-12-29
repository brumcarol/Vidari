import { useRef, type CSSProperties, type ReactNode } from 'react'
import { useAutosave } from '@/data/useAutosave'
import { FAV_COLOR } from '@/domain/favorites'
import { contrastRatio, mixHex } from '@/design-system/theme/engine'
import { PillGroup } from '@/design-system/components'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import type { FavItem } from '@/domain/entities'
import type { Resolved } from './sources'

const SQUARE = ['musica', 'album', 'artista', 'autor', 'playlist', 'produto', 'ingrediente', 'compra', 'desejo', 'gasto', 'peca', 'look']
export type Shape = 'tall' | 'square' | 'wide'
export const shapeOf = (type: string | null | undefined, tall: boolean | undefined): Shape => (tall ? 'tall' : type && SQUARE.includes(type) ? 'square' : 'wide')

/** A imagem de verdade do registro; sem foto, um lugar discreto com o nome. */
export function Cover({ r, type, className, thumb }: { r: Pick<Resolved, 'image' | 'title' | 'tall' | 'color'>; type?: string | null; className?: string; thumb?: boolean }) {
  return (
    <span className={cn('fm-pic', `is-${shapeOf(type, r.tall)}`, thumb && 'is-thumb', className)} style={{ '--k': r.color } as CSSProperties}>
      <Photo src={r.image} alt="" fallback={<em aria-hidden>{thumb ? r.title.slice(0, 1).toUpperCase() : r.title}</em>} />
    </span>
  )
}
export const num = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')
export const Note = ({ n }: { n: number | null | undefined }) => (n ? <span className="fm-st" role="img" aria-label={`Nota ${num(n)} de 5`}>★ {num(n)}</span> : null)
/** A nota do favorito é a dela para o mês; sem ela, a que já existe no original. */
export const ratingOf = (i: FavItem, r: Resolved) => i.rating ?? r.original

/** A cor da faixa, escurecida só o bastante para o texto branco ler bem. */
export function bandColor(hex: string | null | undefined): string {
  const c = hex && /^#[0-9a-f]{6}$/i.test(hex) ? hex : FAV_COLOR
  let out = c
  for (let t = 0.08; contrastRatio(out, '#ffffff') < 4.8 && t < 0.9; t += 0.08) out = mixHex(c, '#000000', t)
  return out
}

export function Pills<T extends string>({ label, value, options, onChange, tabs }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; tabs?: boolean }) {
  return (
    <PillGroup active={value} className="segmented fm-pills" role={tabs ? 'tablist' : 'radiogroup'} aria-label={label}>
      {options.map(([k, l]) => (
        <button key={k} type="button" role={tabs ? 'tab' : 'radio'} {...(tabs ? { 'aria-selected': value === k } : { 'aria-checked': value === k })} aria-pressed={undefined} onClick={() => onChange(k)}>
          {l}
        </button>
      ))}
    </PillGroup>
  )
}

/** Campo que se salva sozinho. */
export function Auto({ label, value, onSave, placeholder, single, max = 20000, className }: { label: string; value: string | null | undefined; onSave: (v: string) => void; placeholder?: string; single?: boolean; max?: number; className?: string }) {
  const [v, set, flush] = useAutosave(value ?? '', onSave, 700)
  const common = { className: 'input', 'aria-label': label, placeholder, maxLength: max, value: v, onBlur: flush }
  return (
    <label className={cn('field', className)}>
      <span className="field-label">{label}</span>
      {single ? <input {...common} onChange={(e) => set(e.target.value)} /> : <textarea rows={2} {...common} onChange={(e) => set(e.target.value)} />}
    </label>
  )
}
/** Guarda sempre a última versão: duas respostas seguidas não se apagam. */
export function useLatest<T>(v: T) {
  const ref = useRef(v)
  const seen = useRef(v)
  if (seen.current !== v) {
    seen.current = v
    ref.current = v
  }
  return ref
}
export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="fm-fld" role="group" aria-label={label}>
    <span className="field-label">{label}</span>
    {children}
  </div>
)
export function Chips<T extends string>({ label, value, options, onChange }: { label: string; value: T | null; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <Field label={label}>
      <div className="fm-ch">
        {options.map(([k, l]) => (
          <button key={k} type="button" className="chip" aria-pressed={value === k} onClick={() => onChange(k)}>
            {l}
          </button>
        ))}
      </div>
    </Field>
  )
}
