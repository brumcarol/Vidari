import { BlockIcon } from '../common/Blocks'
import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Check, ImagePlus, Pencil, X, type LucideIcon } from 'lucide-react'
import { Button, Dialog, TextArea } from '@/design-system/components'
import { PillGroup } from '@/design-system/components/PillGroup'
import { MediaError, uploadPhoto } from '@/data/media'
import { useInsert } from '@/data/hooks'
import type { LibraryMark, VisualRef } from '@/domain/entities'
import { LIBRARY_MARK_LABELS, LIBRARY_MARKS } from '@/domain/entities'
import { colorName, inkOn, matches, normHex } from '@/domain/visual'
import { cn } from '@/lib/cn'
import { todayISO } from '@/lib/format'
import { Photo } from '../explore/PhotoField'
import { SearchBox } from '../common/SearchBox'
import { VISUAL_PATH, type VisualPart, type VisualSearch } from './search'
import { topicLabel } from './content/traits'

/** A parte aberta e como ir para outra. */
export function useVisualNav() {
  const search = useSearch({ strict: false }) as VisualSearch
  const navigate = useNavigate()
  const part: VisualPart = search.parte ?? 'inicio'
  const go = (parte: VisualPart, extra: { aba?: string; id?: string } = {}) => void navigate({ to: VISUAL_PATH as never, search: { ...(parte === 'inicio' ? {} : { parte }), ...extra } as never })
  const setSub = (patch: { aba?: string | undefined; id?: string | undefined }) => void navigate({ to: VISUAL_PATH as never, search: ((s: VisualSearch) => ({ ...s, ...patch })) as never, replace: true })
  return { part, aba: search.aba, id: search.id, go, setSub }
}

/** Título de uma seção (fonte de título, com uma linha de explicação). */
export function VHead({ title, text, children, level = 2, icon: Ic, color }: { icon?: LucideIcon; color?: string; title: string; text?: ReactNode; children?: ReactNode; level?: 2 | 3 }) {
  const H = level === 2 ? 'h2' : 'h3'
  return (
    <div className="vi-head">
      {Ic && <BlockIcon icon={Ic} color={color ?? '#6b4c9a'} />}
      <div className="min-w-0 flex-1">
        <H className={level === 2 ? 'vi-h2' : 'vi-h3'}>{title}</H>
        {text && <p className="vi-lead">{text}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

/** Sub-abas de uma parte (Estilos / Vocabulário / Atlas…), na régua padrão do site. */
export function SubTabs<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string; n?: number }[]; onChange: (v: T) => void; label: string }) {
  return (
    <PillGroup active={value} className="view-tabs vi-ruler vi-subtabs" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" className="view-tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
          {o.n !== undefined && <span className="vi-subtabs-n">{o.n}</span>}
        </button>
      ))}
    </PillGroup>
  )
}

/** As partes de uma página grande (Identidade Visual, Guarda-roupa): a régua do topo, igual às outras páginas. */
export function PartsRuler<K extends string>({ label, parts, value, onChange }: { label: string; parts: { key: K; short: string; icon: LucideIcon }[]; value: K; onChange: (k: K) => void }) {
  return (
    <nav aria-label={label} className="vi-ruler-nav">
      <PillGroup active={value} className="view-tabs vi-ruler">
        {parts.map((p) => (
          <button key={p.key} type="button" className="view-tab" aria-pressed={value === p.key} aria-current={value === p.key ? 'page' : undefined} onClick={() => onChange(p.key)}>
            <p.icon aria-hidden />
            <span>{p.short}</span>
          </button>
        ))}
      </PillGroup>
    </nav>
  )
}

export const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="vi-empty">
    <p>{children}</p>
    {action}
  </div>
)

export const confirmDelete = (what: string, extra = '') => window.confirm(`Excluir ${what}?${extra ? ` ${extra}` : ''} Fica na Lixeira por 30 dias.`)

