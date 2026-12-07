import { createContext, useContext, useState, type ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import { usePreference } from '../prefs/usePreference'
import { newId } from '@/lib/id'
import { cn } from '@/lib/cn'
import { dayMonth } from '@/lib/format'

/*
 * Propriedades próprias (colunas que ela cria nas tabelas Notion). Ficam guardadas por tipo de coisa
 * (livro, filme/série, lugar, desejo…) numa preferência `props:<tipo>`, com os valores de cada item.
 * Aparecem na Tabela, na Lista Notion, nos cartões (se ela deixar ligado) e na paginazinha/página grande.
 */

export type PropType = 'texto' | 'numero' | 'data' | 'escolha' | 'caixa' | 'link'
export const PROP_TYPES: { value: PropType; label: string; sym: string }[] = [
  { value: 'texto', label: 'Texto', sym: 'Aa' },
  { value: 'numero', label: 'Número', sym: '#' },
  { value: 'data', label: 'Data', sym: '◷' },
  { value: 'escolha', label: 'Escolha', sym: '●' },
  { value: 'caixa', label: 'Caixinha', sym: '☑' },
  { value: 'link', label: 'Link', sym: '↗' },
]
const OPTION_COLORS = ['#6b4c9a', '#3f7a5e', '#3f6ea6', '#b04a82', '#8a5a2c', '#2f8f83', '#c0392b', '#7a6a2c']

export interface PropOption {
  label: string
  color: string
}
export interface PropDef {
  id: string
  name: string
  type: PropType
  options?: PropOption[]
  /** aparece nos cartões, galerias e quadros (padrão: sim) */
  onCards?: boolean
}
type Value = string | number | boolean | null
export interface PropsPref extends Record<string, unknown> {
  defs: PropDef[]
  values: Record<string, Record<string, Value>>
  /** nomes trocados das colunas que já vêm com o app */
  labels: Record<string, string>
  /** ordem das colunas (chaves) */
  order: string[]
}
const EMPTY: PropsPref = { defs: [], values: {}, labels: {}, order: [] }

export const propKey = (id: string) => `cp:${id}`

export function useCustomProps(scope: string | undefined) {
  const { value, save } = usePreference<PropsPref>(`props:${scope ?? '_'}`, EMPTY)
  const defs = scope ? (value.defs ?? []) : []
  const valueOf = (itemId: string, propId: string): Value => value.values?.[itemId]?.[propId] ?? null
  const setValue = (itemId: string, propId: string, v: Value) => save({ values: { ...value.values, [itemId]: { ...(value.values?.[itemId] ?? {}), [propId]: v } } })
  const setDefs = (next: PropDef[]) => save({ defs: next })
  return {
    enabled: !!scope,
    defs,
    labels: (scope ? value.labels : null) ?? {},
    order: (scope ? value.order : null) ?? [],
    valueOf,
    setValue,
    addDef: (name: string, type: PropType) => {
      const def: PropDef = { id: newId(), name, type, ...(type === 'escolha' ? { options: [] } : {}) }
      setDefs([...defs, def])
      return def
    },
    updateDef: (id: string, patch: Partial<PropDef>) => setDefs(defs.map((d) => (d.id === id ? { ...d, ...patch } : d))),
    removeDef: (id: string) => {
      const values: PropsPref['values'] = {}
      for (const [item, vals] of Object.entries(value.values ?? {})) {
        const rest = { ...vals }
        delete rest[id]
        values[item] = rest
      }
      save({ defs: defs.filter((d) => d.id !== id), values, order: (value.order ?? []).filter((k) => k !== propKey(id)) })
    },
    setLabel: (key: string, label: string) => save({ labels: { ...value.labels, [key]: label } }),
    setOrder: (order: string[]) => save({ order }),
  }
}
export type CustomProps = ReturnType<typeof useCustomProps>

/** Texto do valor (para buscar, ordenar e mostrar nos cartões). */
export function propText(def: PropDef, v: Value): string {
  if (v == null || v === '') return ''
  if (def.type === 'caixa') return v ? 'Sim' : ''
  if (def.type === 'data' && typeof v === 'string') return dayMonth(v)
  return String(v)
}

/** Editor de um valor, direto na célula (ou na página do item). */
export function PropEditor({ def, value, onChange, compact }: { def: PropDef; value: Value; onChange: (v: Value) => void; compact?: boolean }) {
  const [editing, setEditing] = useState(false)
  const label = def.name
  if (def.type === 'caixa')
    return <input type="checkbox" className="cp-check" aria-label={label} checked={!!value} onChange={(e) => onChange(e.target.checked)} onClick={(e) => e.stopPropagation()} />
  if (def.type === 'escolha') {
    const opts = def.options ?? []
    const cur = opts.find((o) => o.label === value)
    return <ChoiceEditor def={def} value={cur ?? null} onChange={onChange} compact={compact} />
  }
  if (def.type === 'data')
    return <input type="date" className="cp-input" aria-label={label} value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value || null)} onClick={(e) => e.stopPropagation()} />
  if (!editing) {
    const text = propText(def, value)
    return (
      <span className="cp-view">
        <button type="button" className={cn('cp-show', !text && 'is-empty')} aria-label={`${label}: ${text || 'vazio'}. Editar`} onClick={(e) => (e.stopPropagation(), setEditing(true))}>
          {text || (compact ? '—' : 'Vazio')}
        </button>
        {def.type === 'link' && text && (
          <a href={/^https?:\/\//.test(text) ? text : `https://${text}`} target="_blank" rel="noreferrer" className="cp-link" aria-label={`Abrir ${label}`} onClick={(e) => e.stopPropagation()}>
            <ExternalLink aria-hidden />
          </a>
        )}
      </span>
    )
  }
  return (
    <input
      autoFocus
      className="cp-input"
      aria-label={label}
      type={def.type === 'numero' ? 'number' : def.type === 'link' ? 'url' : 'text'}
      defaultValue={value == null ? '' : String(value)}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        if (e.key === 'Escape') setEditing(false)
      }}
      onBlur={(e) => {
        const raw = e.target.value.trim()
        onChange(raw === '' ? null : def.type === 'numero' ? Number(raw.replace(',', '.')) : raw)
        setEditing(false)
      }}
    />
  )
}

