import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useCollection, useInsert } from '@/data/hooks'
import { TextField } from '@/design-system/components'
import type { Genre, MediaKind } from '@/domain/entities'
import { genreHue, subsOf, topGenres } from '@/domain/genres'
import { fmtRating } from '@/domain/watch'
import { cn } from '@/lib/cn'
import { Photo, PhotoField } from '../explore/PhotoField'

/** Estrelas só para ver (com meia estrela). */
export function Stars({ value, className }: { value: number | null | undefined; className?: string }) {
  if (!value) return null
  return (
    <span className={cn('stars', className)} role="img" aria-label={`nota ${fmtRating(value)} de 5`}>
      <span aria-hidden="true">★★★★★</span>
      <span className="stars-on" aria-hidden="true" style={{ width: `${(value / 5) * 100}%` }}>
        ★★★★★
      </span>
    </span>
  )
}

/** Escolher a nota: tocar numa estrela dá a nota cheia; tocar de novo, meia estrela a menos. */
export function StarInput({ value, onChange, label = 'Nota', size }: { value: number | null | undefined; onChange: (v: number | null) => void; label?: string; size?: 'sm' }) {
  const v = value ?? 0
  return (
    <div className={cn('star-input', size === 'sm' && 'is-sm')} role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = v >= n ? 'full' : v >= n - 0.5 ? 'half' : 'none'
        return (
          <button key={n} type="button" className={cn('star-btn', fill === 'full' && 'is-on', fill === 'half' && 'is-half')} aria-label={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`} aria-pressed={fill !== 'none'} onClick={() => onChange(v === n ? n - 0.5 : n)}>
            ★
          </button>
        )
      })}
      {v > 0 && (
        <>
          <span className="star-value">{fmtRating(v)}</span>
          <button type="button" className="star-clear" onClick={() => onChange(null)} aria-label={`Tirar a ${label.toLowerCase()}`}>
            limpar
          </button>
        </>
      )}
    </div>
  )
}

/** A nota num cartão (23/12): cinco estrelas pequenas para tocar; tocar de novo na mesma tira a nota. */
export function TapStars({ value, name, onChange }: { value: number | null | undefined; name: string; onChange: (v: number | null) => void }) {
  const v = value ?? 0
  return (
    <span className={cn('tap-stars', !v && 'is-empty')} role="group" aria-label={`Nota de ${name}${v ? `: ${v} de 5` : ', sem nota'}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" className={cn(n <= v && 'is-on')} aria-label={`${n} ${n === 1 ? 'estrela' : 'estrelas'} para ${name}`} aria-pressed={v === n} onClick={() => onChange(v === n ? null : n)}>
          ★
        </button>
      ))}
    </span>
  )
}

/** Pôster (ou capa): a imagem enviada ou o link; sem imagem, um degradê com o nome. */
export function Poster({ src, title, className, hue, plain }: { src: string | null | undefined; title: string; className?: string; hue?: number; plain?: boolean }) {
  // sem os tons de mostarda e oliva (ela não gosta de amarelo)
  const h = hue ?? genreHue(title)
  return (
    <span className={cn('poster', className)} style={{ '--h': hue === undefined && h >= 55 && h <= 125 ? (h + 230) % 360 : h } as React.CSSProperties}>
      <Photo src={src} alt="" fallback={plain || /poster-(xs|sm)/.test(className ?? '') ? null : <span className="poster-name" aria-hidden="true">{title}</span>} />
    </span>
  )
}

/** Pôster: enviar uma imagem ou colar o link. */
export function PosterField({ label, value, onChange, folder, onUploaded }: { label: string; value: string | null; onChange: (v: string | null) => void; folder: string; onUploaded?: (ref: string) => void }) {
  const isLink = !!value && /^https?:\/\//i.test(value)
  return (
    <div className="flex flex-col gap-2">
      <PhotoField label={label} value={value && !isLink ? [value] : []} onChange={(v) => onChange(v[0] ?? null)} folder={folder} max={1} onUploaded={onUploaded} />
      <TextField label="ou o link da imagem" type="url" placeholder="https://" value={isLink ? value : ''} onChange={(e) => onChange(e.target.value.trim() || null)} maxLength={2000} />
    </div>
  )
}

/**
 * Escolher gêneros e subgêneros (vários). Os subgêneros aparecem quando o gênero está escolhido.
 * Dá para criar um gênero novo aqui mesmo.
 */