/** Gostei / Não gostei / Quero explorar (tocar de novo tira a marcação). */
export function MarkButtons({ value, onChange, name }: { value: LibraryMark | null | undefined; onChange: (m: LibraryMark | null) => void; name: string }) {
  return (
    <div className="vi-marks" role="group" aria-label={`Marcar ${name}`}>
      {LIBRARY_MARKS.map((m) => (
        <button key={m} type="button" className={cn('vi-mark', `is-${m}`)} aria-pressed={value === m} onClick={() => onChange(value === m ? null : m)}>
          {m === 'gostei' ? '♥ ' : m === 'nao_gostei' ? '✕ ' : '✦ '}
          {LIBRARY_MARK_LABELS[m]}
        </button>
      ))}
    </div>
  )
}

/** Fileira de bolinhas de cor (com o HEX no título). */
export function Swatches({ colors, size = 'md', className }: { colors: string[]; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  return (
    <span className={cn('vi-swatches', `is-${size}`, className)} role="img" aria-label={`Cores: ${colors.map(colorName).join(', ') || 'nenhuma'}`}>
      {colors.map((c, i) => (
        <i key={c + i} style={{ background: c }} title={c} />
      ))}
    </span>
  )
}

/** Faixa de paleta (blocos de cor lado a lado). */
export function PaletteStrip({ colors, className, labels }: { colors: string[]; className?: string; labels?: boolean }) {
  return (
    <div className={cn('vi-strip', className)} role="img" aria-label={`Paleta: ${colors.map(colorName).join(', ') || 'sem cores'}`}>
      {colors.length ? (
        colors.map((c, i) => (
          <span key={c + i} style={{ background: c, color: inkOn(c) } as CSSProperties}>
            {labels && <small>{c.toUpperCase()}</small>}
          </span>
        ))
      ) : (
        <span className="is-empty">sem cores</span>
      )}
    </div>
  )
}

/** Escolher uma cor: seletor visual, HEX e algumas prontas. */
export function ColorPick({ value, onChange, label }: { value: string; onChange: (hex: string) => void; label: string }) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <div className="vi-colorpick">
      <label className="vi-colorpick-swatch" style={{ background: value }}>
        <input type="color" value={value} aria-label={`${label}: escolher no seletor`} onChange={(e) => onChange(e.target.value)} />
      </label>
      <input
        className="input input-sm vi-hex"
        aria-label={`${label}: código HEX`}
        value={draft ?? value.toUpperCase()}
        maxLength={7}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          const h = draft != null ? normHex(draft) : null
          if (h) onChange(h)
          setDraft(null)
        }}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
      />
    </div>
  )
}

/** Texto do tema do perfil. */
export const TopicName = ({ topic }: { topic: string }) => <>{topicLabel(topic)}</>

/** Uma hipótese: ✓ Faz sentido / ✎ Editar / ✕ Não é. */
export function HypothesisCard({ text, why, onAccept, onReject }: { text: string; why?: string; onAccept: (text?: string) => void; onReject: () => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(text)
  return (
    <div className="vi-hyp">
      {editing ? (
        <TextArea label="Com as suas palavras" value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} maxLength={2000} />
      ) : (
        <p className="m-0">{text}</p>
      )}
      {why && !editing && <small className="text-muted">{why}</small>}
      <div className="flex flex-wrap gap-1.5">
        {editing ? (
          <>
            <Button size="sm" onClick={() => draft.trim() && onAccept(draft.trim())}>
              Guardar no perfil
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Cancelar
            </Button>
          </>
        ) : (
          <>
            <button type="button" className="vi-hyp-btn is-yes" onClick={() => onAccept()}>
              <Check aria-hidden /> Faz sentido
            </button>
            <button type="button" className="vi-hyp-btn" onClick={() => setEditing(true)}>
              <Pencil aria-hidden /> Editar
            </button>
            <button type="button" className="vi-hyp-btn" onClick={onReject}>
              <X aria-hidden /> Não é
            </button>
          </>
        )}
      </div>
    </div>
  )
}