/** Escolha com cores: escolhe uma das opções ou cria uma nova escrevendo. */
function ChoiceEditor({ def, value, onChange, compact }: { def: PropDef; value: PropOption | null; onChange: (v: Value) => void; compact?: boolean }) {
  const ctx = useContext(PropsCtx)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const opts = def.options ?? []
  return (
    <span className="cp-choice" onClick={(e) => e.stopPropagation()}>
      <button type="button" className={cn('cp-show', !value && 'is-empty')} aria-expanded={open} aria-label={`${def.name}: ${value?.label ?? 'vazio'}. Escolher`} onClick={() => setOpen((o) => !o)}>
        {value ? (
          <span className="cp-tag" style={{ background: value.color }}>
            {value.label}
          </span>
        ) : compact ? (
          '—'
        ) : (
          'Vazio'
        )}
      </button>
      {open && (
        <span className="cp-pop" role="group" aria-label={`Opções de ${def.name}`}>
          {opts.map((o) => (
            <button key={o.label} type="button" className="cp-opt" aria-pressed={value?.label === o.label} onClick={() => (onChange(value?.label === o.label ? null : o.label), setOpen(false))}>
              <span className="cp-tag" style={{ background: o.color }}>
                {o.label}
              </span>
            </button>
          ))}
          <form
            className="cp-newopt"
            onSubmit={(e) => {
              e.preventDefault()
              const label = text.trim()
              if (!label) return
              if (!opts.some((o) => o.label === label)) ctx?.updateDef(def.id, { options: [...opts, { label, color: OPTION_COLORS[opts.length % OPTION_COLORS.length]! }] })
              onChange(label)
              setText('')
              setOpen(false)
            }}
          >
            <input className="cp-input" aria-label={`Nova opção de ${def.name}`} placeholder="Nova opção e Enter" value={text} onChange={(e) => setText(e.target.value)} />
          </form>
        </span>
      )}
    </span>
  )
}

/** As propriedades do tipo de coisa aberto (para os editores criarem opções novas). */
export const PropsCtx = createContext<CustomProps | null>(null)

/** Qual coisa está aberta na paginazinha/página grande: o painel “Propriedades” aparece sozinho nela. */
export const ItemPropsTarget = createContext<{ scope: string; id: string } | null>(null)

/** Painel “Propriedades” da página de uma coisa (só aparece quando ela criou alguma). */
export function CustomPropsPanel() {
  const target = useContext(ItemPropsTarget)
  const cp = useCustomProps(target?.scope)
  if (!target || !cp.defs.length) return null
  return (
    <PropsCtx.Provider value={cp}>
      <section className="item-panel" aria-label="Suas propriedades">
        <h2 className="item-panel-title">Suas propriedades</h2>
        <dl className="cp-panel">
          {cp.defs.map((d) => (
            <div key={d.id}>
              <dt>{d.name}</dt>
              <dd>
                <PropEditor def={d} value={cp.valueOf(target.id, d.id)} onChange={(v) => cp.setValue(target.id, d.id, v)} />
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </PropsCtx.Provider>
  )
}

/** Os valores preenchidos, numa linha pequena (cartões, galerias, quadros). */
export function PropFacts({ scope, id }: { scope: string; id: string }) {
  const cp = useCustomProps(scope)
  const shown = cp.defs.filter((d) => d.onCards !== false).map((d) => ({ d, text: propText(d, cp.valueOf(id, d.id)) })).filter((x) => x.text)
  if (!shown.length) return null
  return (
    <span className="cp-facts">
      {shown.map(({ d, text }) => {
        const opt = d.type === 'escolha' ? d.options?.find((o) => o.label === text) : null
        return (
          <span key={d.id} className="cp-fact" title={d.name}>
            {opt ? (
              <span className="cp-tag" style={{ background: opt.color }}>
                {text}
              </span>
            ) : (
              <>
                <b>{d.name}:</b> {text}
              </>
            )}
          </span>
        )
      })}
    </span>
  )
}

/** O tipo de propriedades de cada tipo de página (metas e projetos dividem as mesmas colunas). */
export const propsScopeOf = (tipo: string) => (tipo === 'meta' || tipo === 'projeto' ? 'metas' : tipo)

/** Diz à página de uma coisa qual é ela, para o painel “Suas propriedades”. */
export function WithItemProps({ tipo, id, children }: { tipo: string; id: string; children: ReactNode }) {
  return <ItemPropsTarget.Provider value={{ scope: propsScopeOf(tipo), id }}>{children}</ItemPropsTarget.Provider>
}