export function GenrePicker({ kind, value, onChange }: { kind: MediaKind; value: string[]; onChange: (ids: string[]) => void }) {
  const all = useCollection('genres').data ?? []
  const insert = useInsert('genres')
  const [name, setName] = useState('')
  const tops = topGenres(all).filter((g) => g.appliesTo.includes(kind) || value.includes(g.id))
  const toggle = (g: Genre) => {
    if (value.includes(g.id)) onChange(value.filter((id) => id !== g.id && all.find((x) => x.id === id)?.parentId !== g.id))
    else onChange([...value, g.id, ...(g.parentId && !value.includes(g.parentId) ? [g.parentId] : [])])
  }
  const create = () => {
    const n = name.trim()
    if (!n) return
    const existing = all.find((g) => !g.parentId && g.name.toLowerCase() === n.toLowerCase())
    const id = existing?.id ?? insert.mutate({ name: n, appliesTo: [kind], vibe: [], refs: [], answers: {}, music: [], favorite: false, position: Date.now() })
    if (!value.includes(id)) onChange([...value, id])
    setName('')
  }
  return (
    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
      <legend className="field-label mb-1">Gênero e subgênero</legend>
      {tops.length === 0 && <p className="m-0 text-xs text-muted">Nenhum gênero ainda. Crie aqui ou na página Gêneros (lá tem uma lista pronta para começar).</p>}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Gêneros">
        {tops.map((g) => (
          <button key={g.id} type="button" className="chip" aria-pressed={value.includes(g.id)} onClick={() => toggle(g)}>
            {g.name}
          </button>
        ))}
      </div>
      {tops
        .filter((g) => value.includes(g.id) && subsOf(all, g.id).length > 0)
        .map((g) => (
          <div key={g.id} className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`Subgêneros de ${g.name}`}>
            <span className="mr-1 text-xs font-semibold text-muted">{g.name} ›</span>
            {subsOf(all, g.id).map((s) => (
              <button key={s.id} type="button" className="chip" aria-pressed={value.includes(s.id)} onClick={() => toggle(s)}>
                {s.name}
              </button>
            ))}
          </div>
        ))}
      <div className="flex items-center gap-2">
        <input
          className="input input-sm min-w-0 flex-1"
          aria-label="Nome do gênero novo"
          placeholder="Criar gênero…"
          value={name}
          maxLength={120}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              create()
            }
          }}
        />
        <button type="button" className="btn btn-ghost btn-sm" onClick={create} disabled={!name.trim()}>
          <Plus /> Gênero
        </button>
      </div>
    </fieldset>
  )
}

/** Os chips de filtro de uma linha ("Gênero: Todos, Suspense, …"). */
export function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <label className={value ? 'filter-pill is-on' : 'filter-pill'}>
      <span className="filter-pill-label">{label}:</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Todos</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export type GenreFilterValue = { genre: string; sub: string }
export const NO_GENRE: GenreFilterValue = { genre: '', sub: '' }
/** O id que vale no filtro: o subgênero, se escolhido; senão o gênero (com todos os subgêneros). */
export const genreFilterId = (v: GenreFilterValue) => v.sub || v.genre

/** Filtro em 2 passos: escolhe o gênero e, se ele tiver subgêneros, aparece a escolha do subgênero. */
export function GenreFilter({ genres, kind, value, onChange }: { genres: Genre[]; kind?: MediaKind | MediaKind[]; value: GenreFilterValue; onChange: (v: GenreFilterValue) => void }) {
  const kinds = kind ? (Array.isArray(kind) ? kind : [kind]) : null
  const tops = topGenres(genres).filter((g) => !kinds || g.appliesTo.some((k) => kinds.includes(k)))
  const subs = value.genre ? subsOf(genres, value.genre) : []
  return (
    <span className="genre-filter">
      <FilterSelect label="Gênero" value={value.genre} onChange={(g) => onChange({ genre: g, sub: '' })} options={tops.map((g) => ({ value: g.id, label: g.name }))} />
      {subs.length > 0 && (
        <>
          <span className="text-muted" aria-hidden="true">
            ›
          </span>
          <FilterSelect label="Subgênero" value={value.sub} onChange={(s) => onChange({ ...value, sub: s })} options={subs.map((g) => ({ value: g.id, label: g.name }))} />
        </>
      )}
    </span>
  )
}
