import { useState, type CSSProperties, type ReactNode } from 'react'
import { Plus, Shirt } from 'lucide-react'
import { Button, SelectField } from '@/design-system/components'
import type { WardrobeItem, WardrobeOptionKind } from '@/domain/entities'
import { inkOn } from '@/domain/visual'
import { itemTitle, optColor, type Options } from '@/domain/wardrobe'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { useWardrobeActions } from './useWardrobe'

export const KIND_LABELS: Record<WardrobeOptionKind, string> = { categoria: 'Categorias', estado: 'Estados', cor: 'Cores', estampa: 'Estampas', estilo: 'Estilos', ocasiao: 'Ocasiões', clima: 'Climas', etiqueta: 'Etiquetas', material: 'Materiais', estacao: 'Estações', local: 'Locais', campo: 'Campos da ficha' }
export const KIND_ONE: Record<WardrobeOptionKind, string> = { categoria: 'categoria', estado: 'estado', cor: 'cor', estampa: 'estampa', estilo: 'estilo', ocasiao: 'ocasião', clima: 'clima', etiqueta: 'etiqueta', material: 'material', estacao: 'estação', local: 'local', campo: 'campo' }
const MASC = new Set<WardrobeOptionKind>(['estado', 'estilo', 'clima', 'material', 'local', 'campo'])
/** “Nova cor” / “Novo estado”, “esta cor” / “este estado”, “A cor” / “O estado”. */
export const kindWith = (kind: WardrobeOptionKind, word: 'novo' | 'este' | 'o') => {
  const m = MASC.has(kind)
  const w = word === 'novo' ? (m ? 'Novo' : 'Nova') : word === 'este' ? (m ? 'este' : 'esta') : m ? 'O' : 'A'
  return `${w} ${KIND_ONE[kind]}`
}

/** A foto principal da peça (sem foto: a cor dela, ou o desenho de uma roupa). */
export function ItemPhoto({ item, o, className, src }: { item: Pick<WardrobeItem, 'photos' | 'colors' | 'name' | 'category' | 'subcategory'>; o: Options; className?: string; src?: string | null }) {
  const hex = item.colors[0] ? optColor(o, item.colors[0]) : null
  const fallback = (
    <span className={cn('gr-photo-empty', className)} style={hex ? ({ background: hex, color: inkOn(hex) } as CSSProperties) : undefined} aria-hidden>
      <Shirt />
    </span>
  )
  const ref = src ?? item.photos[0]
  if (!ref) return fallback
  return <Photo src={ref} alt={itemTitle(item, o)} className={cn('gr-photo', className)} fallback={fallback} />
}

/** Bolinha da cor (com a cor de verdade da opção). */
export const ColorDot = ({ o, k, size = 'sm' }: { o: Options; k: string; size?: 'sm' | 'md' }) => <i className={cn('gr-dot', size === 'md' && 'is-md')} style={{ background: optColor(o, k) ?? 'transparent' }} aria-hidden />

/**
 * Escolher opções (uma ou várias) em chips. “+ Nova” cria a opção na hora
 * (ela aparece em todas as fichas e nos filtros).
 */
export function OptionChips({ o, kind, value, onChange, multi = true, label, parent, allowAdd = true }: { o: Options; kind: WardrobeOptionKind; value: string[]; onChange: (v: string[]) => void; multi?: boolean; label: string; parent?: string | null; allowAdd?: boolean }) {
  const act = useWardrobeActions()
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState('')
  const list = o[kind].filter((x) => (parent === undefined ? !x.parent : x.parent === parent))
  const toggle = (k: string) => (multi ? onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]) : onChange(value[0] === k ? [] : [k]))
  const add = () => {
    const name = draft.trim()
    if (!name) return
    const existing = list.find((x) => x.name.toLowerCase() === name.toLowerCase())
    const key = existing?.key ?? act.addOption(kind, name, parent ? { parent } : {})
    onChange(multi ? [...new Set([...value, key])] : [key])
    setDraft('')
    setAdding(false)
  }
  return (
    <div className="gr-field">
      <span className="field-label">{label}</span>
      <div className="gr-chips" role="group" aria-label={label}>
        {list.map((x) => (
          <button key={x.key} type="button" className="chip gr-chip" aria-pressed={value.includes(x.key)} onClick={() => toggle(x.key)}>
            {kind === 'cor' && <ColorDot o={o} k={x.key} />}
            {kind !== 'cor' && x.color && <i className="gr-dot" style={{ background: x.color }} aria-hidden />}
            {x.name}
          </button>
        ))}
        {allowAdd &&
          (adding ? (
            <span className="gr-add-inline">
              <input
                autoFocus
                value={draft}
                maxLength={80}
                aria-label={kindWith(kind, 'novo')}
                placeholder={kindWith(kind, 'novo')}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    add()
                  }
                  if (e.key === 'Escape') setAdding(false)
                }}
              />
              <Button size="sm" onClick={add} disabled={!draft.trim()}>
                Criar
              </Button>
            </span>
          ) : (
            <button type="button" className="chip gr-chip is-add" onClick={() => setAdding(true)}>
              <Plus aria-hidden /> Nova
            </button>
          ))}
      </div>
    </div>
  )
}

/** Um select simples de uma lista de opções (com “nenhum”). */
export function OptionSelect({ o, kind, value, onChange, label, parent, none = 'Nenhum' }: { o: Options; kind: WardrobeOptionKind; value: string | null | undefined; onChange: (v: string | null) => void; label: string; parent?: string | null; none?: string | null }) {
  const list = o[kind].filter((x) => (parent === undefined ? !x.parent : x.parent === parent))
  return <SelectField label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} options={[...(none !== null ? [{ value: '', label: none }] : []), ...list.map((x) => ({ value: x.key, label: x.name }))]} />
}

export const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="vi-empty">
    <p>{children}</p>
    {action}
  </div>
)

export function LoadState({ loading, error, onRetry, children }: { loading: boolean; error: unknown; onRetry: () => void; children: ReactNode }) {
  if (error)
    return (
      <div className="vi-empty" role="alert">
        <p>Não deu para carregar o Guarda-roupa. Confira a internet e tente de novo.</p>
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Tentar de novo
        </Button>
      </div>
    )
  if (loading)
    return (
      <p className="vi-loading" role="status">
        Carregando…
      </p>
    )
  return <>{children}</>
}

/** Cartão de uma peça na grade (foto grande, nome, estado e usos). */
export function ItemCard({ item, o, uses, onOpen, extra }: { item: WardrobeItem; o: Options; uses: number; onOpen: () => void; extra?: ReactNode }) {
  const st = item.status ? o.byKey.get(`estado:${item.status}`) : null
  return (
    <article className="gr-card">
      <button type="button" className="gr-card-open" onClick={onOpen} aria-label={`Abrir ${itemTitle(item, o)}`}>
        <span className="gr-card-pic">
          <ItemPhoto item={item} o={o} />
          {st && (
            <span className="gr-badge" style={{ '--c': st.color ?? '#5b3f94' } as CSSProperties}>
              {st.name}
            </span>
          )}
          {item.incomplete && <span className="gr-badge is-todo">Completar ficha</span>}
        </span>
        <span className="gr-card-body">
          <b>{itemTitle(item, o)}</b>
          <small>{uses ? `usada ${uses} ${uses === 1 ? 'vez' : 'vezes'}` : 'ainda não usada'}</small>
        </span>
      </button>
      {extra}
    </article>
  )
}