/** Envia fotos do aparelho e cria uma referência para cada uma (a imagem fica guardada uma vez só). */
export function useImportImages() {
  const insert = useInsert('visual_refs')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (files: FileList | File[], base: Partial<VisualRef> = {}) => {
    setBusy(true)
    setError(null)
    const ids: string[] = []
    for (const f of [...files].slice(0, 30)) {
      try {
        const image = await uploadPhoto(f, 'identidade-visual')
        ids.push(insert.mutate({ image, title: (f.name.replace(/\.[^.]+$/, '') || 'Referência').slice(0, 200), description: null, sourceUrl: null, categoryIds: [], styleKeys: [], tags: [], colors: [], date: todayISO(), favorite: false, archived: false, position: Date.now(), ...base }))
      } catch (e) {
        setError(e instanceof MediaError ? e.message : 'Não deu para enviar a imagem.')
      }
    }
    setBusy(false)
    return ids
  }
  return { run, busy, error }
}

/** Botão “Importar do aparelho”. */
export function ImportButton({ onDone, base, label = 'Importar imagens', variant = 'secondary' }: { onDone?: (ids: string[]) => void; base?: Partial<VisualRef>; label?: string; variant?: 'primary' | 'secondary' }) {
  const input = useRef<HTMLInputElement>(null)
  const imp = useImportImages()
  return (
    <>
      <Button variant={variant} size="sm" onClick={() => input.current?.click()} disabled={imp.busy}>
        <ImagePlus className="h-4 w-4" aria-hidden /> {imp.busy ? 'Enviando…' : label}
      </Button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        aria-label={label}
        onChange={async (e) => {
          const ids = e.target.files ? await imp.run(e.target.files, base) : []
          if (input.current) input.current.value = ''
          if (ids.length) onDone?.(ids)
        }}
      />
      {imp.error && (
        <p role="alert" className="m-0 text-xs text-[color:var(--v-status-atrasado)]">
          {imp.error}
        </p>
      )}
    </>
  )
}

/** Escolher referências do Arquivo visual (ou importar novas). */
export function RefPicker({ open, onOpenChange, refs, onPick, multi = false, title = 'Escolher do Arquivo visual' }: { open: boolean; onOpenChange: (o: boolean) => void; refs: VisualRef[]; onPick: (ids: string[]) => void; multi?: boolean; title?: string }) {
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string[]>([])
  const list = useMemo(() => refs.filter((r) => !r.archived && matches(q, r.title, r.description, r.tags.join(' '))), [refs, q])
  const done = (ids: string[]) => {
    onPick(ids)
    setSel([])
    onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} description="A imagem continua guardada uma vez só: aqui você só aponta para ela.">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={q} onChange={setQ} label="Buscar no Arquivo visual" />
        <ImportButton onDone={(ids) => (multi ? setSel((s) => [...s, ...ids]) : done(ids.slice(0, 1)))} />
      </div>
      {list.length ? (
        <ul className="vi-pick-grid">
          {list.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className="vi-pick"
                aria-pressed={sel.includes(r.id)}
                onClick={() => (multi ? setSel((s) => (s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id])) : done([r.id]))}
              >
                <Photo src={r.image} alt="" className="vi-pick-img" fallback={<span className="vi-pick-img is-empty" />} />
                <span className="truncate">{r.title}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>{refs.length ? 'Nada encontrado.' : 'O Arquivo visual ainda está vazio. Importe imagens do aparelho.'}</Empty>
      )}
      {multi && (
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={!sel.length} onClick={() => done(sel)}>
            Usar {sel.length || ''} {sel.length === 1 ? 'imagem' : 'imagens'}
          </Button>
        </div>
      )}
    </Dialog>
  )
}

/** Estado de carregando / erro da parte. */
export function LoadState({ loading, error, onRetry, children }: { loading: boolean; error: unknown; onRetry: () => void; children: ReactNode }) {
  if (error)
    return (
      <div className="vi-empty" role="alert">
        <p>Não deu para carregar a Identidade Visual. Confira a internet e tente de novo.</p>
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
